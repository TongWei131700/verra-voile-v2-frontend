import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile, unlink } from 'node:fs/promises';
import { homedir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import sharp from 'sharp';
import { validateBytes } from 'gltf-validator';

export const maxModel = 32 * 1024 * 1024;
export const maxImage = 8 * 1024 * 1024;
export const cacheControl = 'public, max-age=31536000, immutable';
export const mime: Record<string,string> = {
  bin:'application/octet-stream', glb:'model/gltf-binary', jpg:'image/jpeg', png:'image/png', webp:'image/webp',
};
export const contentType = (key: string) => mime[key.split('.').pop()!];
export class InvalidAsset extends Error {}

async function validateModel(bytes: Buffer) {
  if (bytes.length < 24 || bytes.length > maxModel || bytes.toString('ascii',0,4) !== 'glTF'
    || bytes.readUInt32LE(4) !== 2 || bytes.readUInt32LE(8) !== bytes.length
    || bytes.readUInt32LE(12) > Math.min(8 * 1024 * 1024,bytes.length - 20)
    || bytes.toString('ascii',16,20) !== 'JSON') throw new InvalidAsset('请上传 32 MB 以内的 GLB 2.0 模型');
  try {
    const data = JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)), (key, value) => {
      if (key === 'uri') throw new InvalidAsset('模型需内嵌所有贴图和缓冲区');
      return value;
    });
    if (!data.meshes?.length || !data.scenes?.length || !data.buffers?.length) throw new Error();
    const {issues} = await validateBytes(new Uint8Array(bytes), { maxIssues: 500 });
    if (issues.numErrors || issues.truncated) throw new Error();
  } catch (error) {
    if (error instanceof InvalidAsset) throw error;
    throw new InvalidAsset('GLB 校验未通过，请检查模型、材质和场景');
  }
}

export async function inspectAsset(bytes: Buffer, model: boolean) {
  let ext = 'glb';
  if (model) await validateModel(bytes);
  else {
    try {
      if (bytes.length > maxImage) throw new Error();
      const input = sharp(bytes, { limitInputPixels: 24000000, failOn: 'error' });
      const {format, pages} = await input.metadata();
      if (!['jpeg','png','webp'].includes(format) || (pages ?? 1) > 1) throw new Error();
      await input.resize(4,4).toBuffer();
      ext = format === 'jpeg' ? 'jpg' : format;
    } catch { throw new InvalidAsset('请选择 8 MB 以内的 JPG、PNG 或 WebP 图片'); }
  }
  return createHash('sha256').update(bytes).digest('hex') + '.' + ext;
}

export function directory() {
  const dir = process.env.SCENE_STORAGE_DIR ?? (process.env.NODE_ENV === 'development'
    ? join(homedir(),'Library','Application Support','VerraVoile','scene-objects') : undefined);
  if (!dir || !isAbsolute(dir)) throw new Error('需要配置独立的 SCENE_STORAGE_DIR');
  return dir;
}
export function storageMode() {
  const mode = process.env.SCENE_STORAGE ?? 'disk';
  if (mode !== 'disk' && mode !== 'oss') throw new Error('未知的场景存储方式');
  return mode;
}
export function assetURL(key: string) {
  if (key.startsWith('https://')) return key;
  const base = process.env.SCENE_PUBLIC_URL?.replace(/\/+$/, '');
  if (base) {
    const url = new URL(base);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash)
      throw new Error('SCENE_PUBLIC_URL 必须为 HTTPS 资源目录');
    return base + '/' + key;
  }
  if (storageMode() === 'oss') throw new Error('请配置 OSS 或 CDN 的 HTTPS 资源路径');
  return (process.env.NEXT_PUBLIC_BASE_PATH ?? '') + '/api/design/scene-assets/' + key;
}
export function previewURL(key:string) {
  return key.startsWith('https://') ? key :
    (process.env.NEXT_PUBLIC_BASE_PATH ?? '') + '/api/design/scene-assets/' + key;
}
export async function readLocal(key: string) {
  if (!/^[0-9a-f]{64}\.(jpg|png|webp|glb|bin)$/.test(key)) throw new Error('无效文件标识');
  return readFile(join(directory(),key));
}

async function destination(key:string) {
  const {SCENE_OSS_REGION:region, SCENE_OSS_BUCKET:bucket, SCENE_OSS_ACCESS_KEY_ID:accessKeyId,
    SCENE_OSS_ACCESS_KEY_SECRET:accessKeySecret, SCENE_OSS_STS_TOKEN:stsToken} = process.env;
  if (!region || !bucket || !accessKeyId || !accessKeySecret) throw new Error('OSS 写入配置不完整');
  const { default: OSS } = await import('ali-oss');
  const client = new OSS({ region,bucket,accessKeyId,accessKeySecret,stsToken,secure:true,authorizationV4:true });
  const prefix = (process.env.SCENE_OSS_PREFIX ?? 'scenes').replace(/^\/+|\/+$/g,'');
  if (!/^[a-zA-Z0-9_/-]*$/.test(prefix)) throw new Error('OSS 目录格式无效');
  const path = prefix ? prefix + '/' + key : key;
  return {client,path};
}

async function upload(key:string,bytes:Buffer) {
  const {client,path} = await destination(key);
  const digest = key.split('.')[0];
  const exists = await client.head(path).catch((error: {status?:number}) => {
    if (error.status !== 404) throw error;
    return undefined;
  });
  if (!exists) {
    await client.put(path,bytes,{mime:contentType(key),headers:{
      'x-oss-forbid-overwrite':'true', 'Cache-Control':cacheControl, 'x-oss-meta-sha256':digest,
    }});
  } else if (Number((exists.res.headers as Record<string,string>)['content-length']) !== bytes.length ||
      (exists.meta?.sha256 && exists.meta.sha256 !== digest)) {
    throw new Error('同名 OSS 文件内容不一致，请检查已有资源');
  }
  // 验证实际分发地址，避免对象已写入但 CDN 域名或目录配置错误时发布。
  const reply = await fetch(assetURL(key), { method:'HEAD', redirect:'error', signal:AbortSignal.timeout(15000) });
  if (!reply.ok || Number(reply.headers.get('content-length')) !== bytes.length)
    throw new Error('无法通过分发域名验证上传结果');
}

export async function atomicSave(name:string, bytes:Buffer) {
  const dir = directory();
  await mkdir(dir,{recursive:true, mode:0o700});
  const tmp = join(dir,randomUUID()+'.part');
  try {
    await writeFile(tmp,bytes,{flag:'wx',mode:0o600});
    await rename(tmp,join(dir,name));
  } finally { await unlink(tmp).catch(()=>{}); }
}

// 二进制传输包只接受可信清单中的内容指纹，不扩展表单可上传类型。
export function checkPack(bytes:Buffer, key:string) {
  if (!/^[0-9a-f]{64}\.bin$/.test(key) || bytes.length<4 || bytes.length>maxModel ||
      createHash('sha256').update(bytes).digest('hex')+'.bin' !== key)
    throw new InvalidAsset('场景传输包与清单不一致');
  return key;
}

export async function saveAsset(bytes: Buffer, model:boolean, expected?:string) {
  const key = expected?.endsWith('.bin') ? checkPack(bytes,expected) : await inspectAsset(bytes,model);
  if (expected && expected !== key) throw new InvalidAsset('导入文件与清单不一致');
  await atomicSave(key,bytes);
  return key;
}

export async function publishAsset(key:string, bytes:Buffer) {
  if (createHash('sha256').update(bytes).digest('hex') !== key.split('.')[0]) throw new InvalidAsset('文件内容与指纹不一致');
  if (storageMode() === 'oss') {
    assetURL(key);
    await upload(key,bytes);
  }
}

export async function readManifest():Promise<unknown> {
  if (storageMode()==='oss') {
    const reply = await fetch(assetURL('manifest.json'),{
      cache:'no-store', redirect:'error', signal:AbortSignal.timeout(8000),
    });
    if (!reply.ok) throw new Error('无法获取已发布场景清单');
    return reply.json();
  }
  try {
    return JSON.parse(await readFile(join(directory(),'manifest.json'),'utf8'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    return [];
  }
}

export async function publishManifest(records:unknown) {
  const bytes = Buffer.from(JSON.stringify(records));
  if (storageMode()==='oss') {
    const {client,path} = await destination('manifest.json');
    await client.put(path,bytes,{mime:'application/json',headers:{'Cache-Control':'no-store, max-age=0'}});
  } else await atomicSave('manifest.json',bytes);
}

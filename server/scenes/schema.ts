import { createHash } from 'node:crypto';
import { z } from 'zod';

export const scope = z.string().max(160).regex(/^[\p{L}\d_-]*$/u);
export const assetKey = z.string().regex(/^[a-f0-9]{64}\.(glb|jpg|png|webp)$/);
export const packKey = z.string().regex(/^[a-f0-9]{64}\.bin$/);
export const sceneAssetKey = z.union([assetKey,packKey]);
const textureKeys = z.union([packKey,z.tuple([packKey,packKey])]);
const image = assetKey.refine(v => !v.endsWith('.glb'));
const https = z.url({ protocol: /^https$/ }).refine(value => {
  if (!URL.canParse(value)) return false;
  const u = new URL(value);
  return !u.username && !u.password;
});
const text = z.string().trim().max(140);
const number = z.number().min(-10000).max(10000);
const fov = z.number().min(10).max(130);
const pose = [number,number,number,number,number,fov] as const;
export const camera = z.object({
  views: z.array(z.tuple([z.string().trim().min(1).max(20).regex(/^[^<>&"']+$/),...pose])).length(5),
  bounds: z.tuple([number,number,number,number]).refine(([l,r,b,t]) => l < r && b < t),
  portrait: z.tuple([number,number,number,number]),
  tour: z.array(z.tuple([...pose])).min(2).max(24),
});
const glb = assetKey.refine(v => v.endsWith('.glb'));
const spaceConfig = z.object({
  id: z.string().regex(/^[\p{L}\d_-]{1,180}$/u),
  name: text.min(1), label: text, description: z.string().trim().max(4000),
  fallbackLabel: text,
  model: z.discriminatedUnion('type', [
    z.object({ type: z.literal('glb'), levels: z.object({light: glb, standard: glb}),
      // 只允许离线工具生成的整套传输文件，后台仍上传普通 GLB。
      stream: z.object({base:packKey,textures:textureKeys,lite:packKey,liteTextures:textureKeys.optional()}).optional(),
      background: z.string().regex(/^#[a-fA-F0-9]{6}$/).optional(), flowerMaterial: text.optional() }),
    z.object({ type: z.literal('deep-sea') }), // 已有的程序化绘制引擎
  ]),
  camera,
  originals: z.array(z.union([image,https])).max(80),
  concepts: z.array(image).min(1).max(30),
  covers: z.tuple([image,image,image]),
  source: z.object({title:text, url:https}).optional(),
  // 以下试放数据只允许可信导入包提供，后台表单不接收。
  mounts: z.record(z.string(),z.unknown()).optional(),
  demoCatalog: z.record(z.string(),z.unknown()).optional(),
  props: z.record(z.string(),assetKey).optional(),
});
// A trusted import can attach one room. Both spaces belong to the same revision.
export const sceneConfig = spaceConfig.extend({interior:spaceConfig.optional()});
export type SceneConfig = z.infer<typeof sceneConfig>;

export function keys(config: SceneConfig): string[] {
  return Array.from(new Set([...config.covers, ...config.concepts,
    ...config.originals.filter(k => !k.startsWith('https:')),
    ...Object.values(config.props ?? {}),
    ...(config.model.type === 'glb' && config.model.stream
      ? Object.values(config.model.stream).flat().filter((key):key is string=>typeof key==='string') : []),
    ...(config.interior ? keys(config.interior) : []),
    ...(config.model.type === 'glb' ? Object.values(config.model.levels) : [])]));
}

export type Version = { id:string; scope:string; version:number; config:SceneConfig; created:string };

export function decodeManifest(json:unknown):Version[] {
  if (!Array.isArray(json)) throw new Error('场景索引格式无效');
  const ids = new Set<string>(), scopes = new Set<string>();
  return json.map(entry=>{
    if (!entry || typeof entry !== 'object') throw new Error('场景版本格式无效');
    const target = scope.parse(entry.scope);
    const config = sceneConfig.parse(entry.config);
    const id = entry.id ?? createHash('sha256').update(JSON.stringify([target,config])).digest('hex');
    const version = entry.version ?? 1;
    if (typeof id !== 'string' || (entry.created != null && typeof entry.created !== 'string') ||
        !/^[a-f0-9]{64}$/.test(id) || !Number.isSafeInteger(version) || version < 1 || scopes.has(target) || ids.has(id))
      throw new Error('场景索引存在冲突或无效版本');
    ids.add(id);
    scopes.add(target);
    return {id,scope:target,config,version,created:entry.created ?? ''};
  });
}

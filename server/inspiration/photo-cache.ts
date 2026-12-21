import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile, unlink, access } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { publicAsset } from '../../utils/public-asset';
import { isPhotoUrl, type imageResults } from './landmarks';
import { lookup } from 'node:dns/promises';
import { get } from 'node:https';
import { Readable } from 'node:stream';
import ipaddr from 'ipaddr.js';

const root=join(process.cwd(),'.inspiration-photos');
const digest=(value:string|Buffer)=>createHash('sha256').update(value).digest('hex');

const photoPath=(id:string)=>publicAsset(`/api/design/inspiration/photo?id=${id}`);

async function atomic(path:string,data:string|Buffer){
  const temp=path+'.'+randomUUID();
  try {await writeFile(temp,data); await rename(temp,path);}
  finally {await unlink(temp).catch(()=>{});}
}

export async function readPhoto(id:string){
  if(!/^[a-f0-9]{64}$/.test(id)) return;
  return readFile(join(root,id+'.webp')).catch(()=>undefined);
}

// 将公网 IP 固定到本次 TLS 连接，保留原域名证书验证；禁止跟随跳转。
export function publicAddress(value:string){
  return ipaddr.isValid(value) && ipaddr.process(value).range()==='unicast';
}
async function requestPhoto(url:string,signal:AbortSignal){
  const target=new URL(url);
  const addresses=await lookup(target.hostname,{all:true,family:4});
  // 开发机的 TUN 代理会给域名分配虚拟地址；仅允许显式配置的代理地址段。
  const proxyRange=process.env.NODE_ENV==='development' && process.env.INSPIRATION_FAKE_IP_CIDR;
  const trustedProxy=(address:string)=>{
    if(!proxyRange) return false;
    const ip=ipaddr.IPv4.parse(address);
    return ip.match(ipaddr.IPv4.parseCIDR('198.18.0.0/15')) && ip.match(ipaddr.IPv4.parseCIDR(proxyRange));
  };
  if(!addresses.length||addresses.some(a=>!publicAddress(a.address)&&!trustedProxy(a.address))) throw Error('blocked_address');
  signal.throwIfAborted();
  return new Promise<Response>((resolve,reject)=>{
    get(target,{agent:false,signal,family:4,lookup:(_host,_options,done)=>done(null,addresses[0].address,4),
      headers:{Accept:'text/html,image/jpeg,image/png,image/webp','Accept-Encoding':'identity','User-Agent':'VerraVoile/2.0'}},res=>{
      if(res.statusCode!==200){res.destroy();reject(Error('download_rejected'));return;}
      resolve(new Response(Readable.toWeb(res) as ReadableStream<Uint8Array>,{headers:{
        'content-type':res.headers['content-type']??'','content-length':res.headers['content-length']??''
      }}));
    }).on('error',reject);
  });
}

async function readBytes(url:string,signal:AbortSignal,request:typeof requestPhoto,page=false){
  const limit=page?2*1024*1024:8*1024*1024;
  const type=page?/^text\/html/i:/^image\/(jpeg|png|webp)\b/i;
  if(!isPhotoUrl(url)) throw Error('invalid_url');
  const res=await request(url,signal);
  if(!res.ok || !res.body || !type.test(res.headers.get('content-type')||'')
      || Number(res.headers.get('content-length'))>limit){
    await res.body?.cancel();
    throw Error('download_rejected');
  }
  const reader=res.body.getReader();
  const chunks:Uint8Array[]=[];
  let size=0;
  for(;;){
    const {value,done}=await reader.read();
    if(done) break;
    if((size+=value.length)>limit){await reader.cancel();throw Error('too_large');}
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

export function pageImages(html:string,page:string){
  const meta:string[]=[],photos:string[]=[];
  for(const [tag] of html.matchAll(/<(?:meta|img)\s[^>]{1,4096}>/gi)){
    const fields=Object.fromEntries([...tag.matchAll(/([\w-]+)\s*=\s*["']([^"']+)["']/g)].map(m=>[m[1].toLowerCase(),m[2]]));
    const primary=/^(og:image(:url)?|twitter:image|image)$/i.test(fields.property||fields.name||'');
    const raw=primary?fields.content:fields['data-src']||fields['data-original']||fields['data-lazy-src']||fields.src;
    if(!raw||/logo|avatar|icon|banner|qrcode|loading|sprite|\.svg|\.gif/i.test(raw)) continue;
    if(!URL.canParse(raw,page)) continue;
    const url=new URL(raw.replaceAll('&amp;','&'),page);
    if(url.protocol==='http:') url.protocol='https:';
    if(isPhotoUrl(url.href)) (primary?meta:photos).push(url.href);
    if(photos.length>=16) break;
  }
  return [...new Set([...meta,...photos])].slice(0,3);
}

async function download(url:string,signal:AbortSignal,request:typeof requestPhoto){
  const bytes=await readBytes(url,signal,request);
  const image=sharp(bytes,{limitInputPixels:24000000});
  const meta=await image.metadata();
  if(!['jpeg','png','webp'].includes(meta.format)||meta.width<320||meta.height<180) throw Error('invalid_photo');
  return image.rotate().resize({width:1280,withoutEnlargement:true}).webp({quality:85}).toBuffer();
}

export async function resolvePhoto(name:string,signal:AbortSignal,search:()=>Promise<ReturnType<typeof imageResults>>,
  request=requestPhoto,dir=root){
  const index=join(dir,digest('qwen-images-v2:'+name)+'.json');
  let reason='no_match';
  try {
    const sources=await search();
    const deadline=AbortSignal.any([signal,AbortSignal.timeout(6000)]);
    if(sources.length){
      const {source,bytes}=await Promise.any(sources.slice(0,8).map(async (source,index)=>{
        if(index) await new Promise(resolve=>setTimeout(resolve,index*140));
        const urls=source.image?[source.image]:pageImages(
          (await readBytes(source.photoSource,deadline,request,true)).toString('utf8'),source.photoSource);
        for(const url of urls){
          try {
            const bytes=await download(url,deadline,request);
            return {bytes,source};
          } catch(error) {deadline.throwIfAborted();if(source.image) throw error;}
        }
        throw Error('no_photo');
      }));
      const id=digest(bytes);
      await mkdir(dir,{recursive:true});
      await atomic(join(dir,id+'.webp'),bytes);
      const info={id,credit:source.credit,photoSource:source.photoSource};
      await atomic(index,JSON.stringify(info));
      return {status:'downloaded',photo:{...info,image:photoPath(id)}};
    }
  } catch(error){
    signal.throwIfAborted();
    if(error instanceof AggregateError) console.info('photo candidate failures',error.errors.map(e=>e.code||(/^(blocked_address|download_rejected|no_photo|invalid_photo)$/.test(e.message)?e.message:e.name)));
    reason=error instanceof Error && error.message==='image_search_denied'?'image_search_denied':error instanceof AggregateError?'download_rejected':error instanceof Error && error.name==='TimeoutError'?'timeout':'lookup_error';
  }
  try {
    const info=JSON.parse(await readFile(index,'utf8'));
    if(/^[a-f0-9]{64}$/.test(info.id)){
      await access(join(dir,info.id+'.webp'));
      return {status:'cached',reason,photo:{image:photoPath(info.id),credit:String(info.credit),photoSource:String(info.photoSource)}};
    }
  } catch {}
  return {status:'missing',reason,photo:undefined};
}

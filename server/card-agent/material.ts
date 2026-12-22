import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { lookup } from 'node:dns/promises';
import { get } from 'node:https';
import { parse } from 'node-html-parser';
import { isIP } from 'node:net';
import ipaddr from 'ipaddr.js';
import sharp from 'sharp';
import { AdminDataError } from '../admin-db';

export const maxImage = 10*1024*1024;
export function validateURL(value:string) {
  const url = URL.canParse(value) ? new URL(value) : null;
  if (!url || url.protocol !== 'https:' || url.port || url.username || url.password ||
      !url.hostname.includes('.') || isIP(url.hostname) || url.hostname.includes(':') ||
      /(?:^|\.)(localhost|local|internal)\.?$/i.test(url.hostname) || value.length>2048)
    throw new AdminDataError('请输入公开的 HTTPS 网页地址');
  url.hash='';
  return url;
}

export async function cleanImage(data:Buffer, type?:string) {
  if (data.length>maxImage) throw new AdminDataError('图片不能超过 10 MB');
  try {
    const image=sharp(data,{limitInputPixels:25000000});
    const info=await image.metadata();
    if (!['jpeg','png','webp'].includes(info.format) || (type && type!=='image/'+info.format) || (info.pages??1)>1)
      throw Error();
    return await image.rotate().resize({width:2000,height:2000,fit:'inside',withoutEnlargement:true})
      .jpeg({quality:90}).toBuffer();
  } catch { throw new AdminDataError('请使用 2500 万像素以内的单张 PNG、JPEG 或 WebP 图片'); }
}

export async function recognize(photo:string,signal:AbortSignal) {
  return new Promise<{text:string;box:number[]}[]>((resolve,reject)=>{
    const child=execFile('/usr/bin/swift',[join(process.cwd(),'scripts/card-ocr.swift')],
      {signal,timeout:30000,maxBuffer:1024*1024,env:{NODE_ENV:process.env.NODE_ENV,PATH:'/usr/bin:/bin',HOME:process.env.HOME,TMPDIR:process.env.TMPDIR}},
      (err,out)=>{
        if(err) return reject(Error('ocr'));
        try {resolve(JSON.parse(out));} catch {reject(Error('ocr'));}
      });
    child.stdin?.on('error',()=>reject(Error('ocr')));
    child.stdin?.end(Buffer.from(photo,'base64'));
  });
}

// 仅开发机明确配置 TUN 虚拟地址时，通过固定 DNS 服务复核公网 A 记录。
// 不向解析服务发送路径、查询参数或页面内容，连接仍只使用经过检查的公网地址。
async function addressesFor(host:string,signal:AbortSignal) {
  const resolved=await lookup(host,{all:true,family:4});
  const proxy=process.env.NODE_ENV==='development' && process.env.INSPIRATION_FAKE_IP_CIDR;
  if(proxy && resolved.length && resolved.every(({address})=>{
    const ip=ipaddr.IPv4.parse(address);
    return ip.match(ipaddr.IPv4.parseCIDR('198.18.0.0/15')) && ip.match(ipaddr.IPv4.parseCIDR(proxy));
  })){
    const response=await fetch('https://dns.alidns.com/resolve?name='+encodeURIComponent(host)+'&type=A',
      {signal,redirect:'error',cache:'no-store'});
    const records=await response.json();
    return (records.Answer||[]).filter((r:{type:number;data:string})=>r.type===1 && isIP(r.data)===4)
      .map((r:{data:string})=>({address:r.data})) as {address:string}[];
  }
  return resolved;
}

// 每跳单独解析并锁定公网 IPv4，保留 TLS 原始主机名。禁止代理地址和压缩响应。
// options：conditional 允许 304 与条件请求头；text 允许纯文本（robots.txt）；headers 附加请求头。
export async function download(raw:string,image:boolean,parent:AbortSignal,options?:{headers?:Record<string,string>,conditional?:boolean,text?:boolean}) {
  const signal=AbortSignal.any([parent,AbortSignal.timeout(10000)]);
  let url=validateURL(raw);
  for(let hop=0;hop<=3;hop++) {
    const addresses=await addressesFor(url.hostname,signal);
    if(!addresses.length || addresses.some(a=>ipaddr.process(a.address).range()!=='unicast')) throw Error('blocked');
    signal.throwIfAborted();
    const address=addresses[0].address;
    const res=await new Promise<import('node:http').IncomingMessage>((resolve,reject)=>{
      get(url,{agent:false,signal,family:4,lookup:(_host,_opts,done)=>done(null,address,4),
        headers:{Accept:image?'image/jpeg,image/png,image/webp':options?.text?'text/plain,text/html':'text/html','Accept-Encoding':'identity','User-Agent':'VerraVoile/2.0',...options?.headers}},
        resolve).on('error',reject);
    });
    try {
      if(res.socket.remoteAddress!==address) throw Error('blocked');
      if([301,302,303,307,308].includes(res.statusCode??0) && res.headers.location) {
        url=validateURL(new URL(res.headers.location,url).href);
        continue;
      }
      if(options?.conditional && res.statusCode===304)
        return {url:url.href,data:Buffer.alloc(0),status:304,headers:res.headers};
      if(res.statusCode===429)
        throw Object.assign(Error('rate-limited'),{retryAfter:Math.max(0,Number(res.headers['retry-after'])||0)});
      if(res.statusCode===401||res.statusCode===403) throw Error('forbidden');
      const mime=(res.headers['content-type']||'').split(';')[0].trim().toLowerCase();
      const limit=image?maxImage:2*1024*1024;
      if(res.statusCode!==200 || (res.headers['content-encoding']||'identity')!=='identity' ||
         !(image?['image/png','image/jpeg','image/webp'].includes(mime):options?.text?['text/plain','text/html'].includes(mime):mime==='text/html')) throw Error('website');
      let size=0;
      const chunks:Buffer[]=[];
      for await(const chunk of res) {
        size+=chunk.length;
        if(size>limit) throw Error('large');
        chunks.push(chunk);
      }
      const data=Buffer.concat(chunks);
      return {url:url.href,data:image?await cleanImage(data,mime):data,status:200,headers:res.headers};
    } finally { res.destroy(); }
  }
  throw Error('redirect');
}

export function redact(text:string) {
  return text.replace(/https?:\/\/[^\s]+/gi,'[链接]').replace(/[\w.+-]+@[\w.-]+/g,'[邮箱]')
    .replace(/(?:\+?\d[\s()-]*){8,}/g,'[电话]').replace(/\s+/g,' ').trim();
}

// 未脱敏的正文抽取：供发现适配器解析日期/机构与内容指纹；隐私脱敏仅在 extractPage 与模型输入前执行。
export function plainPage(html:string,base:string) {
  const root=parse(html);
  const structured:string[]=[];
  const images:{url:string;alt:string}[]=[];
  function add(raw:string|undefined,alt:string) {
    if(!raw || images.length>=15 || /logo|avatar|icon|banner|qrcode|sprite/i.test(raw)) return;
    try {
      const url=validateURL(new URL(raw,base).href).href;
      if(!images.some(i=>i.url===url)) images.push({url,alt:redact(alt).slice(0,100)});
    } catch { /* 忽略无效引用 */ }
  }
  for(const node of root.querySelectorAll('script[type="application/ld+json"]').slice(0,10)) {
    try {
      const item=JSON.parse(node.rawText);
      for(const entry of [item,item?.['@graph']].flat().slice(0,24)) {
        if(!['Product','Hotel','Place','LocalBusiness','EventVenue'].includes(entry?.['@type'])) continue;
        structured.push([entry.name,entry.description].filter(v=>typeof v==='string').join(' '));
        const picture=Array.isArray(entry.image)?entry.image[0]:entry.image;
        add(typeof picture==='string'?picture:picture?.url,entry.name||'');
      }
    } catch { /* 不解析非 JSON 脚本 */ }
  }
  for(const el of root.querySelectorAll('script,style,noscript,svg,iframe,nav,footer,aside,form,template,[hidden],.advertisement,.related,.recommendations')) el.remove();
  const title=root.querySelector('title')?.text||'';
  add(root.querySelector('meta[property="og:image"]')?.getAttribute('content'),title);
  const body=root.querySelector('main')||root.querySelector('[role=main]')||root.querySelector('body')||root;
  for(const img of body.querySelectorAll('img')) add(img.getAttribute('data-src')||img.getAttribute('src'),img.getAttribute('alt')||'');
  const summary=root.querySelector('meta[name="description"]')?.getAttribute('content')||'';
  const content=[summary,...structured,body.structuredText].join(' ').replace(/\s+/g,' ').trim();
  return {title,content,images};
}

export function extractPage(html:string,base:string) {
  const {title,content:raw,images}=plainPage(html,base);
  const content=redact(raw);
  if(!content || /^(登录|请登录|sign in|login|enable javascript)/i.test(content)) throw Error('website');
  if(content.length>30000) throw Error('large');
  return {text:redact(title+' '+content),images};
}

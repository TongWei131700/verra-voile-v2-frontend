import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { scenes, sceneVersion, type AisleView } from '../../utils/venue-scene';

import { weddingModel } from './scene-config';
const endpoint = 'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation';
const maxSize = 20 * 1024 * 1024;

async function download(address: string, signal: AbortSignal) {
  const url = new URL(address);
  if (url.protocol !== 'https:' || url.port || url.username || url.password ||
      !/^dashscope-[a-z0-9-]+\.oss-[a-z0-9-]+\.aliyuncs\.com$/.test(url.hostname)) {
    throw new Error('Unexpected image source');
  }
  const image = await fetch(url, {signal, redirect:'error', cache:'no-store'});
  if (!image.ok || !image.body || Number(image.headers.get('content-length')) > maxSize) {
    throw new Error('Image unavailable');
  }
  const reader = image.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const {done, value} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxSize) {
      await reader.cancel();
      throw new Error('Image too large');
    }
    chunks.push(value);
  }
  const decoded = sharp(Buffer.concat(chunks), {limitInputPixels: 8_000_000});
  const {format,width,height} = await decoded.metadata();
  if (!['png','jpeg','webp'].includes(format) || Math.abs(width / height - 1.5) > 0.03) {
    throw new Error('Invalid view');
  }
  const result = await decoded.resize(1536,1024,{fit:'fill'}).webp({quality:92}).toBuffer();
  return 'data:image/webp;base64,' + result.toString('base64');
}

// 只从审核过的同厅素材中选底图。框选坐标对应 v1 的 1536 × 1024 像素。
export async function renderAisle(file: AisleView, input: string) {
  if (!scenes.some(row => row[0] === file || row[1] === file)) throw new Error('Invalid source');
  const apiKey = process.env.DASHSCOPE_API_KEY?.trim();
  if (!apiKey) throw new Error('Missing provider');
  const data = await readFile('public/design/deep-sea/' + sceneVersion + '/' + file + '.webp');
  const {width,height} = await sharp(data).metadata();
  if (width !== 1536 || height !== 1024) throw new Error('Invalid source dimensions');
  const wide = file.startsWith('a');
  const boxes = wide ? [[0,580,694,1023],[838,580,1535,1023]] : [[0,417,1122,1023]];
  const text = [
    '原图局部编辑。只修改框选范围内紧贴镜面通道边缘的低矮路引鲜花。',
    wide ? '保持全厅正面的构图，通道左右两侧花艺同步变化。' : '保持原近景，编辑从左下方延伸到右上方的前景花路，画外天幕不可入镜。',
    '具体要求为「' + input + '」。新增的花朵需清晰可辨，遵守透视和原有光照，保留未要求改变的花材。',
    '保持桌上蓝白桌花、球灯数量和位置、桌椅、鲸鱼、鱼群天幕、蓝色尖拱、通道边界和相机完全不变。不要增加人物、文字、边框或标记。'
  ].join('');
  const signal = AbortSignal.timeout(120_000);
  const response = await fetch(endpoint, {
    method:'POST', signal, redirect:'error', cache:'no-store',
    headers:{Authorization:'Bearer ' + apiKey, 'Content-Type':'application/json'},
    body:JSON.stringify({
      model:weddingModel,
      input:{messages:[{role:'user',content:[{image:'data:image/webp;base64,' + data.toString('base64')},{text}]}]},
      parameters:{size:'2K',n:1,watermark:false,bbox_list:[boxes]},
    }),
  });
  const payload = await response.json().catch(() => null);
  const url = payload?.output?.choices?.[0]?.message?.content?.find((part:{image?:string}) => part.image)?.image;
  if (!response.ok || typeof url !== 'string') {
    if (response.status === 403 && payload?.message?.includes?.('API-Key restrictions')) {
      throw new Error('WanKeyRestricted');
    }
    const code = typeof payload?.code === 'string' && /^[a-zA-Z.0-9_-]{1,80}$/.test(payload.code) ? payload.code : 'NoImage';
    throw new Error('Wan ' + response.status + ' ' + code);
  }
  return download(url,signal);
}

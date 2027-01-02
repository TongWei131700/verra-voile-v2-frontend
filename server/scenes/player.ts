import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { SceneConfig } from './schema';
import { assetURL, previewURL } from './storage';
import { plumeProgram } from './plume';
import { delivered, localSpaces } from './registry';

let template: Promise<string> | undefined;
const escape = (text:string) => text.replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');

function spaceButtons(exterior:string, interior:string, inside:boolean) {
  return `<div id="spaces" role="group" aria-label="场景切换">
    <button type="button" data-space="exterior" aria-pressed="${!inside}" data-target="${escape(exterior)}">外景</button>
    <button type="button" data-space="interior" aria-pressed="${inside}" data-target="${escape(interior)}">内景</button>
  </div>
    <script>
      document.querySelector('#spaces [aria-pressed="false"]').onclick = function () {
        location.replace(this.dataset.target);
      };
    </script>`;
}

export async function renderPlayer(config:SceneConfig,preview=false,id?:string,inside=false,original=false) {
  // 本地更新播放器指纹时同步读取新模板，生产环境仍复用进程内缓存。
  if (process.env.NODE_ENV === 'development') template = undefined;
  template ??= readFile(join(process.cwd(),'server/scenes/player.html'),'utf8');
  const active = inside && config.interior ? config.interior : config;
  const data = delivered(active,preview);
  const stream = active.model.type==='glb' ? active.model.stream : undefined;
  const resolve = preview ? previewURL : assetURL;
  // 仅为启用分段的空间替换 GLB 加载器。旧浏览器忽略 import map 时仍有原始两档模型。
  const lightingFiles = active.id.startsWith('plume-') ? ['plume-dusk','plume-afternoon']
    : active.id.startsWith('pascalette-') ? ['local-atmosphere','pascalette-day'] : ['local-atmosphere'];
  const preload = stream ? `<script type="importmap">{"imports":{"./imported-JOI4XUFK.js":"./progressive-hall.js"}}</script>
    <link rel="modulepreload" href="./viewer-4bc1be2abda5.js">
    <link rel="modulepreload" href="./progressive-hall.js">
    <link rel="modulepreload" href="./venue-pack.js">
    <link rel="modulepreload" href="./imported-JOI4XUFK.js?original">
    <link rel="modulepreload" href="./chunk-OUHASHHZ.js">
    <link rel="modulepreload" href="./chunk-WG6QNOPC.js">
    ${lightingFiles.map(file=>`<link rel="modulepreload" href="./${file}.js">`).join('\n')}` : '';
  const maps = (keys:string | string[])=>Array.isArray(keys) ? keys.map(resolve) : resolve(keys);
  const packs = stream && {base:resolve(stream.base),lite:resolve(stream.lite),textures:maps(stream.textures),
    liteTextures:stream.liteTextures && maps(stream.liteTextures)};
  const [phone,portrait,wide] = data.covers;
  const compare = original && !preview && (config.id==='plume-exterior'||config.id==='plume-interior');
  const procedural = !preview && !compare ? plumeProgram(active) : undefined;
  let spaces = '', lighting = '';
  if (id && config.interior) {
    const exterior = id+'.html'+(preview ? '?preview=1' : compare ? '?trial=original' : '');
    spaces = spaceButtons(exterior,exterior+(preview || compare ? '&' : '?')+'space=interior',inside);
    // Only bundled modules may read the lighting profile embedded in the GLB.
    const moduleName = config.id === 'plume-exterior' ? 'plume-dusk' : 'local-atmosphere';
    lighting = `await import('./${moduleName}.js').then(m=>m.illuminate(M)).catch(e=>console.warn('场景灯光加载失败',e)),`;
  } else if (!preview && id && process.env.NODE_ENV === 'development') {
    const local = await localSpaces();
    const current = local.find(v=>v.id===id);
    if (current) {
      const [outside,hall] = local.filter(v=>v.scope===current.scope);
      const suffix = compare ? '.html?trial=original' : '.html';
      spaces = spaceButtons(outside.id+suffix,hall.id+suffix,hall.id===id);
      lighting = `await import('./local-atmosphere.js').then(m=>m.illuminate(M)).catch(e=>console.warn('本地灯光加载失败',e)),`;
    }
  }
  // 低配设备不请求标准网格，独立补全轻量版的原图。所有灯光入口都能收到同一个就绪信号。
  if (stream) lighting = `M.hall.refineLight&&(M.ready=M.ready.then(M.hall.refineLight).then(M.paint).catch(()=>console.warn('已保留轻量场景')),delete M.hall.refineLight),`+lighting;
  // Without import map support the unmodified viewer loads its normal model and light rig.
  if (procedural) lighting = 'M.hall.present?(await M.ready,await M.hall.present()):'+lighting;
  const values:Record<string,string> = {
    SPACES:spaces, LIGHTING:lighting, PRELOAD:procedural ?
      '<script type="importmap">{"imports":{"./imported-JOI4XUFK.js":"./procedural-hall.js"}}</script>'+
      '<link rel="modulepreload" href="./procedural-hall.js"><link rel="modulepreload" href="./viewer-4bc1be2abda5.js">' : preload,
    NAME:escape(data.name), LABEL:escape(data.label), DESCRIPTION:escape(data.description),
    PHONE:escape(phone), PORTRAIT:escape(portrait), WIDE:escape(wide),
    SOURCE:data.source ? `<a href="${escape(data.source.url)}" target="_blank" rel="noreferrer">${escape(data.source.title)} ↗</a>` : '',
    CONFIG:JSON.stringify({...data,packs,procedural}).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026'),
  };
  return (await template).replace(/\{\{([A-Z]+)\}\}/g, (_,name) => values[name]);
}

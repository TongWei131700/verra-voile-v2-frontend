import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { SceneConfig } from './schema';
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

export async function renderPlayer(config:SceneConfig,preview=false,id?:string,inside=false) {
  // 本地更新播放器指纹时同步读取新模板，生产环境仍复用进程内缓存。
  if (process.env.NODE_ENV === 'development') template = undefined;
  template ??= readFile(join(process.cwd(),'server/scenes/player.html'),'utf8');
  const data = delivered(inside && config.interior ? config.interior : config,preview);
  const [phone,portrait,wide] = data.covers;
  let spaces = '', lighting = '';
  if (id && config.interior) {
    const exterior = id+'.html'+(preview ? '?preview=1' : '');
    spaces = spaceButtons(exterior,exterior+(preview ? '&' : '?')+'space=interior',inside);
    // Only bundled modules may read the lighting profile embedded in the GLB.
    const moduleName = config.id === 'plume-exterior' ? 'plume-dusk' : 'local-atmosphere';
    lighting = `await import('./${moduleName}.js').then(m=>m.illuminate(M)).catch(e=>console.warn('场景灯光加载失败',e)),`;
  } else if (!preview && id && process.env.NODE_ENV === 'development') {
    const local = await localSpaces();
    const current = local.find(v=>v.id===id);
    if (current) {
      const [outside,hall] = local.filter(v=>v.scope===current.scope);
      spaces = spaceButtons(outside.id+'.html',hall.id+'.html',hall.id===id);
      lighting = `await import('./local-atmosphere.js').then(m=>m.illuminate(M)).catch(e=>console.warn('本地灯光加载失败',e)),`;
    }
  }
  const values:Record<string,string> = {
    SPACES:spaces, LIGHTING:lighting,
    NAME:escape(data.name), LABEL:escape(data.label), DESCRIPTION:escape(data.description),
    PHONE:escape(phone), PORTRAIT:escape(portrait), WIDE:escape(wide),
    SOURCE:data.source ? `<a href="${escape(data.source.url)}" target="_blank" rel="noreferrer">${escape(data.source.title)} ↗</a>` : '',
    CONFIG:JSON.stringify(data).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026'),
  };
  return (await template).replace(/\{\{([A-Z]+)\}\}/g, (_,name) => values[name]);
}

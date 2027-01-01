import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { SceneConfig } from './schema';
import { delivered } from './registry';

let template: Promise<string> | undefined;
const escape = (text:string) => text.replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');

export async function renderPlayer(config:SceneConfig,preview=false) {
  // 本地更新播放器指纹时同步读取新模板，生产环境仍复用进程内缓存。
  if (process.env.NODE_ENV === 'development') template = undefined;
  template ??= readFile(join(process.cwd(),'server/scenes/player.html'),'utf8');
  const data = delivered(config,preview);
  const [phone,portrait,wide] = data.covers;
  const values:Record<string,string> = {
    NAME:escape(data.name), LABEL:escape(data.label), DESCRIPTION:escape(data.description),
    PHONE:escape(phone), PORTRAIT:escape(portrait), WIDE:escape(wide),
    SOURCE:data.source ? `<a href="${escape(data.source.url)}" target="_blank" rel="noreferrer">${escape(data.source.title)} ↗</a>` : '',
    CONFIG:JSON.stringify(data).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026'),
  };
  return (await template).replace(/\{\{([A-Z]+)\}\}/g, (_,name) => values[name]);
}

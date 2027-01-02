import { cache } from 'react';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { plumeHasTexture } from './plume';
import { publicAsset } from '../../utils/public-asset';
import { keys, sceneConfig, decodeManifest, type SceneConfig, type Version } from './schema';
import { assetURL, directory, readManifest, previewURL, storageMode } from './storage';

export { decodeManifest };
export type Archive = {revision:number; versions:Version[]};

export function framePath(id:string) {
  return publicAsset(`/design/3d/${id}.html`);
}

// 本地试景与 OTA 发布清单分开，避免导出、同步或后台历史带上小样。
export const localSpaces = cache(async ():Promise<Version[]> => {
  if (process.env.NODE_ENV !== 'development' || storageMode() !== 'disk' || process.env.SCENE_PUBLIC_URL) return [];
  const dir = directory();
  const spaces:Version[] = [];
  const files = await readdir(dir).catch((error:NodeJS.ErrnoException) => {
    if (error.code !== 'ENOENT') console.warn('无法读取本机场景目录');
    return [] as string[];
  });
  for (const file of files.sort()) {
    const match = /^local-spaces(?:-([\p{L}\d_-]+))?\.json$/u.exec(file);
    if (!match) continue;
    try {
      const raw = JSON.parse(await readFile(join(dir,file),'utf8'));
      if (!raw.scope || (match[1] && match[1] !== raw.scope) || spaces.some(v=>v.scope===raw.scope)) continue;
      const pair = [raw.exterior,raw.interior].map(config =>
        decodeManifest([{scope:raw.scope,config}])[0]);
      if (pair[0].id === pair[1].id || pair.some(v=>v.config.model.type !== 'glb')) continue;
      spaces.push(...pair);
    } catch {
      console.warn('本地双场景配置无效，跳过',file);
    }
  }
  return spaces;
});

export const liveScenes = cache(async () => decodeManifest(await readManifest()));
export const publishedScene = cache(async (slug:string) => {
  const exterior = (await localSpaces()).find(v=>v.scope===slug);
  if (exterior) return exterior;
  const scenes = await liveScenes();
  return scenes.find(v=>v.scope===slug) ?? scenes.find(v=>!v.scope);
});

export async function archive():Promise<Archive> {
  try {
    return JSON.parse(await readFile(join(directory(),'.history.json'),'utf8'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    return {revision:0,versions:[]};
  }
}
export async function versionConfig(id:string, preview:boolean) {
  const local = !preview && (await localSpaces()).find(v=>v.id===id);
  if (local) return local.config;
  const item = (await liveScenes()).find(v=>v.id===id) ??
    (preview ? (await archive()).versions.find(v=>v.id===id) : undefined);
  return item && sceneConfig.parse(item.config);
}
export async function hasAsset(key:string, preview:boolean) {
  const uses = ({config}:Version)=>keys(config).includes(key) || plumeHasTexture(config,key) ||
    (config.interior && plumeHasTexture(config.interior,key));
  if (!preview && (await localSpaces()).some(uses)) return true;
  return (await liveScenes()).some(uses) || (preview && (await archive()).versions.some(uses));
}

// Only deliver the active space to the client, never the other room's raw storage keys.
export function delivered({interior: _interior,...config}:SceneConfig,preview=false) {
  const resolve = preview ? previewURL : assetURL;
  const {model, covers, concepts, originals, props} = config;
  const publicModel = {...model};
  if (publicModel.type==='glb') {
    delete publicModel.stream;
    publicModel.levels = {light:resolve(publicModel.levels.light),standard:resolve(publicModel.levels.standard)};
  }
  return {...config, covers:covers.map(resolve), concepts:concepts.map(resolve),
    originals: originals.map(resolve),
    props: props && Object.fromEntries(Object.entries(props).map(([alias,key])=>[alias,resolve(key)])),
    model: publicModel };
}

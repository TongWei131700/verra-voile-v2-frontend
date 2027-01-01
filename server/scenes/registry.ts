import { cache } from 'react';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { publicAsset } from '../../utils/public-asset';
import { keys, sceneConfig, decodeManifest, type SceneConfig, type Version } from './schema';
import { assetURL, directory, readManifest, previewURL } from './storage';

export { decodeManifest };
export type Archive = {revision:number; versions:Version[]};

export function framePath(id:string) {
  return publicAsset(`/design/3d/${id}.html`);
}

export const liveScenes = cache(async () => decodeManifest(await readManifest()));
export const publishedScene = cache(async (slug:string) => {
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
  const item = (await liveScenes()).find(v=>v.id===id) ??
    (preview ? (await archive()).versions.find(v=>v.id===id) : undefined);
  return item && sceneConfig.parse(item.config);
}
export async function hasAsset(key:string, preview:boolean) {
  const uses = (v:Version)=>keys(v.config).includes(key);
  return (await liveScenes()).some(uses) || (preview && (await archive()).versions.some(uses));
}

export function delivered(config:SceneConfig,preview=false) {
  const resolve = preview ? previewURL : assetURL;
  const {model, covers, concepts, originals, props} = config;
  return {...config, covers:covers.map(resolve), concepts:concepts.map(resolve),
    originals: originals.map(resolve),
    props: props && Object.fromEntries(Object.entries(props).map(([alias,key])=>[alias,resolve(key)])),
    model: model.type === 'glb' ? {...model,levels:{
      light:resolve(model.levels.light), standard:resolve(model.levels.standard),
    }} : model };
}

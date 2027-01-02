import type { SceneConfig } from './schema';
import { plumeSpaces, plumeWorker } from './plume-resources';
import { assetURL } from './storage';

// Only compiled code from this checkout can supply a generator. An OTA edit
// replacing either model automatically returns that space to normal playback.
function match(config:SceneConfig) {
  const {id,model} = config;
  const space = id==='plume-interior' ? 'interior' : id==='plume-exterior' ? 'exterior' : null;
  if (!space || model.type!=='glb' || model.stream) return;
  const recipe = plumeSpaces[space];
  if (model.levels.light===recipe.levels.light && model.levels.standard===recipe.levels.standard) return recipe;
}

export function plumeHasTexture(config:SceneConfig,key:string) {
  const recipe = match(config);
  return !!recipe && [recipe.standard,recipe.light].some(maps=>
    Object.values(maps).some(files=>files.includes(key)));
}

function resolveImages(maps:Record<string,string[]>) {
  return Object.fromEntries(Object.entries(maps).map(([name,files])=>[name,files.map(assetURL)]));
}

export function plumeProgram(config:SceneConfig) {
  if (process.env.PLUME_DISABLE_PROCEDURAL==='1') return;
  const recipe = match(config);
  if (!recipe) return;
  return {worker:plumeWorker,inside:config.id==='plume-interior',
    light:resolveImages(recipe.light),standard:resolveImages(recipe.standard)};
}

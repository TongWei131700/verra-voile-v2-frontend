import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { importScenes } from '../../scripts/import-scenes.mjs';

// 无需下载线上文件或依赖开发者的存储目录，独立生成一份有效的单三角形 GLB。
export function triangle() {
  const doc = {
    asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],
    meshes:[{primitives:[{attributes:{POSITION:0}}]}],buffers:[{byteLength:36}],
    bufferViews:[{buffer:0,byteLength:36,target:34962}],
    accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3',min:[-1,0,0],max:[1,2,0]}],
  };
  const text = JSON.stringify(doc);
  const json = Buffer.from(text.padEnd(Math.ceil(text.length/4)*4));
  const chunk = (length,type) => Buffer.from(new Uint32Array([length,type]).buffer);
  return Buffer.concat([chunk(0x46546c67,2),Buffer.from(new Uint32Array([64+json.length]).buffer),
    chunk(json.length,0x4e4f534a),json,chunk(36,0x004e4942),Buffer.from(new Float32Array([-1,0,0,1,0,0,0,2,0]).buffer)]);
}

export async function sceneFixture() {
  const model = triangle();
  const image = await sharp({create:{width:4,height:4,channels:3,background:'#91abca'}}).png().toBuffer();
  const hash = bytes => createHash('sha256').update(bytes).digest('hex');
  const glb = hash(model)+'.glb', png = hash(image)+'.png';
  const records = JSON.parse(await readFile(new URL('./scene-fixture.json',import.meta.url),'utf8'));
  for (const {config} of records) {
    config.covers = [png,png,png];
    config.originals = [png];
    config.concepts = [png];
    if (config.model.type === 'glb') config.model.levels = {light:glb,standard:glb};
  }
  return importScenes(records,key=>key===glb?model:image);
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { NextRequest } from 'next/server';
import { GET as asset } from '../app/api/design/scene-assets/[key]/route.ts';
import { atomicSave, saveAsset, checkPack, cacheControl } from '../server/scenes/storage.ts';
import { gunzipSync } from 'node:zlib';
import sharp from 'sharp';
import { sceneConfig, keys } from '../server/scenes/schema.ts';
import { renderPlayer } from '../server/scenes/player.ts';
import { delivered } from '../server/scenes/registry.ts';
import { start, box, encode } from '../scripts/venue-3d/geometry.mjs';

const records = JSON.parse(await readFile(new URL('./support/scene-fixture.json',import.meta.url)));
const fixture = records.find(v=>v.config.model.type==='glb').config;
const cover = 'c'.repeat(64)+'.png';
const sample = {...fixture,covers:[cover,cover,cover],concepts:[cover],originals:[],
  model:{...fixture.model,levels:{light:'a'.repeat(64)+'.glb',standard:'b'.repeat(64)+'.glb'}}};
const bin = n=>String(n).repeat(64)+'.bin';
const stream = {base:bin(1), textures:bin(2), lite:bin(3)};
const space = {...sample,model:{...sample.model,stream}};

test('仅启用分段的播放器解析本空间包，保留原模型和资源权限边界',async ()=>{
  const config = sceneConfig.parse(space);
  assert.ok(Object.values(stream).every(k=>keys(config).includes(k)));
  assert.equal(delivered(config).model.stream,undefined);
  assert.equal(sceneConfig.safeParse({...space,covers:[bin(1),...sample.covers.slice(1)]}).success,false);
  assert.equal(sceneConfig.safeParse({...space,model:{...space.model,stream:{...stream,lite:'../a.bin'}}}).success,false);
  const html = await renderPlayer(config,true);
  for(const key of [...Object.values(stream),...Object.values(sample.model.levels)])
    assert.ok(html.includes((process.env.NEXT_PUBLIC_BASE_PATH??'')+'/api/design/scene-assets/'+key));
  assert.match(html,/progressive-hall/);
  assert.doesNotMatch(await renderPlayer(sample),/progressive-hall|\.bin"/);
  const interior = await renderPlayer({...config,interior:sample},false,'id',true);
  assert.doesNotMatch(interior,/progressive-hall/);
});

test('两个空间共用高清纹理，预览保留几何，高清和低配都逐字节还原',async ()=>{
  const { packModel } = await import('../scripts/venue-3d/pack.mjs');
  const { unpackModel, restoreTextures } = await import('../public/design/3d/venue-pack.js');
  const pixels = Buffer.alloc(192*192*3);
  let seed = 23;
  for(let i=0;i<pixels.length;i++) {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    pixels[i] = seed>>>24;
  }
  const png = await sharp(pixels,{raw:{width:192,height:192,channels:3}}).png().toBuffer();
  let shared;
  for(const inside of [false,true]){
    start(inside);
    box(0,0,0,inside?4:2,2,1,0xffffff);
    const model = await encode(inside,'trial',async()=>({fieldstone:png}));
    const original = Buffer.from(model);
    const {base,textures,lite} = await packModel(model,model);
    if(shared) assert.deepEqual(textures,shared);
    shared = textures;
    const preview = unpackModel(gunzipSync(base));
    assert.ok(base.length<model.length);
    assert.ok(!Buffer.from(preview).includes(png));
    const compact = unpackModel(gunzipSync(lite));
    assert.ok(!Buffer.from(compact).includes(png),'低配首批资源不得重复携带高清纹理');
    assert.deepEqual(Buffer.from(restoreTextures(compact,textures)),original);
    assert.throws(()=>restoreTextures(preview,textures.subarray(1)));
    assert.deepEqual(Buffer.from(restoreTextures(preview,textures)),original);
    assert.deepEqual(model,original);
  }
});

test('分段资源需指纹匹配且有场景引用，不能作为普通表单图片上传',async t=>{
  const env = {...process.env};
  const folder = await mkdtemp(join(tmpdir(),'vv-pack-'));
  t.after(async()=>{process.env=env; await rm(folder,{recursive:true,force:true});});
  process.env.SCENE_STORAGE_DIR=folder;
  process.env.SCENE_STORAGE='disk';
  const bytes = Buffer.from('offline fixture');
  const key = createHash('sha256').update(bytes).digest('hex')+'.bin';
  assert.throws(()=>checkPack(bytes,bin(4)));
  await assert.rejects(saveAsset(bytes,false));
  await saveAsset(bytes,false,key);
  const get = ()=>asset(new NextRequest('http://localhost/api/design/scene-assets/'+key),{params:Promise.resolve({key})});
  assert.equal((await get()).status,404);
  const config = {...space,model:{...space.model,stream:{...stream,base:key}}};
  await atomicSave('manifest.json',Buffer.from(JSON.stringify([{scope:'trial',config}])));
  const reply = await get();
  assert.equal(reply.status,200);
  assert.equal(reply.headers.get('content-type'),'application/octet-stream');
  assert.equal(reply.headers.get('cache-control'),cacheControl);
  assert.deepEqual(Buffer.from(await reply.arrayBuffer()),bytes);
});

test('不同档位保留各自原图，部分共享按内容分组并精确还原',async()=>{
  const {packModel,shareTextures} = await import('../scripts/venue-3d/pack.mjs');
  const {unpackModel,restoreTextures} = await import('../public/design/3d/venue-pack.js');
  const png = background=>sharp({create:{width:64,height:64,channels:3,background}}).png().toBuffer();
  const model = async (inside,light)=>{
    start(inside);
    box(0,0,0,1,1,1,0xffffff);
    return encode(inside,'trial',async()=>({
      same:await png(light?'grey':'blue'),own:await png(inside?'red':'green')
    }));
  };
  const a = await model(false,false), b = await model(true,false);
  const smallA = await model(false,true), smallB = await model(true,true);
  const x = await packModel(a,smallA), y = await packModel(b,smallB);
  shareTextures(x,y);
  for (const [name,key,one,two] of [['base','textures',a,b],['lite','liteTextures',smallA,smallB]]) {
    assert.equal(x[key].length,2);
    assert.deepEqual(x[key][0],y[key][0]);
    assert.notDeepEqual(x[key][1],y[key][1]);
    assert.deepEqual(restoreTextures(unpackModel(gunzipSync(x[name])),x[key]),one);
    assert.deepEqual(restoreTextures(unpackModel(gunzipSync(y[name])),y[key]),two);
    assert.throws(()=>restoreTextures(unpackModel(gunzipSync(x[name])),[x[key][0],x[key][0]]));
  }
});

test('两档独立资源均受清单管理，线上低配补图不依赖某个场地的灯光模块',async()=>{
  const both = {...stream,textures:[bin(2),bin(4)],liteTextures:[bin(5),bin(6)]};
  const room = sceneConfig.parse({...sample,id:'plume-exterior',model:{...sample.model,stream:both}});
  const html = await renderPlayer({...room,interior:{...room,id:'plume-interior'}},false,'release',true);
  for (const key of Object.values(both).flat()){
    assert.ok(keys(room).includes(key));
    assert.ok(html.includes(key));
  }
  assert.match(html,/plume-dusk/);
  assert.doesNotMatch(html,/pascalette-day/);
  assert.match(html,/refineLight/);
  assert.doesNotMatch(await renderPlayer(sample),/refineLight/);
});

test('后续双空间交付自动生成可还原的完整包，保留原档且支持内容缓存',async t=>{
  const {packVenue} = await import('../scripts/venue-3d/pack.mjs');
  const {venue} = await import('../scripts/venue-3d/venue.mjs');
  const {unpackModel,restoreTextures} = await import('../public/design/3d/venue-pack.js');
  const {writeFile} = await import('node:fs/promises');
  const dir = await mkdtemp(join(tmpdir(),'vv-atelier-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const save = async (bytes,ext)=>{
    const key = createHash('sha256').update(bytes).digest('hex')+'.'+ext;
    await writeFile(join(dir,key),bytes);
    return key;
  };
  const png = await sharp({create:{width:80,height:80,channels:3,background:'navy'}}).png().toBuffer();
  const cover = await save(await sharp(png).webp().toBuffer(),'webp');
  const pair = {scope:venue.scope};
  for(const side of ['exterior','interior']) {
    start(side==='interior');
    box(0,0,0,1,2,1,0xffffff);
    const glb = await save(await encode(side==='interior','test',async()=>({fieldstone:png})),'glb');
    pair[side] = {...sample,id:venue.id+'-'+side,covers:[cover,cover,cover],concepts:[cover],
      model:{type:'glb',levels:{standard:glb,light:glb}}};
  }
  await packVenue(pair,dir,dir);
  const result = JSON.parse(await readFile(join(dir,'local-spaces.json')));
  for(const side of ['exterior','interior']){
    const load = key=>readFile(join(dir,key));
    const {levels,stream} = result[side].model;
    assert.deepEqual(levels,pair[side].model.levels);
    const restored = restoreTextures(unpackModel(gunzipSync(await load(stream.base))),await load(stream.textures));
    assert.deepEqual(restored,await load(levels.standard));
  }
  assert.equal(result.exterior.model.stream.textures,result.interior.model.stream.textures);
  assert.match(await readFile('scripts/venue-3d/render.mjs','utf8'),/await packVenue\(pair,dir,dir\)/);
  assert.match(await readFile('public/design/3d/progressive-hall.js','utf8'),/cache:\s*'force-cache'/);
});

for (const inside of [false,true]) test('拉普吕姆'+(inside?'内景':'外景')+'程序与离线导出共用顶点、索引和实例',async ()=>{
  const { buildRoom } = await import('../scripts/venue-3d/plume-worker.mjs');
  const { assemble, atmosphere } = inside ? await import('../scripts/venue-3d/plume-interior.mjs') :
    await import('../scripts/venue-3d/plume-exterior.mjs');
  const { room, buffers } = buildRoom({inside});
  assert.equal(room.atmosphere,atmosphere);
  assert.equal(new Set(buffers).size,buffers.length);
  const data = structuredClone(room,{transfer:buffers});
  assert.ok(buffers.every(b=>b.byteLength===0));
  assemble();
  const glb = await encode(inside,atmosphere,async ()=>({}));
  const end = glb.readUInt32LE(12)+20;
  const g = JSON.parse(glb.toString('utf8',20,end));
  const bytes = index=>{
    const view = g.bufferViews[g.accessors[index].bufferView];
    const start = end+8+view.byteOffset;
    return glb.subarray(start,start+view.byteLength);
  };
  let index = 0;
  for (const {name,placements,surfaces} of data.batches) for (const part of surfaces) {
    const node = g.nodes[index++];
    const [primitive] = g.meshes[node.mesh].primitives;
    assert.equal(node.name,name+'_'+part.key);
    const {POSITION,NORMAL,COLOR_0,TEXCOORD_0} = primitive.attributes;
    assert.deepEqual(Buffer.from(part.position.buffer),bytes(POSITION));
    assert.deepEqual(Buffer.from(part.normal.buffer),bytes(NORMAL));
    assert.deepEqual(Buffer.from(part.color.buffer),bytes(COLOR_0).filter((_,i)=>i%4!==3));
    if (part.uv) assert.deepEqual(Buffer.from(part.uv.buffer),bytes(TEXCOORD_0));
    assert.deepEqual(Buffer.from(part.index.buffer),bytes(primitive.indices));
    if (placements.length) {
      const transform = node.extensions.EXT_mesh_gpu_instancing.attributes;
      ['TRANSLATION','ROTATION','SCALE'].forEach((key,i)=>{
        assert.deepEqual(Buffer.from(new Float32Array(placements.flatMap(p=>p[i])).buffer),bytes(transform[key]));
      });
    }
  }
  assert.equal(index,g.nodes.length);
});

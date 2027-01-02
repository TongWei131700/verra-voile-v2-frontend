import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sceneFixture } from './support/scene-fixture.mjs';
import { liveScenes, publishedScene, hasAsset, versionConfig } from '../server/scenes/registry.ts';
import { GET as player } from '../app/design/3d/[document]/route.ts';
import { GET as scenes } from '../app/api/design/scenes/route.ts';
import { NextRequest } from 'next/server';

test('本机双场景按场地隔离，外景先显示，两份模型可往返且不进入发布清单', async t => {
  const folder = await mkdtemp(join(tmpdir(), 'vv-spaces-'));
  const before = { ...process.env };
  t.after(async () => {
    process.env = before;
    await rm(folder, {recursive:true, force:true});
  });
  process.env.SCENE_STORAGE_DIR = folder;
  process.env.SCENE_STORAGE = 'disk';
  process.env.NODE_ENV = 'development';
  delete process.env.SCENE_PUBLIC_URL;
  await sceneFixture();
  const [fallback, other] = await liveScenes();
  const slug = 'chateau-saint-laurent';
  const file = join(folder, 'local-spaces.json');
  const make = (id, ch) => ({ ...other.config, id, model: { type:'glb',
    levels: {light:ch.repeat(64)+'.glb', standard:ch.repeat(64)+'.glb'} } });
  const pair = {scope:slug, exterior:make('garden','b'), interior:make('hall','c')};
  const frame = async id => player(new NextRequest('http://localhost/design/3d/'+id+'.html'),
    {params:Promise.resolve({document:id+'.html'})});
  await writeFile(file, JSON.stringify(pair));
  const exterior = await publishedScene(slug);
  assert.equal(exterior.config.id,'garden');
  assert.equal((await publishedScene(other.scope)).id,other.id);
  assert.equal((await publishedScene('other')).id,fallback.id);
  assert.equal((await (await scenes(new Request('http://localhost/api/design/scenes?category=flowers&venue='+slug))).json()).id,fallback.id);
  assert.equal((await liveScenes()).length,2);
  assert.equal(await hasAsset(pair.interior.model.levels.standard,false),true);
  const html = await (await frame(exterior.id)).text();
  assert.equal((html.match(/data-space=/g)??[]).length,2);
  assert.match(html,/data-space="exterior" aria-pressed="true"[^>]*>外景/);
  const inside = html.match(/data-space="interior" aria-pressed="false" data-target="([a-f0-9]{64})\.html">内景/)[1];
  assert.equal((await versionConfig(inside,false)).id,'hall');
  const innerHTML = await (await frame(inside)).text();
  assert.match(innerHTML,/data-space="interior" aria-pressed="true"[^>]*>内景/);
  assert.ok(innerHTML.includes('data-target="'+exterior.id+'.html"'));
  for (const page of [html, innerHTML]) {
    assert.ok(page.includes('./local-atmosphere.js'), '为本地 GLB 开启独立灯光层');
    assert.match(page, /<nav aria-label="机位切换">[\s\S]*?id="rail"[\s\S]*?id="tour"/);
    assert.doesNotMatch(page.match(/<style>([\s\S]*?)<\/style>/)[1],
      /:has\(#spaces\)[^{}]*(?:nav|#rail)\s*\{[^}]*display\s*:\s*none/, '双场景应保留右侧机位与漫游工具栏');
  }
  assert.doesNotMatch(await (await frame(other.id)).text(),/data-space=|local-atmosphere/);
  // 新场地单独安装。两个文件并存时，每个页面只应链接自己的另一处空间。
  const second = {scope:other.scope, exterior:make('terrace','d'), interior:make('vault','e')};
  const extra = join(folder, 'local-spaces-'+other.scope+'.json');
  await writeFile(extra, JSON.stringify(second));
  const terrace = await publishedScene(other.scope);
  assert.equal(terrace.config.id,'terrace');
  const secondHTML = await (await frame(terrace.id)).text();
  assert.equal((secondHTML.match(/data-space=/g)??[]).length,2);
  const vault = secondHTML.match(/data-space="interior" aria-pressed="false" data-target="([a-f0-9]{64})\.html"/)[1];
  assert.equal((await versionConfig(vault,false)).id,'vault');
  assert.ok((await (await frame(vault)).text()).includes('data-target="'+terrace.id+'.html"'));
  assert.equal(await hasAsset(second.interior.model.levels.light,false),true);
  assert.equal((await (await frame(exterior.id)).text()),html);
  assert.equal((await liveScenes()).length,2);
  process.env.NODE_ENV = 'production';
  assert.equal((await publishedScene(other.scope)).id,other.id);
  assert.equal((await frame(vault)).status,404);
  assert.equal((await publishedScene(slug)).id,fallback.id);
  assert.equal((await frame(inside)).status,404);
  assert.equal(await hasAsset(pair.interior.model.levels.light,false),false);
  process.env.NODE_ENV = 'development';
  await writeFile(file, JSON.stringify({...pair,interior:null}));
  assert.equal((await publishedScene(slug)).id,fallback.id);
  assert.equal((await publishedScene(other.scope)).id,terrace.id);
  await writeFile(file, JSON.stringify(pair));
  await writeFile(extra, '{');
  assert.equal((await publishedScene(slug)).id,exterior.id);
  assert.equal((await publishedScene(other.scope)).id,other.id);
  await writeFile(extra, JSON.stringify({...second,scope:'wrong-venue'}));
  assert.equal((await publishedScene('wrong-venue')).id,fallback.id);
});

test('拉斯卡莱特保留原始日光模型作为灯光底图，横竖屏镜头均在取景范围内', async () => {
  for (const space of ['exterior','interior']) {
    const {atmosphere,camera} = await import('../scripts/venue-3d/pascalette-'+space+'.mjs');
    assert.equal(atmosphere,'pascalette-day-'+space);
    const [left,right,near,far] = camera.bounds;
    const [back,,,extra] = camera.portrait;
    const phone = camera.views[0].slice(1);
    phone[2] += back+extra;
    assert.equal(camera.views.length,5);
    for(const [x,,z] of [...camera.views.map(v=>v.slice(1)),...camera.tour,phone]){
      assert.ok(x>=left && x<=right && z>=near && z<=far);
    }
  }
});

test('拉普吕姆按独立场地安装，露台和拱窗厅具有各自的傍晚婚礼机位', async t => {
  const original = process.env.VENUE;
  t.after(() => {
    if (original === undefined) delete process.env.VENUE;
    else process.env.VENUE = original;
  });
  process.env.VENUE = 'plume';
  const {venue} = await import('../scripts/venue-3d/venue.mjs?plume');
  assert.equal(venue.scope, 'domaine-la-plume');
  assert.equal(venue.file, 'local-spaces-domaine-la-plume.json');
  const {plumeLighting} = await import('../public/design/3d/plume-dusk.js');
  for(const search of ['', '?lighting=dusk', '?lighting=random'])assert.equal(plumeLighting(search),'dusk');
  assert.equal(plumeLighting('?category=venue&venue=domaine-la-plume&lighting=day'),'day');
  const {camera: schema} = await import('../server/scenes/schema.ts');
  for (const space of ['exterior','interior']) {
    const scene = await import('../scripts/venue-3d/'+venue.prefix+space+'.mjs');
    assert.equal(scene.atmosphere, 'plume-dusk-'+space);
    scene.assemble();
    const {encode} = await import('../scripts/venue-3d/geometry.mjs');
    const glb = await encode(space === 'interior', scene.atmosphere, async()=>({}));
    const data = JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)));
    const names = new Set(data.nodes.map(node=>node.name));
    assert.ok(names.has(space === 'exterior' ? 'Canvas_Pennant' : 'Bay_Sheer'));
    assert.ok(data.materials.some(m=>m.name==='Flowers'));
    const {views,tour,bounds,portrait} = schema.parse(scene.camera);
    assert.equal(new Set(views.map(v=>v[0])).size, 5);
    const first = views[0].slice(1);
    const phone = first.slice();
    phone[2] += portrait[0]+portrait[3];
    if (space === 'exterior') {
      assert.equal(views[0][0], '花园婚礼');
      assert.ok(views.some(([name])=>name==='庄园'));
      assert.ok(names.has('Building_Embroidery') && names.has('Rose0_Flowers'));
      const guest = data.nodes.find(n=>n.name==='Medallion_Gilt');
      const acc = data.accessors[guest.extensions.EXT_mesh_gpu_instancing.attributes.TRANSLATION];
      const start = glb.byteOffset+28+glb.readUInt32LE(12)+data.bufferViews[acc.bufferView].byteOffset;
      const points = new Float32Array(glb.buffer,start,acc.count*3);
      let left = 0;
      for(let j=0;j<points.length;j+=3){
        const x=points[j], z=points[j+2];
        assert.ok(Math.abs(x)>1.4 && z>3 && z<first[2], '宾客席须位于首镜前方，留出花道');
        if(x<0)left++;
      }
      assert.ok(left>=12 && left*2===acc.count);
      const {parasols} = await import('../scripts/venue-3d/plume-terrace.mjs');
      assert.ok(parasols.every(([x])=>Math.abs(x)>6.1));
      const {mix} = await import('../scripts/venue-3d/geometry.mjs');
      const route = [first,...tour,first];
      for (let i=1;i<route.length;i++) for (let j=0;j<=100;j++) {
        const [x,y,z] = mix(route[i-1],route[i],j/100);
        if (y<2.4 || y>3.16) continue;
        for (const [u,v] of parasols) {
          const a=.012*u, dx=x-u, dz=z-v;
          const gap=Math.max(Math.abs(dx*Math.cos(a)-dz*Math.sin(a)),Math.abs(dz*Math.cos(a)+dx*Math.sin(a)));
          assert.ok(gap>1.69, '第 '+i+' 段漫游穿过伞篷高度范围');
        }
      }
    }
    if (space === 'interior') {
      assert.ok(names.has('Sweetheart_Linen') && names.has('Garland0_Flowers'));
    }
    for (const [x,,z] of [...views.map(v=>v.slice(1)),...tour,phone]) {
      assert.ok(x>=bounds[0] && x<=bounds[1] && z>=bounds[2] && z<=bounds[3]);
    }
  }
});

test('拉斯卡莱特默认从仪式通道入场，保留正立面和两侧观礼席', async () => {
  const {assemble,camera,atmosphere} = await import('../scripts/venue-3d/pascalette-exterior.mjs');
  const {encode} = await import('../scripts/venue-3d/geometry.mjs');
  const [label,x,,z,yaw] = camera.views[0];
  assert.equal(label,'庭院仪式');
  assert.ok(camera.views.some(([name])=>name==='正立面'));
  assemble();
  // Check the actual chair placements, without generating texture images.
  const data = await encode(false,atmosphere,async()=>({}));
  const end = 20+data.readUInt32LE(12);
  const scene = JSON.parse(data.toString('utf8',20,end));
  const row = scene.nodes.find(n=>n.name==='TerraceGuest_Ash');
  const positions = scene.accessors[row.extensions.EXT_mesh_gpu_instancing.attributes.TRANSLATION];
  const chairs = new Float32Array(data.buffer,data.byteOffset+end+8+scene.bufferViews[positions.bufferView].byteOffset,positions.count*3);
  let left=0, right=0;
  for(let i=0;i<chairs.length;i+=3){
    const depth=z-chairs[i+2];
    const lateral=chairs[i]-(x+depth*Math.tan(yaw));
    assert.ok(depth>0 && Math.abs(lateral)>1.15,'首镜前方须留出中间走道');
    if(lateral<0) left++; else right++;
  }
  assert.ok(left>=8 && left===right);
  assert.ok(scene.nodes.some(n=>n.name==='Vows_Flowers'));
});


test('拉斯卡莱特默认夜间庭院，石拱厅不随外景切换时段', async () => {
  const {terracePreview} = await import('../public/design/3d/pascalette-day.js');
  for(const query of ['','?category=venue&venue=chateau-de-la-pascalette','?lighting=random','?lighting=noon']){
    assert.deepEqual([false,true,false].map(inside=>terracePreview(inside,query)), ['night',null,'night']);
  }
  for(const time of ['day','dusk','night']){
    const query='?category=venue&venue=chateau-de-la-pascalette&lighting='+time;
    assert.deepEqual([false,true,false].map(inside=>terracePreview(inside,query)), [time,null,time]);
  }
});

test('庄园两处已核对版本自动建模，原版对比、管理预览、陌生版本和其他场地隔离',async t=>{
  const {renderPlayer} = await import('../server/scenes/player.ts');
  const before = {...process.env};
  t.after(()=>{ process.env = before });
  process.env.NODE_ENV = 'production';
  delete process.env.SCENE_PUBLIC_URL;
  delete process.env.PLUME_DISABLE_PROCEDURAL;
  process.env.SCENE_STORAGE='disk';
  const folder = await mkdtemp(join(tmpdir(),'vv-plume-'));
  t.after(()=>rm(folder,{recursive:true,force:true}));
  process.env.SCENE_STORAGE_DIR = folder;
  await sceneFixture();
  const [,other] = await liveScenes();
  const interior = {...other.config,id:'plume-interior',model:{"type":"glb","levels":{"light":"7d1b53ae717fdf0a2a82ae076bdae0d5db8d313d43d6dfd453992387f624da8b.glb","standard":"c6919180b8457f5e940578d265f89d559e86f25c5e2496f1ae005a1cb34918c5.glb"},"background":"#4b5367","flowerMaterial":"Flowers"}};
  const config = {...other.config,id:'plume-exterior',model:{"type":"glb","levels":{"light":"6bdc36623c8b8d369a89d9282a78ea519191d53d1e9c6a3e5d2127a464084ac3.glb","standard":"49ae923766365057f7271628e973ee4720d80c04bea3b4a72b09032b98b35e9b.glb"},"background":"#4b5367","flowerMaterial":"Flowers"},interior};
  const id = 'a'.repeat(64);
  for(const inside of [false,true]){
    const html = await renderPlayer(config,false,id,inside);
    assert.ok(html.includes('procedural-hall.js'),'庄园默认应使用生成程序');
    const data = JSON.parse(html.match(/id="venue-config" type="application\/json">([^<]+)/)[1]);
    assert.equal(data.procedural.inside,inside);
    assert.ok(data.procedural.worker.startsWith('./plume-worker-'));
    assert.ok(data.procedural.standard.valley[0].startsWith((process.env.NEXT_PUBLIC_BASE_PATH??'')+'/api/design/scene-assets/'));
    assert.equal(data.procedural.light.glowpoint.length,1);
    assert.ok(data.model.levels.light.endsWith('.glb'),'支持缺少 Worker 的设备');
    const original = await renderPlayer(config,false,id,inside,true);
    assert.doesNotMatch(original,/procedural-hall|plume-worker/);
    assert.equal(original.match(/data-target="[^"]*trial=original/g).length,2);
    assert.doesNotMatch(await renderPlayer(config,true,id,inside),/procedural-hall/);
  }
  for(const changed of [{...config,id:'pascalette-exterior'},
    {...config,model:{...config.model,levels:{...config.model.levels,light:'f'.repeat(64)+'.glb'}}}]){
    assert.doesNotMatch(await renderPlayer(changed,false,id),/procedural-hall/);
  }
  process.env.PLUME_DISABLE_PROCEDURAL='1';
  assert.doesNotMatch(await renderPlayer(config,false,id),/procedural-hall/);
});

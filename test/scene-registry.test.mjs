import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, rm, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NextRequest } from 'next/server';
import { sceneFixture, triangle } from './support/scene-fixture.mjs';
import { inspectAsset, assetURL, readManifest } from '../server/scenes/storage.ts';
import { renderPlayer } from '../server/scenes/player.ts';
import { delivered, decodeManifest, publishedScene, versionConfig } from '../server/scenes/registry.ts';
import { sceneHistory, changeScene } from '../server/scenes/admin.ts';
import { GET,POST } from '../app/api/admin/scenes/route.ts';
import { createAdminSession, adminCookie } from '../server/admin-auth.ts';

test('三维入口与场地标识、静态模型和数据库解耦', async () => {
  const page=await readFile('app/design/page.tsx','utf8');
  assert.doesNotMatch(page,/chateau-de-la-pascalette|deep-sea\.html|pascalette\.html/);
  assert.match(page,/publishedScene/);
  const contents=await readdir('public/design/3d',{recursive:true});
  assert.equal(contents.some(file=>file.endsWith('.glb')||file.endsWith('.html')),false);
});

test('拒绝伪造 GLB、外链缓冲区、非图片和不安全分发域名',async t=>{
  await assert.rejects(inspectAsset(Buffer.from('glTF'),true),/GLB/);
  await assert.rejects(inspectAsset(Buffer.from('<svg/>'),false),/图片/);
  const bytes=triangle();
  bytes.write('uri',bytes.indexOf('min'));
  await assert.rejects(inspectAsset(bytes,true),/内嵌/);
  const previous=process.env.SCENE_PUBLIC_URL;
  t.after(()=>{ if(previous)process.env.SCENE_PUBLIC_URL=previous; else delete process.env.SCENE_PUBLIC_URL; });
  process.env.SCENE_PUBLIC_URL='http://cdn.invalid';
  assert.throws(()=>assetURL('test.glb'),/HTTPS/);
  process.env.SCENE_PUBLIC_URL='https://cdn.example/scenes/';
  assert.equal(assetURL('test.glb'),'https://cdn.example/scenes/test.glb');
});

test('离线验证 OTA 保存、预览、发布、版本冲突、恢复与撤下，无需数据库连接',async t=>{
  const folder=await mkdtemp(join(tmpdir(),'vv30-test-'));
  t.after(()=>rm(folder,{recursive:true,force:true}));
  process.env.SCENE_STORAGE_DIR=folder;
  process.env.SCENE_STORAGE='disk';
  delete process.env.SCENE_PUBLIC_URL;
  process.env.ADMIN_DATABASE_URL='postgres://unreachable.invalid/admin';
  process.env.ADMIN_PASSWORD='isolated-scene-management-test';
  const origin='http://localhost:3000';
  process.env.APP_ORIGIN=origin;
  const url=origin+'/api/admin/scenes';
  const cookie=adminCookie+'='+createAdminSession();
  assert.equal((await GET(new NextRequest(url))).status,401);
  assert.equal((await POST(new NextRequest(url,{method:'POST',headers:{cookie,origin:'https://other.example'}}))).status,403);
  assert.equal((await GET(new NextRequest(url,{headers:{cookie}}))).status,200);
  const result=await sceneFixture();
  assert.equal(result.created,2);
  assert.equal((await sceneFixture()).created,0);
  const records=await readManifest();
  assert.throws(()=>decodeManifest([records[0],records[0]]),/冲突/);
  const {scope,config}=records[1];
  const old=await publishedScene(scope);
  const submit=async (action,revision,id)=>{
    const form=new FormData();
    form.set('command',JSON.stringify({scope,action,id,revision}));
    if(action==='save'){
      form.set('details',JSON.stringify({...config,name:'<测试>',description:'</script><script>throw 1</script>'}));
      form.set('standard',new File([triangle()],'mesh.glb'));
    }
    return form;
  };
  const form=await submit('save',0,old.id);
  const res=await POST(new NextRequest(url,{method:'POST',headers:{cookie,origin},body:form}));
  assert.equal(res.status,200);
  const {versions:[draft]}=await res.json();
  assert.equal(draft.version,2);
  assert.equal((await publishedScene(scope)).id,old.id);
  assert.equal(await versionConfig(draft.id,false),undefined);
  assert.equal((await versionConfig(draft.id,true)).name,'<测试>');
  const html=await renderPlayer(draft.config,true);
  assert.doesNotMatch(html,/<script>throw 1<\/script>/);
  assert.match(html,/&lt;测试&gt;/);
  await assert.rejects(changeScene(await submit('publish',0,draft.id)),e=>e.status===409);
  await changeScene(await submit('publish',1,draft.id));
  assert.equal((await publishedScene(scope)).id,draft.id);
  assert.equal((await publishedScene('unrelated')).scope,'');
  await changeScene(await submit('publish',2,old.id));
  assert.equal((await publishedScene(scope)).id,old.id);
  await changeScene(await submit('withdraw',3));
  assert.equal((await publishedScene(scope)).scope,'');
  assert.equal((await sceneHistory(scope)).versions.length,2);
});

test('仅导出已发布资源，保留版本号和标识，排除草稿与历史记录',async t=>{
  const { exportBundle } = await import('../scripts/export-scenes.mjs');
  const { writeFile } = await import('node:fs/promises');
  const dir = await mkdtemp(join(tmpdir(),'vv-published-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  process.env.SCENE_STORAGE='disk';
  process.env.SCENE_STORAGE_DIR=dir;
  await sceneFixture();
  const records = decodeManifest(await readManifest());
  records[1].version=3;
  await writeFile(join(dir,'manifest.json'),JSON.stringify(records));
  await writeFile(join(dir,'.history.json'),'private');
  await writeFile(join(dir,'f'.repeat(64)+'.png'),'private');
  const folder=join(dir,'publish');
  await exportBundle(folder);
  const files=await readdir(folder);
  assert.equal(files.length,3);
  assert.ok(!files.includes('.history.json'));
  assert.deepEqual(JSON.parse(await readFile(join(folder,'manifest.json'),'utf8')),records);
  await assert.rejects(exportBundle(folder),{code:'EEXIST'});
});

test('只读 OSS 环境仅取 CDN 上的清单，公开资源走 HTTPS，草稿仍需同源预览',async t=>{
  const folder=await mkdtemp(join(tmpdir(),'vv-oss-'));
  t.after(()=>rm(folder,{recursive:true,force:true}));
  process.env.SCENE_STORAGE='disk';
  process.env.SCENE_STORAGE_DIR=folder;
  await sceneFixture();
  const records=await readManifest();
  process.env.SCENE_STORAGE='oss';
  process.env.SCENE_PUBLIC_URL='https://cdn.example/scenes/';
  delete process.env.SCENE_STORAGE_DIR;
  const mock=t.mock.method(globalThis,'fetch',async (url,options)=>{
    assert.equal(url,'https://cdn.example/scenes/manifest.json');
    assert.equal(options.cache,'no-store');
    return Response.json(records);
  });
  const scene = await publishedScene(records[1].scope);
  const cloud = delivered(scene.config);
  const preview = delivered(scene.config,true);
  assert.match(cloud.model.levels.standard,/^https:\/\/cdn\.example\/scenes\//);
  assert.match(cloud.covers[0],/^https:\/\/cdn\.example\/scenes\//);
  assert.match(preview.covers[0],/\/api\/design\/scene-assets\//);
  mock.mock.mockImplementation(async()=>new Response(null,{status:503}));
  const {GET:publicGet}=await import('../app/api/design/scenes/route.ts');
  assert.equal((await publicGet(new Request('https://app.example/api/design/scenes'))).status,503);
});

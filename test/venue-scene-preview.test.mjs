import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { designOptions } from '../server/design/catalog.ts';
import { database } from '../server/database.ts';

const modulePath = '../utils/venue-scene.ts';
const yellow = '沿粉色花路每隔一盏球灯加一小簇黄花，紫色天幕别动';

test('七个场地仍能选，未开启预览时也不会进入推荐', async t => {
  process.env.DATABASE_URL = 'postgresql://localhost/test';
  process.env.PUBLIC_CACHE_DISABLED = '1';
  process.env.WEDDING_SCENE_PREVIEW = 'false';
  t.mock.method(database(), 'query', async () => ({rows:[]}));
  const data = Array.from({length:7},(_,i)=>({slug:'hall'+i,name:'场地'+i,image:'/hall.jpg'}));
  t.mock.method(globalThis,'fetch', async()=>Response.json({success:true,data}));
  const options = await designOptions('venue');
  assert.equal(options.venues.length,7);
  assert.deepEqual(options.suggestions,[]);
  assert.equal((await designOptions('photography')).suggestions.length,3);
  process.env.WEDDING_SCENE_PREVIEW = 'true';
  const trial = await designOptions('venue');
  assert.equal(trial.preview[0].name, '深海秘境');
  assert.equal(trial.venues.length,8);
  assert.deepEqual(trial.suggestions,[]);
});

test('场地版本固定三视角，八张素材可解码，局部修改复用未变的文件', async()=>{
  const { sceneImages } = await import(modulePath);
  const files = [0,1,2,3].map(sceneImages);
  const unique = new Set(files.flat());
  assert.equal(unique.size,8);
  assert.equal(files[1][2],files[0][2]);
  assert.equal(files[3][1],files[1][1]);
  assert.equal(files[3][2],files[2][2]);
  for (const file of unique) {
    const meta = await sharp('public'+file.replace(process.env.NEXT_PUBLIC_BASE_PATH||'','')).metadata();
    assert.equal(meta.width,1536);
    assert.equal(meta.height,1024);
  }
});

test('推荐和输入等效，组合可交换，保护项、未知附加项和矛盾不可被忽略', async()=>{
  const { parseScene } = await import(modulePath);
  assert.deepEqual(parseScene('粉色花路',0),parseScene('把过道两边的花换成粉色，桌花别动',0));
  assert.equal(parseScene('粉色花路',1).preset,1);
  assert.equal(parseScene('天幕换成紫色，保留粉色花路',1).preset,3);
  assert.equal(parseScene('粉色花路',2).preset,3);
  assert.equal(parseScene('粉色花路，紫色天幕',0).preset,3);
  assert.equal(parseScene('蓝白花路',3).preset,2);
  assert.equal(parseScene('换个教堂',0).kind,'venue');
  for(const text of ['','花路不要粉色','粉色花路，蓝白花路','粉色花路，天幕也要更高级','把天幕改成我喜欢的颜色','花路换粉色，花路别动','通道换成黄色，通道别动','把花路换成香槟色，保留粉色花路','天幕换成紫色，保留粉色花路','把花路改成黄色，再换成绿色']) {
    assert.equal(parseScene(text,0).kind,'unknown',text);
  }
  assert.equal(parseScene(yellow,3).kind,'live');
  assert.equal(parseScene('通道每隔一盏球灯加一小簇黄色小花，原来的粉花和紫色天幕都保留',3).kind,'live');
  assert.equal(parseScene('把过道的花换成粉色，换个草坪婚礼',0).kind,'venue');
  assert.equal(parseScene('把通道两边的花都换成黄色小雏菊，保持桌花不变',0).kind,'live');
  assert.equal(parseScene('花路粉色，保留蓝白花路',0).kind,'unknown');
  assert.equal(parseScene('通道两侧的花换成香槟色',0).kind,'live');
});

test('仅允许当前会话的授权素材，同指令并发去重，按两张预占额度，失败不自动重试',async()=>{
  const { createSceneEditor } = await import('../server/design/scene-editor.ts');
  const { sceneId } = await import(modulePath);
  let calls=0;
  const editor=createSceneEditor(async (file,text)=>{ calls++; assert.ok(['a-mix','b-pink'].includes(file)); return file; });
  const body={venue:sceneId,version:'v1',preset:3,input:yellow};
  const session=editor.start('owner');
  for (const invalid of [{...body,venue:'hall'}, {...body,version:'v0'}, {...body,preset:4}, {...body,input:'粉色花路'}, {...body,image:'https://example.com'}]) {
    await assert.rejects(editor.edit('owner',session,invalid,2));
  }
  await assert.rejects(editor.edit('other',session,body,2));
  await assert.rejects(editor.edit('owner',session,body,1));
  assert.equal(calls,0);
  const results=await Promise.all([editor.edit('owner',session,body,2),editor.edit('owner',session,body,2)]);
  assert.deepEqual(results[0],results[1]);
  assert.equal(calls,2);
  await assert.rejects(editor.edit('owner',session,{...body,input:'花路换成橙色'},2));
  let attempts=0;
  const fail=createSceneEditor(async file=>{attempts++;if(file==='b-pink')throw Error('offline');return file;});
  await assert.rejects(fail.edit('x',fail.start('x'),body,Infinity));
  assert.equal(attempts,2);
});

test('万相北京地域同步接口只提交一张图，校验结果来源，禁止重定向',async t=>{
  const { renderAisle }=await import('../server/design/wan-image.ts');
  const source=await readFile('public/design/deep-sea/v1/a-mix.webp');
  process.env.DASHSCOPE_API_KEY='test-only';
  let invalid=false;
  let downloads=0;
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    assert.equal(init.redirect,'error');
    if(init.method==='POST'){
      assert.equal(String(url),'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation');
      const body=JSON.parse(init.body);
      assert.equal(body.model,'wan2.7-image');
      assert.equal(body.parameters.n,1);
      assert.equal(body.parameters.watermark,false);
      assert.match(body.input.messages[0].content[0].image,/^data:image\/webp;base64,/);
      const image=invalid?'https://untrusted.test/a':'https://dashscope-test.oss-cn-beijing.aliyuncs.com/a.png';
      return Response.json({output:{choices:[{message:{content:[{image}]}}]}});
    }
    downloads++;
    assert.equal(init.headers?.Authorization,undefined);
    return new Response(source);
  });
  assert.match(await renderAisle('a-mix',yellow),/^data:image\/webp;base64,/);
  invalid=true;
  await assert.rejects(renderAisle('a-mix',yellow));
  assert.equal(downloads,1);
});

test('本机试验路由隔离，配置缺失、非本机、跨站、错会话拒绝，真实图链接不外传',async t=>{
  const {GET,POST}=await import('../app/api/design/scene/route.ts');
  const {sceneId}=await import(modulePath);
  const {imageLimit}=await import('../server/design/scene-config.ts');
  const config={WEDDING_SCENE_PREVIEW:'true',WEDDING_IMAGE_ENABLED:'true',WEDDING_IMAGE_MODEL:'wan2.7-image',DASHSCOPE_API_KEY:'test-only',NODE_ENV:'development'};
  Object.assign(process.env,config);
  delete process.env.WEDDING_IMAGE_DAILY_LIMIT;
  assert.equal(imageLimit(),0);
  process.env.WEDDING_IMAGE_DAILY_LIMIT='unlimited';
  assert.equal(imageLimit(),Infinity);
  const origin='http://127.0.0.1:3000', url=origin+'/api/design/scene';
  const headers={host:'127.0.0.1:3000','x-scene-preview':'1'};
  assert.equal((await GET(new Request(url,{headers:{...headers,host:'example.com'}}))).status,404);
  const {session}=await (await GET(new Request(url,{headers}))).json();
  assert.ok(session);
  const post=(extra={},data={})=>POST(new Request(url,{
    method:'POST',headers:{...headers,origin,'x-scene-session':session,'content-type':'application/json',...extra},
    body:JSON.stringify({venue:sceneId,version:'v1',input:yellow,preset:3,...data}),
  }));
  let jobs=0;
  const image='https://dashscope-test.oss-cn-beijing.aliyuncs.com/download.png';
  const input=await readFile('public/design/deep-sea/v1/b-pink.webp');
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    if(init.method!=='POST')return new Response(input);
    jobs++;
    return Response.json({output:{choices:[{message:{content:[{image}]}}]}});
  });
  assert.equal((await post({origin:'http://example.com'})).status,403);
  assert.equal((await post({'x-scene-session':'wrong'})).status,403);
  assert.equal((await post({},{image:'bad'})).status,400);
  assert.equal(jobs,0);
  const response=await post();
  assert.match(response.headers.get('cache-control'),/no-store/);
  const result=await response.json();
  assert.equal(result.images.length,2);
  assert.equal(JSON.stringify(result).includes(image),false);
  assert.equal(jobs,2);
  const next=await (await post({},{previous:result.id,input:'蓝色天幕'})).json();
  assert.equal(next.images[1],result.images[1]);
  assert.equal(jobs,3);
  process.env.WEDDING_SCENE_PREVIEW='false';
  assert.equal((await post()).status,404);
  assert.equal(jobs,3);
});

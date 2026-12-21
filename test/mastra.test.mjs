import test from 'node:test';
import assert from 'node:assert/strict';
import { generateJson, runInspiration } from '../server/inspiration/mastra.ts';
import { enabledCategories } from '../server/inspiration/categories.ts';

test('Mastra 复用七板块开关，项目没有第二套 AI 框架依赖',async()=>{
  const {dependencies}=JSON.parse(await (await import('node:fs/promises')).readFile('package.json','utf8'));
  assert.ok(dependencies['@mastra/core']);
  assert.ok(!Object.keys(dependencies).some(k=>k==='ai'||k.startsWith('@ai-sdk/')));
  assert.deepEqual(enabledCategories({INSPIRATION_CATEGORIES:'venue,unknown'}),['venue']);
});
test('Mastra 路由仅向千问发出一次 JSON 请求，拒绝坏响应',async t=>{
  const network=t.mock.method(globalThis,'fetch',async(url,init)=>{
    assert.equal(String(url),'https://cn-beijing.maas.qianwenaiapi.com/compatible-mode/v1/chat/completions');
    const body=JSON.parse(init.body);
    assert.equal(body.enable_thinking,false);
    assert.equal(body.response_format.type,'json_object');
    return Response.json({choices:[{index:0,finish_reason:'stop',message:{role:'assistant',content:'{"cards":"invalid"}'}}]});
  });
  await assert.rejects(generateJson('cards','JSON','{}','qwen-plus','fake',new AbortController().signal),/schema/);
  assert.equal(network.mock.callCount(),1);
});
test('工作流隔离并发请求，取消后不再组卡',async()=>{
  const signal=new AbortController();
  const run=name=>runInspiration(signal.signal,async()=>[],async()=>({intent:{keywords:[name],exclude:[],preferences:[]},cards:[],warnings:[],question:name}),async()=>{});
  assert.deepEqual((await Promise.all(['花艺','场地'].map(run))).map(x=>x.question),['花艺','场地']);
  signal.abort();
  await assert.rejects(run('停止'),{name:'AbortError'});
});

test('Mastra 模型不可用时不做隐式重试',async t=>{
  const network=t.mock.method(globalThis,'fetch',async()=>Response.json({error:{message:'unavailable'}},{status:503}));
  await assert.rejects(generateJson('intent','JSON','{}','qwen-plus','fake',new AbortController().signal));
  assert.equal(network.mock.callCount(),1);
});

test('检索工具在请求内去重并拒绝任意网址和额外字段',async()=>{
  const {withLookupTools}=await import('../server/inspiration/mastra.ts');
  let calls=0;
  const call=withLookupTools(async()=>{calls++; return [];});
  await Promise.all([call('search',['婚礼']),call('search',['婚礼'])]);
  await assert.rejects(call('search',{subject:'酒店',url:'https://example.org'}));
  await assert.rejects(call('images',{keywords:['https://example.org']}));
  assert.equal(calls,1);
});

test('工作流步骤失败保留可分类错误，预算耗尽仍是 Error(limit)',async()=>{
  await assert.rejects(runInspiration(new AbortController().signal,async()=>[],async()=>{throw Error('limit')},async()=>{}),
    error=>error instanceof Error && error.message==='limit');
  const controller=new AbortController();
  const pending=runInspiration(controller.signal,async()=>[],async()=>{controller.abort(); throw Object.assign(new Error('aborted'),{name:'AbortError'})},async()=>{});
  await assert.rejects(pending,error=>error instanceof Error && error.name==='AbortError');
});

test('请求中途取消传播 AbortSignal，不重试不重跑',async t=>{
  const controller=new AbortController();
  const network=t.mock.method(globalThis,'fetch',(url,init)=>new Promise((resolve,reject)=>{
    const signal=init.signal;
    assert.ok(signal,'fetch 必须携带取消信号');
    const abort=()=>reject(Object.assign(new Error('The operation was aborted'),{name:'AbortError'}));
    if(signal.aborted) return abort();
    signal.addEventListener('abort',abort,{once:true});
  }));
  const pending=generateJson('intent','JSON','{}','qwen-plus','fake',controller.signal);
  setTimeout(()=>controller.abort(),20);
  await assert.rejects(pending);
  assert.equal(network.mock.callCount(),1);
});

test('密钥仅入请求头，结果与日志不泄露；非法密钥与端点在外调前拒绝',async t=>{
  const saved={...process.env};
  t.after(()=>{process.env=saved;});
  const key='sk-test-isolation-001';
  const network=t.mock.method(globalThis,'fetch',async(url,init)=>{
    const headers=init.headers instanceof Headers?Object.fromEntries(init.headers):init.headers;
    assert.equal(headers.Authorization??headers.authorization,'Bearer '+key);
    return Response.json({choices:[{index:0,finish_reason:'stop',message:{role:'assistant',content:'{"keywords":["白色"],"exclude":[],"preferences":[]}'}}]});
  });
  const logs=[];
  t.mock.method(console,'info',(...args)=>{logs.push(args.join(' '));});
  const result=await generateJson('intent','JSON','{"input":"白色"}','qwen-plus',key,new AbortController().signal);
  assert.ok(!JSON.stringify(result).includes(key));
  assert.ok(!logs.join(' ').includes(key));
  const {provider}=await import('../server/inspiration/provider.ts');
  process.env.QWEN_BASE_URL='https://cn-beijing.maas.qianwenaiapi.com/compatible-mode/v1';
  process.env.QWEN_DAILY_CALL_LIMIT='-1';
  process.env.DASHSCOPE_API_KEY='sk-sp-exclusive';
  await assert.rejects(provider(new AbortController().signal,'iso')('intent',{}),/config/);
  process.env.DASHSCOPE_API_KEY=key;
  process.env.QWEN_BASE_URL='https://example.org/v1';
  await assert.rejects(provider(new AbortController().signal,'iso')('intent',{}),/config/);
  assert.equal(network.mock.callCount(),1);
});

test('生成阶段一步上限：模型要求工具调用也不触发额外循环',async t=>{
  const network=t.mock.method(globalThis,'fetch',async()=>Response.json({choices:[{index:0,finish_reason:'tool_calls',message:{role:'assistant',content:null,tool_calls:[{id:'call_1',type:'function',function:{name:'search-inspiration',arguments:'{"query":"湖畔"}'}}]}}]}));
  await assert.rejects(generateJson('cards','JSON','{}','qwen-plus','fake',new AbortController().signal));
  assert.equal(network.mock.callCount(),1);
});

test('Studio 不对外开放：无 mastra CLI 依赖、调试脚本与公开路由',async()=>{
  const {readFile,readdir}=await import('node:fs/promises');
  const pkg=JSON.parse(await readFile('package.json','utf8'));
  assert.ok(!Object.keys({...pkg.dependencies,...pkg.devDependencies}).some(k=>k==='mastra'||k.startsWith('@mastra/cli')));
  assert.ok(!Object.values(pkg.scripts).some(v=>/mastra.*(dev|studio|playground)|studio.*mastra/.test(v)));
  const files=await readdir('app',{recursive:true});
  assert.ok(!files.some(f=>/studio|playground/i.test(String(f))));
});

test('客户端代码不直接依赖服务端模型模块',async()=>{
  const {readFile}=await import('node:fs/promises');
  for(const file of ['app/design/submit-inspiration.ts','app/design/components/tag-sheet.tsx','app/design/components/inspiration-cards.tsx','app/design/components/design-detail.tsx','app/order/components/plan-module.tsx','utils/inspiration.ts']){
    const text=(await readFile(file,'utf8'))
      .replace(/import\s+type\s+[^;]+;/g,'')
      .replace(/typeof\s+import\([^)]*\)/g,'')
      .replace(/\?\s*:\s*import\([^)]*\)\.\w+/g,'');
    assert.ok(!/from\s+['"][^'"]*server\/inspiration|@mastra|import\(\s*['"][^'"]*server\/inspiration/.test(text),file+' 不得值导入服务端模型模块');
  }
});

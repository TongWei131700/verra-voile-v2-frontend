import test from 'node:test';
import assert from 'node:assert/strict';
import {plan} from '../server/inspiration/plan.ts';

const name='哈尔滨冰雪大世界';
const intent={subject:name,keywords:[name],exclude:[],preferences:[]};
const source={title:name+'官网',url:'https://example.org/ice'};
const card={name,kind:'web',sourceId:0,keywords:[name],reason:'冰雪景观',description:'冰雕与灯光',
  pad:{fit:'冰雕背景',suggestion:'规划保暖休息区',check:'确认开放时间'}};

async function replay({cards=[card],sources=[source],request=intent,products=[]}={}){
  const events=[],steps=[];
  const result=await plan(name,null,products,async(step,data)=>{
    steps.push(step);
    if(step==='intent') return structuredClone(request);
    if(step==='search') {
      if(sources instanceof Error) throw sources;
      return sources;
    }
    assert.equal(data.intent.subject,name);
    assert.ok(data.sources.every(s=>!('url' in s)));
    return {cards};
  },'venue',event=>events.push(event));
  assert.doesNotMatch(JSON.stringify(events),/哈尔滨|example.org|冰雕/);
  return {result,events,steps};
}

for(const [label,scenario,expected,kind] of [
  ['有效卡',{},['match'],'web'],
  ['来源序号越界',{cards:[{...card,sourceId:9}]},['invalid_source','source_fallback'],'web'],
  ['模型改名',{cards:[{...card,name:'附近酒店'}]},['wrong_subject','source_fallback'],'web'],
  ['标题仅域名',{cards:[],sources:[{...source,title:'example.org'}]},['pending'],'concept'],
  ['检索失败',{sources:new Error('offline')},['invalid_source','pending'],'concept'],
  ['无效字段',{cards:[{...card,keywords:null}]},['invalid_fields','source_fallback'],'web'],
  ['空白差异',{cards:[{...card,name:'哈尔滨 冰雪大世界 '}]},['match'],'web'],
  ['禁止承诺',{cards:[{...card,description:'保证供应'}]},['blocked','source_fallback'],'web'],
  ['无效详情',{cards:[{...card,pad:{...card.pad,check:'保证供应'}}]},['invalid_pad','match'],'web'],
]){
  test('回放 · '+label,async()=>{
    const {result,events,steps}=await replay(scenario);
    assert.deepEqual(steps,['intent','search','cards']);
    assert.equal(result.question,null);
    assert.deepEqual(result.cards.map(c=>c.name),[name]);
    assert.equal(result.cards[0].kind,kind);
    assert.deepEqual(result.cards[0].sources,kind==='web'?[source]:[]);
    assert.deepEqual(events,expected);
    if(expected.includes('invalid_pad') || !expected.includes('match')) assert.equal(result.cards[0].pad,undefined);
    else assert.ok(result.cards[0].pad);
  });
}
test('回放 · 不明确时只澄清',async()=>{
  const {steps,result}=await replay({request:{...intent,subject:'',keywords:[],question:'希望什么风格？'}});
  assert.deepEqual(steps,['intent']);
  assert.equal(result.cards.length,0);
});

test('其他城市保留城市介绍，具体地标优先',async()=>{
  for(const [input,city,subject] of [['浙江杭州','杭州','杭州'],['桂林象鼻山','桂林','象鼻山']]){
    const r=await plan(input,null,[],async step=>{
      if(step==='intent') return {city,subject,keywords:[subject],preferences:[],exclude:[]};
      if(step==='search') return [];
      return {cards:[{...card,kind:'concept',name:subject,description:subject+'风景介绍'}]};
    },'venue');
    assert.deepEqual(r.cards.map(c=>c.name),[subject]);
    if(city===subject) assert.equal(r.cards[0].pad,undefined);
  }
});

for(const [input,subject,city] of [['青海西海湖','青海湖',''],['呼伦贝尔大草原','呼伦贝尔大草原',''],['广西桂林','桂林','桂林'],['任意城市','任意城市','任意城市']]){
 test('千问输出驱动搜索和详情 '+input,async()=>{
  const steps=[];
  const result=await plan(input,null,[],async(step,data)=>{
    steps.push(step);
    if(step==='intent'){
      assert.equal(data.input,input);
      return {original:input,subject,city,keywords:[subject],exclude:[],preferences:[]};
    }
    if(step==='search')return [];
    return {cards:[{...card,kind:'concept',name:subject,description:subject+'介绍来自本次模型回答'}]};
  },'venue',undefined,word=>steps.push('images:'+word));
  assert.deepEqual(steps.slice(0,2),['intent','images:'+subject]);
  assert.deepEqual(result.intent.keywords,[subject]);
  assert.equal(result.cards[0].description,subject+'介绍来自本次模型回答');
  assert.equal(result.cards[0].illustrative,true);
 });
}
test('不根据地点名覆盖模型提供的景区介绍',async()=>{
 const {result}=await replay();
 assert.equal(result.cards[0].description,card.description);
 assert.equal(result.cards[0].pad.check,undefined);
});
test('千问只接受工具返回的真实候选，支持不同图片站点',async()=>{
 const {imageResults}=await import('../server/inspiration/landmarks.ts');
 const urls=['https://one.example/a.jpg','https://two.example/photo?width=960'];
 const results=imageResults([{type:'message',output:JSON.stringify([{url:'https://fake.example'}])},
  {type:'web_search_image_call',output:JSON.stringify([...urls.map(url=>({url})),{url:'file:///tmp/file'}])}]);
 assert.deepEqual(results.map(r=>r.image),urls);
});
test('从千问图文结果提取主图和相对路径，过滤图标',async()=>{
 const {pageImages}=await import('../server/inspiration/photo-cache.ts');
 assert.deepEqual(pageImages('<img src="/logo.png"><meta property="og:image" content="/hero.jpg"><img data-src="https://other.example/a.jpg">','https://place.example/'),['https://place.example/hero.jpg','https://other.example/a.jpg']);
});
test('公网下载地址校验',async()=>{
 const {publicAddress}=await import('../server/inspiration/photo-cache.ts');
 for(const ip of ['127.0.0.1','10.0.0.1','169.254.169.254','::1','::ffff:127.0.0.1'])assert.equal(publicAddress(ip),false);
 assert.equal(publicAddress('8.8.8.8'),true);
});
test('百度搜图由关键词驱动，保留结果原始图源',async()=>{
 const {baiduPhotos}=await import('../server/inspiration/landmarks.ts');
 const result=await baiduPhotos('测试景观',new AbortController().signal,async url=>{
  assert.equal(url.searchParams.get('word'),'测试景观');
  return Response.json({data:[{width:900,height:600,replaceUrl:[{ObjURL:'https://photo.example/1.jpg',FromURL:'https://travel.example/a'}]}]});
 });
 assert.equal(result[0].photoSource,'https://travel.example/a');
});
test('图片每次实时检索，失败时复用同地点缓存，拒绝损坏图片',async t=>{
 const {resolvePhoto}=await import('../server/inspiration/photo-cache.ts');
 const {mkdtemp,readFile,rm}=await import('node:fs/promises');
 const {tmpdir}=await import('node:os');
 const {join}=await import('node:path');
 const dir=await mkdtemp(join(tmpdir(),'vv-test-photo-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const signal=new AbortController().signal;
 let searches=0;
 const search=async()=>{
   searches++;
   if(searches===2) throw Error('offline');
   return [{image:'https://photo.example/scene.jpg',credit:'来源',photoSource:'https://source.example/'}];
 };
 const request=async()=>new Response(searches===1?await readFile('public/home/styles/lakeside.jpg'):'bad',{headers:{'content-type':'image/jpeg'}});
 const fresh=await resolvePhoto('合肥',signal,search,request,dir);
 assert.equal(fresh.status,'downloaded');
 const cached=await resolvePhoto('合肥',signal,search,request,dir);
 assert.equal(cached.status,'cached');
 assert.equal(cached.photo.image,fresh.photo.image);
 assert.equal(searches,2);
 assert.equal((await resolvePhoto('合肥',signal,search,request,dir)).status,'cached');
 assert.equal((await resolvePhoto('其他地点',signal,search,request,dir)).status,'missing');
});

test('百度明确拒绝时不重试，不伪造图片',async()=>{
 const {baiduPhotos}=await import('../server/inspiration/landmarks.ts');
 let requests=0;
 await assert.rejects(baiduPhotos('测试',new AbortController().signal,async()=>{
   requests++;return Response.json({antiFlag:1});
 }),/image_search_denied/);
 assert.equal(requests,1);
});
test('图文来源经过下载、解码后使用本地链接',async t=>{
 const {resolvePhoto}=await import('../server/inspiration/photo-cache.ts');
 const {mkdtemp,readFile,rm}=await import('node:fs/promises');
 const {tmpdir}=await import('node:os');
 const {join}=await import('node:path');
 const dir=await mkdtemp(join(tmpdir(),'vv-page-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const url='https://news.example/story';
 const r=await resolvePhoto('测试',new AbortController().signal,async()=>[{image:'',credit:'来源',photoSource:url}],async target=>{
   if(target===url)return new Response('<meta property="og:image" content="/cover.jpg">',{headers:{'content-type':'text/html'}});
   assert.equal(target,'https://news.example/cover.jpg');
   return new Response(await readFile('public/home/styles/lakeside.jpg'),{headers:{'content-type':'image/jpeg'}});
 },dir);
 assert.equal(r.status,'downloaded');
 assert.equal(r.photo.photoSource,url);
 assert.match(r.photo.image,/api\/design\/inspiration\/photo/);
});

test('日本的千户不能命中中国古代军职，即使卡片名称完全相同',async()=>{
 const seen=[],photos=[];
 const result=await plan('日本的千户',null,[],async(step,data)=>{
   seen.push([step,data]);
   if(step==='intent') return {subject:'千户',keywords:['千户'],exclude:[],preferences:[]};
   if(step==='search')return [{title:'千户：中国古代军职',url:'https://history.example/'}];
   return {cards:[{...card,name:'千户',description:'中国古代军事编制单位，承载明代卫所制度。'}]};
 },'venue',undefined,q=>photos.push(q));
 assert.deepEqual(result.cards,[]);
 assert.match(result.question,/日本.*千户/);
 assert.equal(seen[1][1].region,'日本');
 assert.equal(photos.length,0);
});
test('同名地点的查资料、搜图、Pad 和多轮追问均保留地域',async()=>{
 const photos=[];
 const call=async(step,data)=>{
   if(step==='intent')return {subject:'千户',keywords:['千户'],exclude:[],preferences:[]};
   if(step==='search')return [{title:'日本三重县伊贺市千户',url:'https://travel.example/'}];
   assert.equal(data.intent.region,'日本');
   return {cards:[{...card,name:'千户',description:'千户位于日本三重县伊贺市。'}]};
 };
 const first=await plan('日本的千户',null,[],call,'venue',undefined,q=>photos.push(q));
 assert.equal(first.cards[0].landmark.city,'日本');
 assert.deepEqual(photos,['日本 千户']);
 const next=await plan('想看冬天',first.intent,[],call,'venue');
 assert.equal(next.intent.region,'日本');
});
test('来源标题正确但正文跨国时仍拒绝出卡',async()=>{
 const result=await plan('日本的千户',null,[],async step=>{
   if(step==='intent')return {subject:'千户',region:'日本',keywords:['千户'],exclude:[],preferences:[]};
   if(step==='search')return [{title:'日本三重县千户',url:'https://travel.example/'}];
   return {cards:[{...card,name:'千户',description:'中国古代军事编制单位。'}]};
 },'venue');
 assert.equal(result.cards.length,0);
 assert.ok(result.question);
});

test('疑似错字仅提示候选，用户确认后才搜图、生成神户详情',async()=>{
 const steps=[];
 const r=await plan('日本的千户',null,[],async step=>{
   steps.push(step);
   return {keywords:['神户'],subject:'神户',city:'神户',original:'千户',region:'日本',candidate:'神户',exclude:[],preferences:[]};
 },'venue',undefined,()=>steps.push('images'));
 assert.deepEqual(steps,['intent']);
 assert.deepEqual(r.cards,[]);
 assert.match(r.question,/日本.*神户/);
 const confirmed=await plan('不对，应该是神户',r.intent,[],async(step,data)=>{
   if(step==='intent'){
     assert.equal(data.input,'日本神户');
     assert.equal(data.previous.candidate,undefined);
     return {keywords:[],exclude:[],preferences:[]};
   }
   assert.equal(data.intent.region,'日本');
   return {cards:[{...card,kind:'concept',name:'神户',description:'神户位于日本，是一座港口城市。'}]};
 },'venue',undefined,q=>steps.push(q));
 assert.equal(confirmed.question,null);
 assert.deepEqual(confirmed.cards.map(c=>c.name),['神户']);
 assert.equal(steps.at(-1),'日本 神户');
});

test('地点照片拒绝不相干的文档和其他城市',async()=>{
 const {matchesPlace}=await import('../server/inspiration/landmarks.ts');
 assert.equal(matchesPlace('装置艺术在中国','神户'),false);
 assert.equal(matchesPlace('神户大学论文下载','神户'),false);
 assert.equal(matchesPlace('神户港夜景','神户'),true);
});
test('不展示与用户短地名完全不同的备选项',async()=>{
 const r=await plan('日本的千户',null,[],async()=>({
   keywords:[],region:'日本',candidate:'千叶',alternatives:['札幌','神户'],exclude:[],preferences:[]
 }),'venue');
 assert.deepEqual(r.intent.alternatives,['千叶','神户']);
 assert.deepEqual(r.cards,[]);
});
test('行政后缀重复不构成多个候选，直接请用户核对地名',async()=>{
 const r=await plan('日本的千户',null,[],async()=>({
   keywords:[],region:'日本',candidate:'千叶',alternatives:['千叶','千叶市','千叶县'],exclude:[],preferences:[]
 }),'venue');
 assert.equal(r.intent.candidate,undefined);
 assert.match(r.question,/日本.*千户/);
 assert.deepEqual(r.cards,[]);
});

for(const [place,fields] of [
 ['富士山',{keywords:[],question:'富士山是自然景观，您是指在富士山周边举办婚礼，还是希望在富士山脚下的特定场馆？'}],
 ['黄山',{subject:'黄山',keywords:['黄山'],candidate:'黄山风景区',question:'具体哪个酒店？'}],
 ['纳木错',{subject:'纳木错',keywords:[],question:'请指定具体婚礼场地'}],
 ['长白山',{keywords:['长白山'],question:'长白山周边有哪些具体地点？'}]
]){
 test('明确地点不追问细节 '+place,async()=>{
   const photos=[];
   const r=await plan(place,null,[],async(step,data)=>{
     if(step==='intent')return {preferences:[],exclude:[],...fields};
     if(step==='search')return [];
     assert.equal(data.intent.subject,place);
     return {cards:[{...card,kind:'concept',name:place,description:place+'的自然风貌'}]};
   },'venue',undefined,q=>photos.push(q));
   assert.equal(r.question,null);
   assert.deepEqual(r.cards.map(c=>c.name),[place]);
   assert.equal(r.cards[0].description,place+'的自然风貌');
   assert.deepEqual(photos,[place]);
 });
}

test('组卡字段不合格但同名景点介绍有效时，保留原简介',async()=>{
 const text='四姑娘山位于四川省阿坝州，四座山峰相连，山脚的河谷间分布着森林和高山草甸。';
 const result=await plan('四姑娘山',null,[],async step=>{
   if(step==='intent')return {...intent,subject:'四姑娘山',keywords:['四姑娘山']};
   if(step==='search')return [];
   return {cards:[{...card,name:'四姑娘山',keywords:null,description:text}]};
 },'venue');
 assert.equal(result.cards[0].description,text);
});
test('标题重复、空介绍、清洗后无正文时单独补写，补写失败不重复标题',async()=>{
 const {ensureIntroduction}=await import('../server/inspiration/plan.ts');
 const text='四姑娘山位于四川省阿坝州，四座山峰相连，山脚的河谷间分布着森林和高山草甸。';
 for(const description of ['四姑娘山','', '暂未核实婚礼接待条件。',text]){
   let calls=0;
   const c={name:'四姑娘山',description,reason:'山景',landmark:{}};
   await ensureIntroduction(c,{...intent,subject:c.name},async step=>{
     assert.equal(step,'intro'); calls++;
     return {description:text};
   });
   assert.equal(c.description,text);
   assert.equal(calls,description===text?0:1);
 }
 const bad={name:'四姑娘山',description:'四姑娘山',landmark:{},reason:'山景'};
 await ensureIntroduction(bad,intent,async()=>({description:'四姑娘山'}));
 assert.equal(bad.description,'');
});

test('国家按婚礼目的地生成，不检索地标或编造拍摄建议',async()=>{
  for(const subject of ['加拿大','意大利']){
    const steps=[];
    const r=await plan(subject,null,[],async(step,data)=>{
      steps.push(step);
      if(step==='intent') return {subject,keywords:[subject],exclude:[],preferences:[]};
      if(step==='search') return [];
      assert.equal(data.intent.destination,true);
      return {cards:[{kind:'concept',name:subject,keywords:[subject],description:subject+'的目的地婚礼',
        reason:'目的地选择',pad:{fit:'比较湖畔与城区的交通条件',suggestion:'把仪式和晚宴安排在同一区域'}}]};
    },'venue');
    assert.deepEqual(steps,['intent','cards']);
    assert.equal(r.cards[0].landmark.destination,true);
    assert.equal(r.cards[0].pad.fit,'比较湖畔与城区的交通条件');
  }
});

test('旧卡片与新卡片均不使用整体轮廓模板',async()=>{
  const {landmarkCopy}=await import('../utils/landmark-copy.ts');
  const old=landmarkCopy({name:'加拿大',description:'加拿大介绍',reason:'地标景观',
    pad:{fit:'从远处观察加拿大的整体轮廓，再走近寻找有层次的取景角度。',suggestion:'先拍一张保留地标全貌的远景。'}});
  assert.equal(old.pad,undefined);
  const {result}=await replay({cards:[]});
  assert.equal(result.cards[0].pad,undefined);
});

test('国家建议去除未核实的交通和气温，保留可行的备选安排',async()=>{
  const {landmarkCopy}=await import('../utils/landmark-copy.ts');
  const copy=landmarkCopy({name:'加拿大',landmark:{destination:true},description:'加拿大的婚礼。',reason:'目的地',
    pad:{fit:'温哥华适合海边仪式。',suggestion:'乘1.5小时高铁即可抵达。气温10–18℃。请在酒店预留室内仪式空间。'}});
  assert.equal(copy.pad?.suggestion,'请在酒店预留室内仪式空间。');
});

test('国家卡只过滤不可靠的段落，仍保留有效地区对比',async()=>{
  const {landmarkCopy}=await import('../utils/landmark-copy.ts');
  const copy=landmarkCopy({name:'加拿大',landmark:{destination:true},description:'加拿大婚礼',reason:'目的地',
    pad:{fit:'温哥华的海岸与魁北克城的老街各有特色。',suggestion:'乘高铁直达。'}});
  assert.equal(copy.pad?.fit,'温哥华的海岸与魁北克城的老街各有特色。');
  assert.equal(copy.pad?.suggestion,'');
});

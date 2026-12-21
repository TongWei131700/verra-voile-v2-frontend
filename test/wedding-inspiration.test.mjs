import assert from 'node:assert/strict';
import { test } from 'node:test';
import { categoryKeys, managedSection } from '../server/design/categories.ts';
import { entries } from '../server/design/catalog.ts';
import { plan } from '../server/inspiration/plan.ts';
import { sectionConfigs } from '../app/listing/section-config.ts';

const products = [{ id: 'p1', name: '示例商品', image: 'https://example.cn/i.jpg', description: '描述', local: 'local', styles: ['s1'] }];
const intent = (extra = {}) => ({ keywords: ['灵感'], exclude: [], preferences: [], question: '', ...extra });
const concept = { kind: 'concept', name: '新灵感', keywords: ['灵感'], description: '描述', reason: '理由' };
const provider = (cards = [concept], seen = []) => async (step, data) => {
  seen.push([step, data]);
  if (step === 'intent') return intent();
  if (step === 'search') return [];
  return { cards };
};

test('1.1 七板块目录产品字段齐备，可供板块化检索', async () => {
  for (const category of categoryKeys) {
    const rows = await entries(category, { products: {}, styles: {} });
    assert.ok(rows.length > 0, category);
    const rules = managedSection(category, { products: {}, styles: {} }).groups.flatMap(group => group.items);
    for (const { card, row } of rows.slice(0, 5)) {
      for (const key of ['id', 'name', 'image', 'local', 'description']) assert.equal(typeof card[key], 'string', category + ':' + key);
      assert.ok(Array.isArray(rules.filter(item => item.match(row, card)).map(item => item.slug)), category);
    }
  }
});

test('七板块组卡输出本板块 category 与本板块示意图', async () => {
  const { inspirationConfig } = await import('../server/inspiration/categories.ts');
  for (const category of categoryKeys) {
    const result = await plan('示例', null, products, provider(), category);
    assert.equal(result.cards.length, 1, category);
    assert.equal(result.cards[0].category, category);
    assert.equal(result.cards[0].image, inspirationConfig(category).image);
    assert.equal(result.cards[0].illustrative, true);
  }
});

test('模型自称他板块不改变请求板块', async () => {
  const result = await plan('示例', null, products, provider([{ ...concept, category: 'flowers' }]), 'wine');
  assert.equal(result.cards[0].category, 'wine');
});

test('意图轮收到当前板块，跨板块澄清不组卡不入库', async () => {
  const seen = [];
  const call = async (step, data) => {
    seen.push([step, data]);
    if (step === 'intent') return intent({ keywords: [], question: '请切换到场地灵感继续描述。' });
    throw new Error('不应继续调用');
  };
  const result = await plan('想要教堂场地', null, products, call, 'flowers');
  assert.deepEqual(result.cards, []);
  assert.match(result.question, /切换/);
  assert.equal(seen.length, 1);
  assert.equal(seen[0][1].category, 'flowers');
});

test('灰度名单默认七板块，可收窄且忽略非法板块', async () => {
  const { enabledCategories } = await import('../server/inspiration/categories.ts');
  const saved = process.env.INSPIRATION_CATEGORIES;
  try {
    delete process.env.INSPIRATION_CATEGORIES;
    assert.deepEqual(enabledCategories(), [...categoryKeys]);
    process.env.INSPIRATION_CATEGORIES = 'flowers, venue ,not-a-section';
    assert.deepEqual(enabledCategories(), ['flowers', 'venue']);
    process.env.INSPIRATION_CATEGORIES = '';
    assert.deepEqual(enabledCategories(), [...categoryKeys]);
  } finally {
    if (saved === undefined) delete process.env.INSPIRATION_CATEGORIES; else process.env.INSPIRATION_CATEGORIES = saved;
  }
});

test('快照键按板块隔离并兼容旧花艺键', async () => {
  const { rememberCards, savedCard } = await import('../utils/inspiration.ts');
  const store = new Map();
  globalThis.localStorage = {
    getItem: key => store.has(key) ? store.get(key) : null,
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: key => store.delete(key),
  };
  try {
    rememberCards('flowers', [{ id: 'c1', name: '紫藤', image: '/a.jpg', illustrative: false }], ['紫藤'], '/fallback.jpg');
    assert.equal(savedCard('flowers', '紫藤'), '/a.jpg');
    assert.equal(savedCard('venue', '紫藤'), null);
    store.set('vv.flower.name.旧花', 'old1');
    store.set('vv.flower.card.old1', JSON.stringify({ id: 'old1', name: '旧花', image: '/old.jpg' }));
    assert.equal(savedCard('flowers', '旧花'), '/old.jpg');
    assert.ok(store.has('vv.inspiration.flowers.name.旧花'));
    assert.equal(savedCard('dresses', '旧花'), null);
  } finally { delete globalThis.localStorage; }
});

test('空态示例按板块定制，不再跨板块复用礼服示例', () => {
  for (const category of categoryKeys) {
    const examples = sectionConfigs[category].hintExamples;
    assert.ok(Array.isArray(examples) && examples.length === 2, category);
  }
  assert.ok(sectionConfigs.venue.hintExamples.includes('城堡'));
  assert.ok(!sectionConfigs.venue.hintExamples.includes('蕾丝'));
  assert.ok(sectionConfigs.dresses.hintExamples.includes('蕾丝'));
});

test('审核页板块标签覆盖七板块', async () => {
  const { sections } = await import('../utils/design-sections.ts');
  for (const category of categoryKeys) {
    assert.ok(sections.some(section => section.category === category && section.title), category);
  }
});
test('每张卡携带独立方案，违规详情不影响其余卡片', async () => {
  const pad = {fit:'低矮花器保持视线通透', suggestion:'沿长桌间隔摆放小花瓶', check:'确认桌面宽度'};
  const {cards} = await plan('灵感', null, [], provider([
    {...concept,pad}, {...concept,name:'另一款',pad:{...pad,check:'保证供应'}}
  ]));
  assert.deepEqual(cards[0].pad,pad);
  assert.equal(cards[1].pad,undefined);
});

test('目录直达也生成详情，按商品 ID 对应并保留原描述', async () => {
  const rows = [1,2,3,4,5].map(i=>({...products[0],id:String(i),name:'灵感'+i}));
  const pad = {fit:'适合小型仪式',suggestion:'留出中央通道',check:'确认场地尺寸'};
  const {cards} = await plan('灵感',null,rows,provider([{...concept,kind:'catalog',catalogId:'2',pad}]));
  assert.equal(cards.length,4);
  assert.deepEqual(cards.find(c=>c.id==='2').pad,pad);
  assert.equal(cards.find(c=>c.id==='2').description,'描述');
});

test('点名东京塔只生成地标本身，保留塔下举办的要求', async()=>{
 const result=await plan('想去日本东京塔下举办',null,[],async step=>{
   if(step==='intent') return intent({subject:'东京塔',keywords:['日本','东京塔'],preferences:['塔下举办']});
   if(step==='search') return [];
   return {cards:[{...concept,name:'东京塔',description:'日本东京芝公园',pad:{fit:'塔身',suggestion:'仰拍'}}]};
 },'venue');
 assert.deepEqual(result.intent.keywords,['东京塔']);
 assert.deepEqual(result.cards.map(c=>c.name),['东京塔']);
 const card=result.cards[0];
 assert.deepEqual(result.intent.preferences,['塔下举办']);
 assert.match(card.description,/芝公园/);
 assert.equal(card.pad.check,undefined);
});

test('其他点名地标也按专名搜索，不用附近场所替代', async()=>{
  for(const match of [true,false]){
    const result=await plan('想去巴黎埃菲尔铁塔下举办',null,[],async (step,data)=>{
      if(step==='intent') return intent({subject:'埃菲尔铁塔',keywords:['巴黎','埃菲尔铁塔']});
      if(step==='search'){
        assert.deepEqual(data,{subject:'埃菲尔铁塔'});
        return [];
      }
      return {cards:[{...concept,name:'巴黎酒店'},...(match?[{...concept,name:'埃菲尔铁塔'}]:[])]};
    },'venue');
    assert.deepEqual(result.cards.map(c=>c.name),['埃菲尔铁塔']);
    assert.equal(result.question,null);
    if(!match) assert.equal(result.cards[0].kind,'concept');
  }
});

test('地标被拆词且生成卡未通过校验时用同名检索来源恢复',async()=>{
 const name='哈尔滨冰雪大世界';
 const r=await plan(name,null,[],async step=>{
   if(step==='intent') return intent({subject:name,keywords:['哈尔滨','冰雪大世界']});
   if(step==='search') return [{title:name+'官方网站',url:'https://example.org/park'}];
   return {cards:[]};
 },'venue');
 assert.equal(r.cards[0].name,name);
 assert.equal(r.cards[0].sources[0].title,name+'官方网站');
});

test('明确地标在来源标题缺失或模型引用无效时仍展示地标卡',async()=>{
 const name='哈尔滨冰雪大世界';
 for(const raw of [[],[{...concept,name,kind:'web',sourceId:99}],[{...concept,name:name+'附近酒店'}]]){
   const result=await plan(name,null,[],async step=>{
     if(step==='intent') return intent({subject:name,keywords:[name]});
     if(step==='search') return [{title:'example.org',url:'https://example.org/'}];
     return {cards:raw};
   },'venue');
   assert.equal(result.question,null);
   assert.deepEqual(result.cards.map(c=>c.name),[name]);
   assert.equal(result.cards[0].kind,'concept');
   assert.deepEqual(result.cards[0].sources,[]);
   assert.equal(result.cards[0].pad,undefined);
 }
});

test('七个板块缺图时使用对应首页模块封面',async()=>{
  const {moduleCover}=await import('../utils/design-sections.ts');
  for(const category of categoryKeys){
    const result=await plan('灵感',null,[],provider(),category);
    assert.equal(result.cards[0].image,moduleCover(category),category);
  }
});

test('七板块复核原话、卡片和 Pad，只放行明确通过的条目',async()=>{
  const {reviewCards,photoKey}=await import('../server/inspiration/guard.ts');
  const keys=new Set();
  for(const category of categoryKeys){
    keys.add(photoKey(category,'同名'));
    const rows=[{...concept,pad:{fit:'内容',suggestion:'建议',check:'问题'}},{...concept,name:'跑题'}];
    const review=answer=>reviewCards(category,'用户原话',intent(),rows,async(step,data)=>{
      assert.equal(step,'review');
      assert.equal(data.input,'用户原话');
      assert.equal(data.category,category);
      assert.deepEqual(data.cards[0].pad,rows[0].pad);
      return answer;
    });
    assert.deepEqual(await review({accepted:[0]}),[rows[0]]);
    for(const accepted of [[],['0'],[0,2],null]) assert.deepEqual(await review({accepted}),[]);
  }
  assert.equal(keys.size,7);
});

test('跨板块和有歧义的输入在搜索前停止，明确单一对象不追问规格',async()=>{
  for(const category of categoryKeys){
    for(const extra of [{scope:'other'},{needsDisambiguation:true}]){
      const out=await plan('灵感',null,[],async step=>{
        assert.equal(step,'intent');
        return intent(extra);
      },category);
      assert.ok(out.question);
      assert.deepEqual(out.cards,[]);
    }
    if(category==='venue') continue;
    const out=await plan('灵感',null,[],async step=>step==='intent'
      ?intent({scope:'current',item:'灵感',question:'需要哪种规格？'})
      :step==='search'?[]:{cards:[concept,{...concept,name:'灵感'}]},category);
    assert.deepEqual(out.cards.map(c=>c.name),['灵感']);
  }
});

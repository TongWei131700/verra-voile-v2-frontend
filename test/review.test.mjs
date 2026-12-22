import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';

import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { cp, symlink, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';
import pg from 'pg';
import { migrate } from '../db/migrate.mjs';
import { importCatalog } from '../db/import-catalog.mjs';

let postgres;
let folder;
let database;

before(async () => {
  const socket = createServer().listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const { port } = socket.address();
  await new Promise((resolve, reject) => socket.close(error => error ? reject(error) : resolve()));
  folder = await mkdtemp(join(tmpdir(), 'vv-review-'));
  postgres = new EmbeddedPostgres({
    databaseDir: join(folder, 'data'), port, user: 'postgres', password: 'review', persistent: true,
    authMethod: 'scram-sha-256', postgresFlags: ['-c', 'listen_addresses=127.0.0.1', '-c', 'unix_socket_directories='], onLog: () => {},
  });
  await postgres.initialise();
  await postgres.start();
  const url = `postgresql://postgres:review@127.0.0.1:${port}/postgres`;
  process.env.ADMIN_DATABASE_URL = url;
  process.env.DATABASE_URL = url;
  const pool = new pg.Pool({ connectionString: url });
  await migrate(pool);
  await importCatalog(pool, JSON.parse(await readFile(new URL('../db/data/venue-catalog.json', import.meta.url), 'utf8')));
  await pool.end();
  database = (await import('../server/admin-db.ts')).writer();
});

after(async () => {
  try { await database?.end(); } catch (error) { console.error('review cleanup end', error); }
  try { await (await import('../server/database.ts')).database().end(); } catch (error) { console.error('review cleanup public', error); }
  try { await postgres?.stop(); } catch (error) { console.error('review cleanup stop', error); }
  try { await rm(folder, { recursive: true, force: true }); } catch (error) { console.error('review cleanup rm', error); }
});

test('审核通过/驳回/同名冲突仅影响本板块正式目录', async () => {
  const { reviewDraft, readCatalog } = await import('../server/catalog-admin.ts');
  const metadata = { kind: 'concept', keywords: ['白色'], sources: [{ title: '来源', url: 'https://example.cn/a' }], reason: '理由', description: '描述' };
  await database.query(`INSERT INTO inspiration_drafts(category,normalized_name,name,request_text,metadata)
    VALUES ('venue','同名灵感','同名灵感','用户原话',$1),('dresses','同名灵感','同名灵感','用户原话',$1)`, [metadata]);
  const dressesBefore = await readCatalog('dresses');
  const approved = await reviewDraft('venue', {
    targetCategory: 'venue', decision: 'approve', key: '同名灵感', mentions: 1, name: '同名灵感',
    image: 'https://example.cn/cover.jpg', local: '', country: '', description: '描述', styles: [],
  });
  assert.ok(approved.productId.startsWith('idea-'));
  const venueAfter = await readCatalog('venue');
  assert.ok(venueAfter.products.some(item => item.id === approved.productId));
  const dressesAfter = await readCatalog('dresses');
  assert.equal(dressesAfter.products.length, dressesBefore.products.length);
  assert.ok(!dressesAfter.products.some(item => item.id === approved.productId));
  assert.equal((await database.query(`SELECT status FROM inspiration_drafts WHERE category='dresses' AND normalized_name='同名灵感'`)).rows[0].status, 'pending');

  await assert.rejects(() => reviewDraft('dresses', {
    targetCategory: 'dresses', decision: 'approve', key: '同名灵感', mentions: 1, name: dressesBefore.products[0].name,
    image: 'https://example.cn/cover.jpg', styles: [],
  }), /同名商品/);
  assert.equal((await database.query(`SELECT status FROM inspiration_drafts WHERE category='dresses' AND normalized_name='同名灵感'`)).rows[0].status, 'pending');

  const rejected = await reviewDraft('dresses', { decision: 'reject', key: '同名灵感', mentions: 1 });
  assert.equal(rejected.productId, null);
  assert.equal((await database.query(`SELECT status, product_id FROM inspiration_drafts WHERE category='dresses' AND normalized_name='同名灵感'`)).rows[0].status, 'rejected');
  await assert.rejects(() => reviewDraft('venue', { decision: 'reject', key: '同名灵感', mentions: 99 }), /已变化/);
});
test('千问 -1 不限量仍计数，0 禁用，正数并发限额有效', async t => {
  const { provider } = await import('../server/inspiration/provider.ts');
  const saved = {...process.env};
  t.after(()=>{process.env=saved;});
  process.env.QWEN_BASE_URL='https://cn-beijing.maas.qianwenaiapi.com/compatible-mode/v1';
  process.env.DASHSCOPE_API_KEY='test';
  const network=t.mock.method(globalThis,'fetch',async()=>Response.json({choices:[{index:0,finish_reason:'stop',message:{role:'assistant',content:'{"keywords":[],"exclude":[],"preferences":[]}'}}]}));
  const call=provider(new AbortController().signal,'budget-test');
  const spend=()=>call('intent',{});
  process.env.QWEN_DAILY_CALL_LIMIT='0';
  await assert.rejects(spend(),/limit/);
  process.env.QWEN_DAILY_CALL_LIMIT='-1';
  await spend();
  await spend();
  process.env.QWEN_DAILY_CALL_LIMIT='3';
  const attempts=await Promise.allSettled([spend(),spend()]);
  assert.equal(attempts.filter(a=>a.status==='fulfilled').length,1);
  process.env.QWEN_DAILY_CALL_LIMIT='-1';
  await spend();
  process.env.QWEN_DAILY_CALL_LIMIT='0';
  await assert.rejects(spend(),/limit/);
  assert.equal(network.mock.callCount(),4);
  assert.equal((await database.query('SELECT calls FROM inspiration_budget WHERE day=current_date')).rows[0].calls,4);
});

test('审核保留来源，目标独立校验，冲突回滚', async () => {
  const { reviewDraft, readCatalog } = await import('../server/catalog-admin.ts');
  await database.query("INSERT INTO inspiration_drafts(category,normalized_name,name,request_text) VALUES ('venue','花海','花海','花海')");
  const approve = extra => reviewDraft('venue', {decision:'approve',key:'花海',mentions:1,name:'花海',
    image:'https://example.cn/flowers.jpg',local:'',country:'',description:'',styles:[],...extra});
  await assert.rejects(approve({}), /板块/);
  await assert.rejects(approve({targetCategory:'unknown'}), /板块/);
  await assert.rejects(approve({targetCategory:'flowers', styles:['invalid']}), /风格/);
  await assert.rejects(approve({targetCategory:'flowers', revision:-1}), /更新/);
  const outcomes = await Promise.allSettled([approve({targetCategory:'flowers'}),approve({targetCategory:'flowers'})]);
  assert.equal(outcomes.filter(o => o.status === 'fulfilled').length,1);
  assert.equal(outcomes.find(o => o.status === 'rejected').reason.status,409);
  const result = outcomes.find(o => o.status === 'fulfilled').value;
  assert.ok((await readCatalog('flowers')).products.some(p=>p.id===result.productId));
  assert.ok(!(await readCatalog('venue')).products.some(p=>p.id===result.productId));
  assert.deepEqual((await database.query("SELECT category, suggested_category, approved_category FROM inspiration_drafts WHERE normalized_name='花海'")).rows,
    [{category:'venue',suggested_category:null,approved_category:'flowers'}]);
  await assert.rejects(approve({targetCategory:'flowers'}), /变化/);
});

test('建议独立于来源，非法分类归空', async () => {
  const { select } = await import('../server/inspiration/plan.ts');
  const pick = suggestedCategory => select([{kind:'concept',name:'玫瑰花海',keywords:['玫瑰'],reason:'花海',description:'玫瑰花海',suggestedCategory}],
    {keywords:['玫瑰'],exclude:[],preferences:[]},[],[],'venue')[0];
  assert.equal(pick('flowers').suggestedCategory,'flowers');
  assert.equal(pick('unknown').suggestedCategory,null);
});

test('筛选建议、来源、原话和最终归属，优先显示高频候选', async () => {
  const { filterDrafts } = await import('../utils/filter-drafts.ts');
  const row = {category:'venue', suggested_category:'flowers',name:'花海',request_text:'玫瑰',mentions:1,status:'pending'};
  const rows = [row,{...row,mentions:3},{...row,category:'wine'},{...row,status:'approved',approved_category:'wine'}];
  assert.deepEqual(filterDrafts(rows,'venue','玫瑰','flowers',true).map(r=>r.mentions),[3,1]);
  assert.equal(filterDrafts(rows,'','','wine',false).length,1);
});

test('开发环境审核卡片及人工改选', async () => {
  const root = join(folder,'ui');
  for (const file of ['app','utils','theme','server','scripts','next.config.mjs','tsconfig.json','package.json','postcss.config.mjs']) {
    await cp(file,join(root,file),{recursive:true});
  }
  for (const file of ['node_modules','public','db']) await symlink(join(process.cwd(),file),join(root,file));
  await database.query(`INSERT INTO inspiration_drafts(category,normalized_name,name,request_text,suggested_category)
    VALUES ('venue','玫瑰','玫瑰','花海','flowers'),('venue','山景','山景','山景',null)`);
  const secret=randomUUID();
  const base=process.env.NEXT_PUBLIC_BASE_PATH || '';
  const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const live=process.env.TEST_CARD_LIVE==='1';
  const modelEnv=live?{}:{DASHSCOPE_API_KEY:'',INSPIRATION_MODE:'mock'};
  const child=spawn(process.execPath,[join(process.cwd(),"node_modules/next/dist/bin/next"),'dev','--webpack','-H','127.0.0.1','-p','0'],
    {cwd:root,env:{...process.env,...modelEnv,LOCAL_ADMIN_HASH:'',LOCAL_ADMIN_SESSION_KEY:'',ADMIN_PASSWORD:secret,APP_ORIGIN:''}});
  let browser;
  try {
    const origin=await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('dev timeout')),30000);
      child.stderr.on('data',d=>console.error(String(d).slice(0,300)));
      child.stdout.on('data',data=>{
        const match=String(data).match(/http:\/\/127\.0\.0\.1:\d+/);
        if(match){clearTimeout(timer);resolve(match[0]);}
      });
    });
    browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE_PATH || (existsSync(chrome) ? chrome : undefined)});
    const page=await browser.newPage();
    page.setDefaultTimeout(12000);
    page.on('pageerror',e=>console.error(e.message.slice(0,200)));
    assert.equal((await page.request.get(origin+base+'/api/admin/catalog?inspirations=1')).status(),401);
    assert.equal((await page.request.get(origin+base+'/api/admin/card-batches')).status(),401);
    await page.goto(origin+base+'/admin/catalog?review=1');
    await page.locator('input[type=password]').fill(secret);
    await page.getByRole('button',{name:'登录'}).click();
    const card=page.locator('article').filter({hasText:'玫瑰'});
    await card.waitFor();
    await page.getByRole('link',{name:'智能制卡'}).click();
    await page.getByText('从素材生成选项卡').waitFor();
    await page.getByText('暂无生成记录').waitFor();
    for(const width of [1280,390]){
      await page.setViewportSize({width,height:850});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if(process.env.REVIEW_SCREENSHOTS) await page.screenshot({path:join(process.env.REVIEW_SCREENSHOTS,'vv23-'+width+'.png')});
    }
    await page.getByRole('button',{name:'文字',exact:true}).click();
    await page.getByLabel('素材文字').fill('科莫湖畔婚礼，白玫瑰拱门，木船旅拍，不要红玫瑰。');
    const submit=page.getByRole('button',{name:'生成选项卡'});
    if(live) {
      const run=async()=>{
        const response=page.waitForResponse(r=>r.url().endsWith('/api/admin/card-batches') && r.request().method()==='POST');
        await submit.click();
        const res=await response;
        assert.equal(res.status(),202);
        const {id}=await res.json();
        const deadline=Date.now()+100000;
        while(Date.now()<deadline) {
          const row=(await database.query('SELECT state FROM card_batches WHERE id=$1',[id])).rows[0];
          if(!['running','queued'].includes(row.state)) break;
          await new Promise(resolve=>setTimeout(resolve,600));
        }
        const batch=(await database.query('SELECT state,kind,results,error FROM card_batches WHERE id=$1',[id])).rows[0];
        console.log('live',JSON.stringify(batch));
        const first=batch.results.find(r=>r.outcome==='new');
        if(first) {
          const { reviewDraft,readCatalog,writeCatalog }=await import('../server/catalog-admin.ts');
          const draft=(await database.query("SELECT * FROM inspiration_drafts WHERE batch_id=$1 AND normalized_name=$2",[id,first.key])).rows[0];
          const target=draft.suggested_category;
          assert.ok(target);
          const approved=await reviewDraft('admin',{key:first.key,mentions:1,decision:'approve',targetCategory:target,
            name:draft.name+'验收'+id.slice(0,6),description:draft.metadata.description,country:'',local:'',styles:[],
            image:draft.metadata.image||'https://example.org/fixture.jpg'});
          const catalog=await readCatalog(target);
          assert.ok(catalog.products.some(p=>p.id===approved.productId));
          await writeCatalog(target,{kind:'products',operation:'delete',id:approved.productId,revision:catalog.revision});
          assert.ok(!(await readCatalog(target)).products.some(p=>p.id===approved.productId));
          console.log('已查验并删除',batch.kind,target,!!draft.metadata.image);
        }
        return batch;
      };
      const textResult=await run();
      const fixture=await browser.newPage({viewport:{width:720,height:320}});
      await fixture.setContent('<main style="padding:40px;background:#f4eee8;font:28px sans-serif"><h1>婚礼礼服精选</h1>珍珠缎面鱼尾婚纱 · 欧根纱公主裙</main>');
      const buffer=await fixture.screenshot();
      await fixture.close();
      await page.getByRole('button',{name:'截图',exact:true}).click();
      await page.locator('input[type=file]').setInputFiles({name:'test.png',mimeType:'image/png',buffer});
      await page.getByText('移除截图').waitFor();
      const imageResult=await run();
      assert.ok(textResult.results.some(r=>r.outcome==='new'));
      assert.ok(imageResult.results.some(r=>r.outcome==='new'));
      await page.locator('article').first().waitFor();
      if(process.env.REVIEW_SCREENSHOTS) await page.screenshot({path:join(process.env.REVIEW_SCREENSHOTS,'vv23-result.png'),fullPage:true});
      await page.getByRole('button',{name:'网页链接',exact:true}).click();
      await page.getByLabel('网页链接').fill('https://fondoambiente.it/luoghi/villa-del-balbianello');
      await page.getByLabel('补充要求').fill('仅生成一张 Villa del Balbianello 场地卡。证据摘录选取原文中的场地名。');
      const urlResult=await run();
      assert.ok(urlResult.results.some(r=>['new','product'].includes(r.outcome)));
      await database.query("DELETE FROM inspiration_drafts WHERE batch_id IS NOT NULL");
    } else {
      assert.ok(await submit.isDisabled());
      const api=origin+base+'/api/admin/card-batches';
      assert.equal((await page.request.post(api,{headers:{Origin:'https://example.invalid'},data:{}})).status(),403);
      const jobs=await import('../server/card-agent/jobs.ts');
      const id=randomUUID();
      const name='手捧花制卡测试';
      await jobs.submit({id,kind:'text',value:name});
      await jobs.work(async()=>({cards:[{name,category:'flowers',description:name,reason:'婚礼花艺',evidence:name}]}));
      await page.reload();
      const generated=page.locator('article').filter({hasText:name});
      await generated.waitFor();
      await generated.getByText('审核',{exact:true}).click();
      assert.equal(await page.locator('dialog select').inputValue(),'flowers');
      await page.locator('dialog input[name=image]').fill('https://example.org/test.jpg');
      await page.getByRole('button',{name:'确认入库 · 婚礼花艺'}).click();
      await generated.getByText('已入库',{exact:true}).waitFor();
      const {readCatalog,writeCatalog}=await import('../server/catalog-admin.ts');
      const saved=await readCatalog('flowers');
      const item=saved.products.find(p=>p.name===name);
      assert.ok(item);
      await writeCatalog('flowers',{kind:'products',operation:'delete',revision:saved.revision,id:item.id});
      assert.ok(!(await readCatalog('flowers')).products.some(p=>p.id===item.id));
    }
    await page.getByRole('button',{name:'网页链接',exact:true}).click();
    await page.getByLabel('网页链接').fill('https://example.org/');
    await page.getByRole('link',{name:/灵感审核/}).click();
    await card.waitFor();
    for (const width of [1280,390]) {
      await page.setViewportSize({width,height:844});
      assert.equal(await card.evaluate(el=>getComputedStyle(el.parentElement).gridTemplateColumns.split(' ').length),width===390?2:5);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if (process.env.REVIEW_SCREENSHOTS) await page.screenshot({path:join(process.env.REVIEW_SCREENSHOTS,'vv22-'+width+'.png')});
    }
    await card.getByText('玫瑰',{exact:true}).click();
    await page.getByText('关闭',{exact:true}).click();
    await card.getByText('审核',{exact:true}).click();
    const select=page.locator('dialog select');
    assert.equal(await select.inputValue(),'flowers');
    await page.locator('dialog input[name=name]').fill('花海测试');
    await page.locator('dialog input[type=checkbox]').first().check();
    await select.selectOption('photography');
    await page.locator('dialog input[type=checkbox]').first().waitFor();
    assert.equal(await page.locator('dialog input:checked').count(),0);
    assert.equal(await page.locator('dialog input[name=name]').inputValue(),'花海测试');
    await page.locator('dialog input[name=image]').fill('https://example.cn/rose.jpg');
    await page.getByRole('button',{name:'确认入库 · 摄影'}).click();
    await card.waitFor({state:'detached'});
    assert.equal((await database.query("SELECT approved_category FROM inspiration_drafts WHERE normalized_name='玫瑰'")).rows[0].approved_category,'photography');
    await page.locator('article').filter({hasText:'山景'}).getByText('审核',{exact:true}).click();
    assert.equal(await select.inputValue(),'');
    assert.ok(await page.getByText('确认入库',{exact:true}).isDisabled());
    await select.selectOption('flowers');
    await page.getByRole('button',{name:'确认入库 · 婚礼花艺'}).waitFor();
    await page.getByText('取消',{exact:true}).click();
    page.once('dialog', dialog => dialog.accept());
    await page.locator('article').filter({hasText:'山景'}).getByText('驳回',{exact:true}).click();
    await page.getByText('已驳回「山景」').waitFor();
    const { readCatalog } = await import('../server/catalog-admin.ts');
    const findProduct = async () => (await readCatalog('photography')).products.find(p => p.name === '花海测试');
    const product = await findProduct();
    assert.ok(product?.id.startsWith('idea-'));
    await page.getByRole('link',{name:'商品与风格'}).click();
    await page.getByLabel('板块',{exact:true}).selectOption('photography');
    await page.getByPlaceholder('搜索名称、标识或风格').fill(product.id);
    await page.getByRole('button',{name:/花海测试/}).click();
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button',{name:'删除',exact:true}).click();
    await page.getByText('已删除',{exact:true}).waitFor();
    assert.equal(await findProduct(),undefined);
    console.log('摄影目录核验通过，已删除测试商品',product.id);
    await database.query(`INSERT INTO inspiration_drafts(category,normalized_name,name,request_text)
      VALUES ('venue','a','批量甲','测试'),('venue','b','批量乙','测试'),('wine','c','保留丙','测试'),('venue','d','筛选丁','测试')`);
    await page.getByRole('link',{name:/灵感审核/}).click();
    await page.getByLabel('选择批量甲').check({timeout:3000});
    await page.getByLabel('选择批量乙').check();
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button',{name:/驳回所选/}).click();
    await page.getByText('批量乙',{exact:true}).waitFor({state:'detached'});
    const clear = page.getByRole('button',{name:/一键清空/});
    const search = page.getByPlaceholder('搜索商品或用户原话');
    await search.fill('筛选丁');
    await page.getByLabel(/全选/).check();
    assert.ok(await page.getByLabel('选择筛选丁').isChecked());
    page.once('dialog', dialog => dialog.accept());
    await clear.click();
    await page.getByText('暂无符合条件的记录').waitFor();
    await search.fill('');
    await page.getByLabel('选择保留丙').waitFor();
    page.once('dialog', dialog => dialog.dismiss());
    await clear.click();
    assert.equal(await page.locator('article').count(),1);
    page.once('dialog', dialog => dialog.accept());
    await clear.click();
    await page.getByText('暂无符合条件的记录').waitFor();
    assert.equal((await database.query("SELECT * FROM inspiration_drafts WHERE status='rejected' AND normalized_name IN ('a','b','c')")).rowCount,3);
  } finally {
    await browser?.close();
    if (child.exitCode === null && child.signalCode === null) {
      const stopped = once(child,'exit');
      child.kill();
      await stopped;
    }
  }
});

test('迁移仅为历史已入库记录回填归属', async () => {
  const client = await database.connect();
  try {
    await client.query('BEGIN');
    await client.query('CREATE TEMP TABLE inspiration_drafts(category text, status text, mentions int) ON COMMIT DROP');
    await client.query("INSERT INTO inspiration_drafts VALUES ('venue','approved',3),('flowers','pending',4),('wine','rejected',5)");
    await client.query(await readFile(new URL('../db/migrations/011_inspiration_categories.sql',import.meta.url),'utf8'));
    const rows = await client.query({text:'SELECT suggested_category, approved_category, mentions FROM inspiration_drafts ORDER BY mentions',rowMode:'array'});
    assert.deepEqual(rows.rows,[[null,'venue',3],[null,null,4],[null,null,5]]);
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }
});

test('批量清空遇到过期记录整批回滚', async () => {
  const { rejectDrafts } = await import('../server/catalog-admin.ts');
  await database.query("INSERT INTO inspiration_drafts(category,normalized_name,name,request_text) VALUES ('venue','old','旧','旧')");
  await assert.rejects(rejectDrafts([{category:'venue',key:'old',mentions:1},{category:'venue',key:'missing',mentions:1}]),{status:409});
  assert.equal((await database.query("SELECT status FROM inspiration_drafts WHERE normalized_name='old'")).rows[0].status,'pending');
});

test('制卡素材隔离，网页提取与图片解码', async () => {
  const { extractPage, validateURL, cleanImage } = await import('../server/card-agent/material.ts');
  for (const url of ['http://example.org','https://localhost','https://127.0.0.1','https://[::1]','https://x:y@example.org','https://example.org:8080']) {
    assert.throws(()=>validateURL(url));
  }
  const page=extractPage('<nav>导航</nav><script>脚本</script><main>白色花墙婚礼布置<img src="/flower.jpg" alt="白花墙"></main><footer>广告</footer>','https://example.org');
  assert.ok(page.text.includes('白色花墙'));
  assert.doesNotMatch(page.text,/导航|脚本|广告/);
  assert.equal(page.images[0].url,'https://example.org/flower.jpg');
  await assert.rejects(cleanImage(Buffer.from('bad')));
  assert.ok((await cleanImage(await readFile('public/home/hero/cover-floral.jpg'))).length);
});

test('Mastra 后台制卡，幂等、查重、取消、审核和删除', async () => {
  const { submit, work, control }=await import('../server/card-agent/jobs.ts');
  const { reviewDraft, readCatalog, writeCatalog }=await import('../server/catalog-admin.ts');
  const id=randomUUID(), text='月白玫瑰拱门';
  const input={id,kind:'text',value:text,note:''};
  const row=async key=>(await database.query('SELECT * FROM card_batches WHERE id=$1',[key])).rows[0];
  const generate=async()=>({cards:[{name:text,evidence:text,description:'拱门',reason:'来自原文',keywords:['玫瑰'],category:'flowers'}]});
  await submit(input);
  await submit(input);
  await assert.rejects(submit({...input,value:'另一个输入'}),{status:409});
  await work(generate);
  const first=await row(id);
  assert.equal(first.state,'done',first.error);
  const candidate=first.results[0];
  assert.equal(candidate.outcome,'new');
  const again=randomUUID();
  await submit({...input,id:again});
  await work(generate);
  assert.equal((await row(again)).results[0].outcome,'duplicate');
  const cancelled=randomUUID();
  await submit({...input,id:cancelled});
  await control(cancelled,'cancel');
  await work(generate);
  assert.equal((await row(cancelled)).state,'cancelled');
  const approved=await reviewDraft('admin',{key:candidate.key,mentions:1,decision:'approve',targetCategory:'flowers',
    name:text,styles:[],country:'',local:'',description:'花艺',image:'https://example.org/arch.jpg'});
  const catalog=await readCatalog('flowers');
  assert.ok(catalog.products.some(p=>p.id===approved.productId));
  await writeCatalog('flowers',{operation:'delete',kind:'products',id:approved.productId,revision:catalog.revision});
  assert.ok(!(await readCatalog('flowers')).products.some(p=>p.id===approved.productId));
});

test('过期原件清除，失联任务恢复，已取消任务忽略迟到结果', async () => {
  const { submit, work, maintain, control }=await import('../server/card-agent/jobs.ts');
  const id=randomUUID(),name='延迟月光花架';
  const input={id,kind:'text',value:name};
  await submit(input);
  await work(async()=>{
    await control(id,'cancel');
    return {cards:[{name,category:'flowers',description:name,evidence:name,reason:name}]};
  });
  assert.equal((await database.query('SELECT 1 FROM inspiration_drafts WHERE batch_id=$1',[id])).rowCount,0);
  await database.query("UPDATE card_batches SET state='running',started_at=now()-interval '2 minutes' WHERE id=$1",[id]);
  await maintain();
  await control(id,'retry');
  await database.query("UPDATE card_batches SET created_at=now()-interval '8 days' WHERE id=$1",[id]);
  await maintain();
  assert.deepEqual((await database.query('SELECT material,state FROM card_batches WHERE id=$1',[id])).rows[0],{material:null,state:'failed'});
  await assert.rejects(control(id,'retry'),{status:409});
});

test('候选有明确来源，排除项、重复卡、伪造证据和已有用户记录不写新卡', async () => {
  const { submit, work }=await import('../server/card-agent/jobs.ts');
  const id=randomUUID(),name='雪绒花球';
  const base={description:'白色花球',reason:'仪式',category:'flowers',keywords:[],imageIndex:-1,box:[],fit:''};
  await database.query("INSERT INTO inspiration_drafts(category,normalized_name,name,request_text) VALUES ('flowers','月色花环','月色花环','原始请求')");
  await submit({id,kind:'text',value:name+'，月色花环，不要紫玫瑰'});
  await work(async()=>({cards:[name,name,'月色花环','紫玫瑰','伪造条目'].map(label=>({...base,name:label,evidence:label}))}));
  const rows=await database.query('SELECT name FROM inspiration_drafts WHERE batch_id=$1',[id]);
  assert.deepEqual(rows.rows,[{name}]);
  assert.deepEqual((await database.query("SELECT mentions,request_text FROM inspiration_drafts WHERE normalized_name='月色花环'")).rows,[{mentions:1,request_text:'原始请求'}]);
  assert.equal((await database.query('SELECT state FROM card_batches WHERE id=$1',[id])).rows[0].state,'partial');
});

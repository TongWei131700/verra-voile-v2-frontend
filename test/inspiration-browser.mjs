import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const categories=['venue','wedding-team','flowers','dresses','photography','wine','travel-photo'].filter(c=>!process.argv[2]||c===process.argv[2]);
const b=await chromium.launch({channel:'chrome'});
try {
for(const category of categories){
for(const width of [390,1280]){
 const p=await b.newPage({viewport:{width,height:850}});
 p.setDefaultTimeout(8000);
 const origin='http://127.0.0.1:3000';
 let calls=0;
 const names=['灵感甲','灵感乙','灵感丙','灵感丁'].slice(0,width===390?2:4).map(n=>category+' '+n);
 await p.route('**/api/design/inspiration',async r=>{
   if(r.request().method()==='GET') return r.fulfill({json:{enabled:true,categories:['venue','wedding-team','flowers','dresses','photography','wine','travel-photo']}});
   calls++;
   await new Promise(resolve=>setTimeout(resolve,700));
   return r.fulfill({json:{mode:'mock',category,contextId:'ctx',count:0,intent:{keywords:['白色'],exclude:['玫瑰'],preferences:['白色多一些']},warnings:[],
    cards:names.map((name,i)=>({name,category,kind:'concept',illustrative:true,reason:'板块示意',id:'fake'+i,sources:[],image:'/home/hero/cover-floral.jpg',keywords:['白色'],description:'本地模拟',pad:{fit:'适合'+name,suggestion:'建议'+name,check:'确认'+name}}))}});
 });
 await p.goto(origin+'/listing?category='+category);
 await p.getByRole('button',{name:/您最/}).click();
 const type=async s=>{await p.getByLabel('继续补充灵感').fill(s);await p.getByRole('button',{name:'发送',exact:true}).click()};
 await type('想要白色多一些');
 await p.getByText('正在生成您的婚礼选项…',{exact:true}).waitFor({timeout:3000});
 const bubble=p.getByText('想要白色多一些',{exact:true});
 const bg=await bubble.evaluate(el=>getComputedStyle(el).backgroundColor);
 const lab=bg.match(/^lab\(([\d.]+) ([-\d.e]+) ([-\d.e]+)\)$/);
 const rgb=bg.match(/^rgb\((\d+), (\d+), (\d+)\)$/);
 assert.ok(lab ? Math.abs(+lab[2])<1 && Math.abs(+lab[3])<1 && +lab[1]<20 : rgb && rgb[1]===rgb[2] && rgb[2]===rgb[3] && +rgb[1]<40, '对话气泡应为中性深色而非绿色: '+bg);

 const status=p.getByText('正在生成您的婚礼选项…',{exact:true});
 const preview=p.locator('[data-card-skeleton]');
 assert.equal(await preview.count(),1);
 const box=await preview.boundingBox();
 const line=await status.boundingBox();
 assert.ok(line.y+line.height<=box.y,'思考文字应独立位于卡片上方');
 const grid=await p.locator('ul[aria-label="灵感选项卡"]').boundingBox();
 assert.ok(Math.abs(box.width-(grid.width+12)/(width<1024?2:4)+12)<1);
 assert.equal(await preview.evaluate(el=>getComputedStyle(el,'::after').animationName),'inspiration-sweep');
 await p.emulateMedia({reducedMotion:'reduce'});
 assert.equal(await preview.evaluate(el=>getComputedStyle(el,'::after').animationName),'none');
 await p.emulateMedia({reducedMotion:'no-preference'});
 const cards=p.locator('ul[aria-label="灵感选项卡"] button');
 await cards.nth(0).waitFor();
 assert.equal(await cards.count(),names.length);
 assert.ok(Math.abs((await cards.first().boundingBox()).width-box.width)<1);
 const {chapters}=await (await p.request.get(origin+'/api/home')).json();
 const expected=chapters.find(c=>c.category===category).cover;
 assert.equal(await cards.locator('img').count(),names.length);
 await cards.first().getByText('示意图').waitFor();
 const checkCover=async img=>{
   assert.equal(await img.getAttribute('src'),expected);
   await img.evaluate(el=>el.decode());
 };
 await checkCover(cards.first().locator('img'));
 assert.equal(await p.locator('[data-card-skeleton]').count(),0);
 await p.getByText('白色多一些 ×',{exact:true}).waitFor();
 const pad=p.locator('dialog h2#detail-name');
 const pick=async index=>{
   await cards.nth(index).click();
   await pad.waitFor();
   const photos=pad.locator('xpath=ancestor::dialog[1]').locator('img');
   await checkCover(photos.first());
   assert.equal(await pad.textContent(),names[index]);
   assert.deepEqual(await p.locator('dialog dl dd').allTextContents(),['适合','建议','确认'].map(t=>t+names[index]));
   await p.getByRole('button',{name:'加入',exact:true}).click();
   await pad.waitFor({state:'detached'});
 };
 await pick(0);await pick(1);
 await cards.nth(1).click();await pad.waitFor();
 await p.getByRole('button',{name:'取消',exact:true}).click();
 await pad.waitFor({state:'detached'});
 await type('白色多一些');
 await p.getByText('白色多一些',{exact:true}).waitFor();
 await p.getByText('加入编排',{exact:true}).click();
 await p.waitForURL('**/design?category='+category);
 await p.reload();
 await p.getByText(names[0],{exact:true}).first().waitFor({state:'attached'});
 assert.equal(calls,2);
 assert.equal(await p.getByText(names[1],{exact:true}).count(),0);
 console.log(category,width,'OK');
 await p.close();
}
}
}finally{await b.close()}
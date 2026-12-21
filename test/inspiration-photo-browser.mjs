import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({channel:'chrome'});
try {
 const page=await browser.newPage({viewport:{width:515,height:805}});
 page.setDefaultTimeout(32000);
 const input=process.argv[2]||'合肥';
 if(process.env.REPLAY_INTENT==='1'){
   
   const {resolvePhoto}=await import('../server/inspiration/photo-cache.ts');
   const signal=AbortSignal.timeout(15000);
   const {status,photo}=await resolvePhoto(input,signal,async()=>{throw Error('offline')});
   assert.equal(status,'cached');
   await page.route('**/api/design/inspiration',r=>r.fulfill({json:{
     mode:'mock',category:'venue',count:0,warnings:[],intent:{keywords:[input],exclude:[],preferences:[]},
     cards:[{name:input,id:'replay',category:'venue',kind:'concept',keywords:[input],description:input,reason:input,
     sources:[],illustrative:false,image:photo.image,landmark:{address:input,city:'',...photo}}]
   }}));
 }
 await page.goto('http://127.0.0.1:3000/listing?category=venue');
 await page.getByRole('button',{name:/您最/}).click();
 await page.getByLabel('继续补充灵感').fill(input);
 const response=page.waitForResponse(r=>r.url().includes('/api/design/inspiration'));
 await page.getByRole('button',{name:'发送',exact:true}).click();
 const data=await (await response).json();
 assert.equal(data.cards?.length,1,data.error||data.question);
 const card=data.cards[0];
 assert.equal(card.illustrative,false,'未找到地点实景照片');
 assert.ok(card.landmark?.photoSource,'缺少图片出处');

 assert.match(card.image,/^\/api\/design\/inspiration\/photo\?id=[a-f0-9]{64}$/);
 const tile=page.locator('li.inspiration-option');
 async function verifyImage(img){
   await img.waitFor({state:'visible',timeout:5000});
   const src=await img.evaluate(async el=>{await el.decode();if(!el.naturalWidth)throw Error('图片未解码');return el.currentSrc});
   assert.equal(src,new URL(card.image,page.url()).href);
 }
 await verifyImage(tile.locator('img'));
 await tile.evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));
 await tile.screenshot({path:'/tmp/vv-place-card.png'});
 await tile.locator('button').click();
 const pad=page.locator('dialog[open]').last();
 await pad.locator('#detail-name').waitFor();
 await verifyImage(pad.locator('img').first());
 assert.equal(await pad.locator('#detail-name').innerText(),card.name);
 console.log('实景图验证通过',card.name);
} finally {await browser.close()}

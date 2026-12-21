import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome'});
try {
 const page=await browser.newPage({viewport:{width:515,height:805}});
 page.setDefaultTimeout(5000);
 const name='哈尔滨冰雪大世界';
 await page.route('**/api/design/inspiration',r=>r.fulfill({json:{
   mode:'qwen',category:'venue',intent:{keywords:[name],exclude:[],preferences:[]},warnings:[],count:1,
   cards:[{id:'old',name,category:'venue',kind:'concept',keywords:[name],image:'/home/styles/castle.jpg',
     reason:'意向场地 · 资料待核实',description:'冬日冰雕在夜间点亮。暂未核实场地资料及婚礼接待条件。',
     pad:{fit:'意向地点',suggestion:'向场地方确认',check:'拍摄许可'},
     landmark:{address:name,city:'',credit:'Wikimedia Commons',photoSource:'https://commons.wikimedia.org/'},
     sources:[{title:'景区',url:'https://ice.hrbicesnow.com/'}]}]
 }}));
 await page.goto('http://127.0.0.1:3000/listing?category=venue');
 await page.getByRole('button',{name:/您最/}).click();
 await page.getByLabel('继续补充灵感').fill(name);
 await page.getByRole('button',{name:'发送',exact:true}).click();
 const tile=page.locator('ul[aria-label="灵感选项卡"] li.inspiration-option');
 assert.equal((await tile.innerText()).replace(/\s/g,''),'＋'+name);
 assert.equal(await tile.locator('a').count(),0);
 await tile.locator('button').click();
 const pad=page.locator('dialog[open]').last();
 await pad.locator('#detail-name').waitFor();
 const content=await pad.innerText();
 assert.match(content,/冰雕/);
 assert.doesNotMatch(content,/待核实|举办前确认|婚礼接待|拍摄许可|已按您的意向/);
 assert.equal(await pad.locator('a[href*="commons.wikimedia"]').count(),1);
 assert.equal(await pad.locator('a[href*="ice.hrbicesnow"]').count(),1);
 console.log('旧版地标卡片和 Pad 通过');
} finally {await browser.close()}

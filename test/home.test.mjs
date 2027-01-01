import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

let server;
let origin;
let homepage;
let output = '';

before(async () => {
  origin = process.env.VERRA_SMOKE_ORIGIN;
  if (!origin) {
    const probe = createServer();
    probe.listen(0, '127.0.0.1');
    await once(probe, 'listening');
    const { port } = probe.address();
    await new Promise((resolve, reject) => {
      probe.close(error => error ? reject(error) : resolve());
    });

    origin = `http://127.0.0.1:${port}`;
    server = spawn(process.execPath, [
      'node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', String(port),
    ]);
    for (const stream of [server.stdout, server.stderr]) {
      stream.on('data', chunk => { output += chunk; });
    }
  }

  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (server && server.exitCode !== null) break;
    const response = await fetch(origin + basePath + '/', { signal: AbortSignal.timeout(1000) }).catch(() => null);
    if (response) {
      assert.equal(response.status, 200);
      homepage = await response.text();
      return;
    }
    await delay(100);
  }
  assert.fail(`Next.js did not start.\n${output}`);
});

after(async () => {
  if (server && server.exitCode === null && server.signalCode === null) {
    const closed = once(server, 'close');
    server.kill();
    await closed;
  }
});

test('星图首页提供首屏骨架，接口返回七个主题与可访问的推荐图', async () => {
  assert.match(homepage, /id="venue-preview"/);
  assert.match(homepage, /aria-label="首页加载中"/);
  const response = await fetch(origin + basePath + '/api/home');
  assert.equal(response.status, 200);
  const { chapters } = await response.json();
  assert.deepEqual(chapters.map(item => item.category), ['venue','wedding-team','flowers','dresses','photography','wine','travel-photo']);
  assert.deepEqual(chapters[0].cards.map(card => card.title), ['草原','教堂','城堡']);
  for (const { category, listing, design, cover, cards } of chapters) {
    assert.equal(listing, '/listing?category=' + category);
    assert.equal(design, '/design?category=' + category);
    assert.equal(cards.length, 3);
    for (const card of cards) assert.ok(card.href.startsWith(design + '&style='));
    for (const src of [cover, ...cards.map(card => card.image)]) {
      assert.ok(src.startsWith(basePath + '/home/'), src);
      const image = await fetch(origin + src, { method: 'HEAD' });
      assert.equal(image.status, 200);
      assert.match(image.headers.get('content-type'), /^image\//);
    }
  }
});

test('旧预览入口、旧后台入口和已移除的目录均返回 404', async () => {
  for (const path of ['/atlas', '/admin/ota', '/styles', '/categories/venue', '/styles/castle/venue-1', '/my-wedding']) {
    assert.ok(!homepage.includes(`href="${basePath}${path}`), path);
    assert.equal((await fetch(origin + basePath + path)).status, 404, path);
  }
  const legacy = await fetch(origin + basePath + '/listing?style=castle');
  assert.equal(legacy.status, 200);
  assert.ok(legacy.url.endsWith(basePath + '/listing?category=venue'), legacy.url);
});

test('构建样式和图片优化请求使用应用路径', async () => {
  const css = homepage.match(/<link rel="stylesheet" href="([^"]+)"/)?.[1];
  assert.ok(css?.startsWith(basePath + '/_next/static/'));
  assert.equal((await fetch(origin + css)).status, 200);
  const image = basePath + '/_next/image?url=' + encodeURIComponent(basePath + '/home/hero/cover-destination.jpg') + '&w=640&q=75';
  assert.equal((await fetch(origin + image)).status, 200);
});

test('订单汇总显示我的方案和返回编排入口', async () => {
  const response = await fetch(origin + basePath + '/order');
  assert.equal(response.status, 200, output);
  const page = await response.text();
  assert.match(page, /<h1[^>]*>我的方案<\/h1>/);
  assert.match(page, /aria-label="返回编排"/);
  assert.ok(page.includes(basePath + '/order/back.svg'));
  assert.doesNotMatch(page, /¥8,400.00/);
});


test('商品后台独立登录，旧配置页面和接口已移除', async () => {
  const url = origin + basePath;
  for (const path of ['/ota', '/api/admin/ota']) assert.equal((await fetch(url + path)).status, 404);
  assert.equal((await fetch(url + '/api/admin/catalog')).status, 401);
  assert.match(await (await fetch(url + '/admin/catalog')).text(), /管理员密码/);
});

test('灵感接口在未配置环境关闭，可用性探测不泄露配置', async () => {
  const probe = await (await fetch(origin + basePath + '/api/design/inspiration')).json();
  assert.equal(probe.enabled, false);
  assert.deepEqual(probe.categories, []);
  for (const category of ['venue', 'wedding-team', 'flowers', 'dresses', 'photography', 'wine', 'travel-photo']) {
    const response = await fetch(origin + basePath + '/api/design/inspiration', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ category, input: '紫罗兰手捧花', requestId: '7be92ff1-a79b-4003-9675-b68840cf5782' }),
    });
    assert.equal(response.status, 404, category);
  }
});

test('提炼婚礼想法时区分明确需求、否定和延伸灵感', async () => {
  const send = input => fetch(origin + basePath + '/api/design/extract-tags', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ input }),
  });
  const response = await send('瑞士的草原上，白色鲜花和落日仪式，不要香槟塔，白色鲜花');
  assert.equal(response.status, 200);
  const { tags, suggestions } = await response.json();
  assert.deepEqual(tags, ['瑞士草原', '白色鲜花', '落日仪式']);
  assert.ok(![...tags, ...suggestions].includes('香槟塔'));
  assert.equal((await send(' ')).status, 400);
});

test('目的地接口分页返回原站场地数据并支持搜索与筛选', async () => {
  const path = origin + basePath + '/api/design/destinations';
  const first = await (await fetch(path + '?page=1&pageSize=5')).json();
  assert.equal(first.items.length, 5);
  assert.ok(first.total > 5);
  assert.equal(first.hasMore, true);
  assert.ok(first.facets.countries.length > 0);
  assert.ok(first.facets.venueTypes.length > 0);
  assert.equal(first.facets.countries.reduce((sum, option) => sum + option.count, 0) >= 5, true);
  for (const item of first.items) {
    assert.ok(item.slug && item.name && item.cover && item.country);
    assert.ok(item.cover.startsWith('https://europewedding.cn/uploads/'));
    assert.equal(item.source, 'https://europewedding.cn/destinations/' + item.slug);
  }
  const second = await (await fetch(path + '?page=2&pageSize=5')).json();
  assert.equal(new Set([...first.items, ...second.items].map(item => item.slug)).size, 10);
  const last = await (await fetch(path + '?page=' + Math.ceil(first.total / 5) + '&pageSize=5')).json();
  assert.equal(last.hasMore, false);
  assert.ok(last.items.length >= 1);
  const search = await (await fetch(path + '?page=1&pageSize=20&q=' + encodeURIComponent('城堡'))).json();
  assert.ok(search.total > 0);
  assert.ok(search.total < first.total);
  assert.ok(search.items.every(item => JSON.stringify(item).includes('城堡')));
  const country = first.facets.countries[0].value;
  const filtered = await (await fetch(path + '?page=1&pageSize=40&country=' + encodeURIComponent(country))).json();
  assert.ok(filtered.total > 0);
  assert.ok(filtered.total <= first.total);
  assert.ok(filtered.items.every(item => item.country === country));
  const venueType = first.facets.venueTypes[0].value;
  const typed = await (await fetch(path + '?page=1&pageSize=40&venueType=' + encodeURIComponent(venueType))).json();
  assert.ok(typed.total > 0);
  assert.ok(typed.items.every(item => item.venueTypes.includes(venueType)));
  const combined = await (await fetch(path + '?page=1&pageSize=40&country=' + encodeURIComponent(country) + '&venueType=' + encodeURIComponent(venueType))).json();
  assert.ok(combined.items.every(item => item.country === country && item.venueTypes.includes(venueType)));
  assert.ok(combined.total <= filtered.total && combined.total <= typed.total);
  for (const query of ['page=0', 'page=abc', 'pageSize=0', 'pageSize=41', 'country=' + 'x'.repeat(61), 'venueType=' + 'x'.repeat(61)]) {
    assert.equal((await fetch(path + '?' + query)).status, 400, query);
  }
});

test('板块目录接口分页返回原站数据并支持搜索、筛选与详情', async () => {
  const path = origin + basePath + '/api/design/listing/wedding-team';
  const first = await (await fetch(path + '?page=1&pageSize=5')).json();
  assert.equal(first.items.length, 5);
  assert.ok(first.total > 5);
  assert.equal(first.hasMore, true);
  assert.equal(first.page, 1);
  assert.equal(first.pageSize, 5);
  assert.ok(Array.isArray(first.facets));
  assert.equal(first.facets[0].key, 'specialty');
  assert.equal(first.facets.some(group => group.key === 'country'), false);
  assert.ok(first.facets[0].options.length > 0);
  for (const item of first.items) {
    assert.ok(item.slug && item.name && item.cover);
    assert.ok(item.cover.startsWith('https://europewedding.cn/uploads/'));
    assert.equal(typeof item.nameEn, 'string');
    assert.equal(typeof item.country, 'string');
    assert.equal(typeof item.feature, 'string');
    assert.equal(typeof item.tagline, 'string');
  }
  const facet = first.facets[0].options[0];
  assert.ok(facet.value && facet.label && facet.count > 0);
  const second = await (await fetch(path + '?page=2&pageSize=5')).json();
  assert.equal(new Set([...first.items, ...second.items].map(item => item.slug)).size, 10);
  const last = await (await fetch(path + '?page=' + Math.ceil(first.total / 5) + '&pageSize=5')).json();
  assert.equal(last.hasMore, false);
  assert.ok(last.items.length >= 1);
  const filtered = await (await fetch(path + '?page=1&pageSize=40&specialty=' + encodeURIComponent(facet.value))).json();
  assert.equal(filtered.total, facet.count);
  assert.ok(filtered.items.length > 0);
  const search = await (await fetch(path + '?page=1&pageSize=20&q=' + encodeURIComponent(first.items[0].name))).json();
  assert.ok(search.total > 0);
  assert.ok(search.items.some(item => item.slug === first.items[0].slug));
  const detailPath = origin + basePath + '/api/design/catalog/wedding-team/' + encodeURIComponent(first.items[0].slug);
  const detailResponse = await fetch(detailPath);
  assert.equal(detailResponse.status, 200);
  const detail = await detailResponse.json();
  assert.equal(detail.name, first.items[0].name);
  assert.ok(detail.photos.length > 0);

  const wine = await (await fetch(origin + basePath + '/api/design/listing/wine?page=1&pageSize=3')).json();
  assert.equal(wine.items.length, 3);
  assert.deepEqual(wine.facets.map(group => group.key), ['type', 'region', 'vintage']);

  for (const query of [
    'page=0', 'page=abc', 'pageSize=41', 'q=' + 'x'.repeat(101), 'specialty=' + 'x'.repeat(61),
    Array.from({ length: 31 }, (_, index) => 'specialty=v' + index).join('&'),
  ]) {
    assert.equal((await fetch(path + '?' + query)).status, 400, query);
  }
  assert.equal((await fetch(origin + basePath + '/api/design/listing/unknown')).status, 404);
  assert.equal((await fetch(origin + basePath + '/api/design/listing/venue')).status, 404);
});

test('教堂目录分批返回不同场地，支持跨页搜索与多国筛选', async () => {
  const page = async query => (await fetch(origin + basePath + '/api/design/chapels?' + query)).json();
  const first = await page('');
  assert.equal(first.items.length, 6);
  assert.ok(first.total > first.items.length);
  const second = await page('page=2');
  assert.equal(new Set([...first.items, ...second.items].map(x => x.id)).size, 12);
  assert.equal((await page('q=' + second.items[0].id)).items[0].id, second.items[0].id);
  const matches = await page('country=瑞士&feature=城堡教堂&feature=私人教堂');
  assert.deepEqual(matches.items.map(item => item.id), ['schloss-spiez']);
  const filtered = await page('country=瑞士&country=荷兰');
  assert.deepEqual(new Set(filtered.items.map(x => x.country)), new Set(['瑞士','荷兰']));
});

test('教堂详情按需返回相册和整处场地容量', async () => {
  const get = slug => fetch(origin + basePath + '/api/design/chapels/' + slug);
  const response = await get('schloss-spiez');
  assert.equal(response.status, 200);
  const detail = await response.json();
  const source = 'https://europewedding.cn';
  const { data } = await (await fetch(source + '/api/products/crawled-venues/schloss-spiez')).json();
  assert.equal(detail.description, data.description_cn);
  assert.deepEqual(detail.photos, [...new Set([data.cover_image, ...data.gallery_images].map(path => new URL(path, source).href))]);
  assert.equal(detail.capacity, 150);
  assert.equal(detail.price, 8000);
  assert.equal(detail.groups.length, 4);
  assert.equal((await get('missing')).status, 404);
});

test('原站目录可按不含重音的名字搜索，并保留原始详情标识', async () => {
  const path = origin + basePath + '/api/design/catalog/travel-photo';
  const {items} = await (await fetch(path + '?q=tromso-aurora')).json();
  assert.equal(items[0]?.id, 'tromsø-aurora');
  const detail = await (await fetch(path + '/' + encodeURIComponent(items[0].id))).json();
  assert.equal(detail.name, items[0].name);
  assert.ok(detail.photos.length > 0);
  assert.equal((await fetch(origin + basePath + '/api/design/catalog/not-a-module')).status, 404);
});

test('设计页按已发布版本选择默认场景，旧工作台仍可访问', async () => {
  const info=await (await fetch(origin+basePath+'/api/design/scenes')).json();
  assert.equal(info.scope,'');
  for (const query of ['', '?category=venue', '?category=venue&style=chapel', '?category=flowers&from=plans', '?from=order-back', '?scene=deep-sea', '?scene=rose-hall', '?venue=design-deep-sea-10034811']) {
    const response = await fetch(origin + basePath + '/design' + query);
    assert.equal(response.status,200);
    const html = await response.text();
    assert.ok(html.includes('src="'+info.src+'"'),query);
    assert.doesNotMatch(html,/玫瑰礼堂|\/old-design|127\.0\.0\.1:3193/);
  }
  const old=await fetch(origin+basePath+'/old-design');
  assert.equal(old.status,200);
  assert.match(await old.text(),/开始编排/);
});

test('场地编号读取目录中的独立版本，未知场地与其他分类走默认场景', async () => {
  const slug='chateau-de-la-pascalette';
  const info=await (await fetch(origin+basePath+'/api/design/scenes?venue='+slug)).json();
  assert.equal(info.scope,slug);
  const route=origin+basePath+'/design?';
  for (const query of ['venue='+slug,'category=venue&venue='+slug]) {
    const html=await (await fetch(route+query)).text();
    assert.ok(html.includes('src="'+info.src+'"'),query);
    assert.match(html,/拉斯卡莱特城堡 · 3D 婚礼设计/);
  }
  const fallback=await (await fetch(origin+basePath+'/api/design/scenes')).json();
  assert.notEqual(fallback.src,info.src);
  for (const query of ['category=flowers&venue='+slug,'category=venue&venue=another-castle']) {
    assert.ok((await (await fetch(route+query)).text()).includes('src="'+fallback.src+'"'));
  }
  const html=await (await fetch(origin+info.src)).text();
  const config=JSON.parse(html.match(/id="venue-config" type="application\/json">([^<]+)<\/script>/)[1]);
  assert.deepEqual(config,info.config);
  assert.equal(config.model.type,'glb');
  for (const file of new Set([...config.originals,...config.concepts,...Object.values(config.model.levels)])) {
    assert.ok(file.startsWith(basePath+'/api/design/scene-assets/'));
    const res=await fetch(origin+file,{method:'HEAD'});
    assert.equal(res.status,200);
    assert.match(res.headers.get('cache-control'),/immutable/);
    // Next.js 会过滤路由的 Content-Length，直接核实文件内容与清单指纹。
    const response=await fetch(origin+file);
    assert.equal(response.status,200);
    const bytes=Buffer.from(await response.arrayBuffer());
    assert.ok(bytes.length>0);
    assert.equal((await import('node:crypto')).createHash('sha256').update(bytes).digest('hex'),file.split('/').pop().split('.')[0]);
  }
});

test('同源场景保留封面、漫游和详情入口，管理接口和草稿需登录',async()=>{
  const info=await (await fetch(origin+basePath+'/api/design/scenes')).json();
  const res=await fetch(origin+info.src);
  assert.equal(res.status,200);
  const html=await res.text();
  assert.match(html,/<h1>深海秘境<\/h1>/);
  assert.match(html,/开始设计/);
  assert.ok(!html.includes('id="fullscreen"'));
  assert.match(html,/查看场地详情/);
  for(const file of [info.config.covers[0],html.match(/data-worker="([^"]+)"/)[1]]) {
    const url=new URL(file,origin+info.src);
    assert.ok(url.pathname.startsWith(basePath+'/'));
    assert.equal((await fetch(url,{method:'HEAD'})).status,200);
  }
  assert.equal((await fetch(origin+info.src+'?preview=1')).status,404);
  assert.equal((await fetch(origin+basePath+'/design/3d/rose-hall.html')).status,404);
  assert.equal((await fetch(origin+basePath+'/api/admin/scenes')).status,401);
});

import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import EmbeddedPostgres from 'embedded-postgres';
import pg from 'pg';
import { migrate } from '../db/migrate.mjs';
import { importCatalog } from '../db/import-catalog.mjs';
import { normalizeName } from '../utils/inspiration.ts';
import { moduleCover } from '../utils/design-sections.ts';

// 0021 任务 2.3/3.3：隔离库 + 受控 fetch 回放服务级管线（Mastra 工作流 → 事务 → 重放）。
// next/headers 经 ts-resolve 映射到测试替身；模型响应全部脚本化，零真实外调、零生产密钥。
let postgres, folder, database;
const qwenBase = 'https://cn-beijing.maas.qianwenaiapi.com/compatible-mode/v1';

before(async () => {
  const socket = createServer().listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const { port } = socket.address();
  await new Promise((resolve, reject) => socket.close(error => error ? reject(error) : resolve()));
  folder = await mkdtemp(join(tmpdir(), 'vv-mastra-service-'));
  postgres = new EmbeddedPostgres({
    databaseDir: join(folder, 'data'), port, user: 'postgres', password: 'service', persistent: true,
    authMethod: 'scram-sha-256', postgresFlags: ['-c', 'listen_addresses=127.0.0.1', '-c', 'unix_socket_directories='], onLog: () => {},
  });
  await postgres.initialise();
  await postgres.start();
  const url = `postgresql://postgres:service@127.0.0.1:${port}/postgres`;
  process.env.ADMIN_DATABASE_URL = url;
  process.env.DATABASE_URL = url;
  const pool = new pg.Pool({ connectionString: url });
  await migrate(pool);
  await importCatalog(pool, JSON.parse(await readFile(new URL('../db/data/venue-catalog.json', import.meta.url), 'utf8')));
  await pool.end();
  database = (await import('../server/admin-db.ts')).writer();
});

after(async () => {
  try { await database?.end(); } catch (error) { console.error('service cleanup end', error); }
  try { await (await import('../server/database.ts')).database().end(); } catch (error) { console.error('service cleanup public', error); }
  try { await postgres?.stop(); } catch (error) { console.error('service cleanup stop', error); }
  try { await rm(folder, { recursive: true, force: true }); } catch (error) { console.error('service cleanup rm', error); }
});

const chatJson = value => Response.json({ choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content: JSON.stringify(value) } }] });
const sse = sources => new Response('data: ' + JSON.stringify({ type: 'response.completed', response: { output: [{ type: 'web_search_call', action: { sources } }] } }) + '\n\n',
  { headers: { 'content-type': 'text/event-stream' } });

function mockModel(t, script) {
  const passthrough = globalThis.fetch;
  return t.mock.method(globalThis, 'fetch', async (url, init) => {
    const target = String(url);
    // 原始 1.0 目录取数也走 fetch：隔离为空基目录，venue 商品仅来自隔离库导入。
    if (target.startsWith('https://europewedding.cn/api/products/')) {
      const path = new URL(target).pathname;
      const data = path.endsWith('/florajet') ? { fresh_flower_products: [] } : path.endsWith('/wine') ? { products: [] } : [];
      return Response.json({ success: true, data });
    }
    if (target !== qwenBase + '/chat/completions' && target !== qwenBase + '/responses') return passthrough(url, init);
    const body = JSON.parse(init.body);
    if (target === qwenBase + '/chat/completions') {
      const payload = JSON.parse(body.messages[1].content);
      if (body.max_tokens === 300) return chatJson(script.intent(payload));
      if (script.hangCards) {
        script.onCards?.();
        return new Promise((resolve, reject) => {
          init.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })), { once: true });
        });
      }
      return chatJson(script.cards(payload));
    }
    if (target === qwenBase + '/responses') {
      if (/摄影图集/.test(body.input)) return sse(script.images ? script.images(body) : []);
      return sse(script.search ? script.search(body) : []);
    }
    throw Error('unexpected-url:' + target);
  });
}
// 目录取数也被 mock 拦截；外调次数只统计千问模型端点。
const modelCalls = network => network.mock.calls.filter(call => String(call.arguments[0]).startsWith(qwenBase)).length;
async function setup(t, { mode = 'qwen', search = 'true', limit = '-1', streaming = 'false', cookies = new Map() } = {}) {
  const saved = { ...process.env };
  t.after(() => { process.env = saved; });
  await database.query('DELETE FROM inspiration_drafts');
  await database.query('DELETE FROM inspiration_requests');
  process.env.INSPIRATION_MODE = mode;
  process.env.INSPIRATION_CATEGORIES = '';
  process.env.INSPIRATION_STREAMING = streaming;
  process.env.QWEN_BASE_URL = qwenBase;
  process.env.QWEN_MODEL = 'qwen-plus';
  process.env.DASHSCOPE_API_KEY = 'test-key';
  process.env.QWEN_SEARCH_ENABLED = search;
  process.env.QWEN_DAILY_CALL_LIMIT = limit;
  process.env.PUBLIC_CACHE_DISABLED = '1';
  delete process.env.QWEN_IMAGE_MODEL;
  globalThis.__vvTestCookies = cookies;
}

const budgetCalls = async () => {
  const row = (await database.query('SELECT calls FROM inspiration_budget WHERE day=current_date')).rows[0];
  return row ? +row.calls : 0;
};
const draftRow = async (category, name) => (await database.query('SELECT * FROM inspiration_drafts WHERE category=$1 AND normalized_name=$2', [category, normalizeName(name)])).rows[0];
const requestRow = async (sid, id) => (await database.query('SELECT * FROM inspiration_requests WHERE session_id=$1 AND request_id=$2', [sid, id])).rows[0];
const post = (input, id, context, category, signal, stream = false) => recommend(new Request('http://127.0.0.1/api/design/inspiration', { method: 'POST', signal, headers: { accept: stream ? 'text/event-stream' : 'application/json' } }), input, id, context, category, stream);
const { recommend } = await import('../server/inspiration/service.ts');

async function sseEvents(response) {
  assert.match(response.headers.get('content-type'), /text\/event-stream/);
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const events = [];
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) if (line.startsWith('data: ')) events.push(JSON.parse(line.slice(6)));
  }
  return events;
}

const snowScript = {
  intent: () => ({ keywords: ['雪地'], exclude: [], preferences: [] }),
  search: () => [{ title: '雪地婚礼实例', url: 'https://example.org/snow' }],
  cards: () => ({ cards: [{ kind: 'web', suggestedCategory: 'photography', name: '雪地仪式', sourceId: 0, keywords: ['雪地'], description: '雪地仪式区', reason: '雪景', pad: { fit: '适合雪景。', suggestion: '仪式后转入室内晚宴。', check: '确认除雪安排' } }] }),
};

test('qwen 管线经 Mastra 工作流出卡：草稿、预算、请求结果各计一次', async t => {
  await setup(t);
  const network = mockModel(t, snowScript);
  const sid = randomUUID(), id = randomUUID();
  globalThis.__vvTestCookies.set('vv_inspiration', sid);
  const before = await budgetCalls();
  const response = await post('雪地婚礼仪式', id, null, 'venue');
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.mode, 'qwen');
  assert.equal(result.category, 'venue');
  assert.equal(result.requestId, id);
  assert.equal(result.contextId, id);
  assert.equal(result.count, 1);
  assert.deepEqual(result.cards.map(c => c.name), ['雪地仪式']);
  assert.equal(result.cards[0].kind, 'web');
  assert.deepEqual(result.cards[0].sources, [{ title: '雪地婚礼实例', url: 'https://example.org/snow' }]);
  // 缺图不阻断文字：回退本板块封面，不冒充实景。
  assert.equal(result.cards[0].illustrative, true);
  assert.equal(result.cards[0].image, moduleCover('venue'));
  assert.equal(modelCalls(network), 4);
  assert.equal((await budgetCalls()) - before, 4);
  const draft = await draftRow('venue', '雪地仪式');
  assert.equal(draft.mentions, 1);
  assert.equal(draft.status, 'pending');
  assert.equal(draft.suggested_category, 'photography');
  assert.equal(draft.metadata.model, 'qwen-plus');
  assert.equal((await requestRow(sid, id)).result.requestId, id);
});

test('同指纹重放已存结果：零额外外调、零重复写库', async t => {
  await setup(t);
  const network = mockModel(t, snowScript);
  const sid = randomUUID(), id = randomUUID();
  globalThis.__vvTestCookies.set('vv_inspiration', sid);
  const first = await (await post('雪地婚礼仪式', id, null, 'venue')).json();
  const calls = modelCalls(network), budget = await budgetCalls();
  const replay = await post('雪地婚礼仪式', id, null, 'venue');
  assert.equal(replay.status, 200);
  assert.deepEqual(await replay.json(), first);
  assert.equal(modelCalls(network), calls);
  assert.equal(await budgetCalls(), budget);
  assert.equal((await draftRow('venue', '雪地仪式')).mentions, 1);
});

test('指纹冲突与处理中均返回 409，过期与跨板块上下文返回 410', async t => {
  await setup(t);
  mockModel(t, snowScript);
  const sid = randomUUID(), id = randomUUID();
  globalThis.__vvTestCookies.set('vv_inspiration', sid);
  await post('雪地婚礼仪式', id, null, 'venue');
  const conflict = await post('换成湖畔婚礼', id, null, 'venue');
  assert.equal(conflict.status, 409);
  assert.match((await conflict.json()).error, /冲突/);
  const pendingId = randomUUID();
  const fingerprint = createHash('sha256').update(JSON.stringify([' pending input', null])).digest('hex');
  await database.query('INSERT INTO inspiration_requests(session_id,request_id,fingerprint) VALUES($1,$2,$3)', [sid, pendingId, fingerprint]);
  const pending = await post(' pending input', pendingId, null, 'venue');
  assert.equal(pending.status, 409);
  assert.match((await pending.json()).error, /处理中/);
  const expired = await post('雪地婚礼仪式', randomUUID(), randomUUID(), 'venue');
  assert.equal(expired.status, 410);
  const cross = await post('月光纱幔', randomUUID(), id, 'flowers');
  assert.equal(cross.status, 410);
});

test('预算耗尽经工作流仍分类为 429，零外调', async t => {
  await setup(t, { limit: '0' });
  const network = mockModel(t, snowScript);
  const response = await post('雪地婚礼仪式', randomUUID(), null, 'venue');
  assert.equal(response.status, 429);
  assert.match((await response.json()).error, /上限/);
  assert.equal(modelCalls(network), 0);
});

test('并发同请求仅一次外调与写库', async t => {
  await setup(t);
  const network = mockModel(t, snowScript);
  const sid = randomUUID(), id = randomUUID();
  globalThis.__vvTestCookies.set('vv_inspiration', sid);
  const before = await budgetCalls();
  const [a, b] = await Promise.all([post('雪地婚礼仪式', id, null, 'venue'), post('雪地婚礼仪式', id, null, 'venue')]);
  const statuses = [a.status, b.status].sort();
  assert.ok(statuses.includes(200), '至少一次成功');
  assert.ok(statuses.every(s => s === 200 || s === 409), '另一次为重放或处理中');
  assert.equal(modelCalls(network), 4);
  assert.equal((await budgetCalls()) - before, 4);
  assert.equal((await draftRow('venue', '雪地仪式')).mentions, 1);
});

test('并发不同板块各自出卡互不串扰', async t => {
  await setup(t);
  const script = {
    intent: payload => payload.category === 'venue'
      ? { keywords: ['雪地'], exclude: [], preferences: [] }
      : { keywords: ['月光纱'], exclude: [], preferences: [] },
    search: body => /月光纱/.test(body.input)
      ? [{ title: '月光纱幔实例', url: 'https://example.org/moon' }]
      : [{ title: '雪地婚礼实例', url: 'https://example.org/snow' }],
    cards: payload => payload.intent.keywords[0] === '雪地' ? snowScript.cards() : { cards: [{ kind: 'concept', name: '月光纱幔', keywords: ['月光纱'], description: '月光色纱幔仪式区', reason: '柔和夜色', pad: { fit: '适合夜间仪式。', suggestion: '纱幔配合灯光分区。', check: '确认灯光档期' } }] },
  };
  const network = mockModel(t, script);
  const sid = randomUUID();
  globalThis.__vvTestCookies.set('vv_inspiration', sid);
  const venueId = randomUUID(), flowersId = randomUUID();
  const [venue, flowers] = await Promise.all([post('雪地婚礼仪式', venueId, null, 'venue'), post('月光纱幔', flowersId, null, 'flowers')]);
  assert.equal(venue.status, 200);
  assert.equal(flowers.status, 200);
  const venueResult = await venue.json(), flowersResult = await flowers.json();
  assert.deepEqual(venueResult.cards.map(c => c.category), ['venue']);
  assert.deepEqual(flowersResult.cards.map(c => c.category), ['flowers']);
  assert.deepEqual(venueResult.cards.map(c => c.name), ['雪地仪式']);
  assert.deepEqual(flowersResult.cards.map(c => c.name), ['月光纱幔']);
  assert.equal(modelCalls(network), 8);
  assert.equal((await draftRow('venue', '雪地仪式')).mentions, 1);
  assert.equal((await draftRow('flowers', '月光纱幔')).mentions, 1);
});

test('mock 模式零外调且不写商品草稿', async t => {
  await setup(t, { mode: 'mock' });
  const network = mockModel(t, snowScript);
  const response = await post('紫藤花瀑布', randomUUID(), null, 'wine');
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.mode, 'mock');
  assert.equal(result.count, 0);
  assert.equal(modelCalls(network), 0);
  assert.equal(await draftRow('wine', '紫藤花瀑布'), undefined);
});

test('搜索关闭时降级创意示意：两次外调、保留提示与草稿', async t => {
  await setup(t, { search: 'false' });
  const network = mockModel(t, {
    intent: snowScript.intent,
    cards: () => ({ cards: [{ kind: 'concept', name: '雪地仪式', keywords: ['雪地'], description: '雪地仪式区', reason: '雪景', pad: { fit: '适合雪景。', suggestion: '仪式后转入室内晚宴。', check: '确认除雪安排' } }] }),
  });
  const response = await post('雪地婚礼仪式', randomUUID(), null, 'venue');
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.deepEqual(result.cards.map(c => c.kind), ['concept']);
  assert.ok(result.warnings.includes('未取得可核验的网络来源，仅展示目录或创意示意'));
  assert.equal(modelCalls(network), 2);
  assert.equal(result.count, 1);
});

test('客户端断连中止编排：503、不写草稿、结果不落库', async t => {
  await setup(t);
  const network = mockModel(t, { ...snowScript, hangCards: true, onCards: () => controller.abort() });
  const sid = randomUUID(), id = randomUUID();
  globalThis.__vvTestCookies.set('vv_inspiration', sid);
  const controller = new AbortController();
  const pending = post('雪地婚礼仪式', id, null, 'venue', controller.signal);
  const response = await pending;
  assert.equal(response.status, 503);
  assert.equal(modelCalls(network), 3);
  assert.equal(await draftRow('venue', '雪地仪式'), undefined);
  assert.equal((await requestRow(sid, id)).result, null);
});

// 0021 任务 4.1：可选流式阶段（显式协商 + INSPIRATION_STREAMING 门控，默认 JSON）。
test('流式协商：进度按阶段顺序、终态唯一且复用 JSON 契约', async t => {
  await setup(t, { streaming: 'true' });
  const network = mockModel(t, snowScript);
  const sid = randomUUID(), id = randomUUID();
  globalThis.__vvTestCookies.set('vv_inspiration', sid);
  const events = await sseEvents(await post('雪地婚礼仪式', id, null, 'venue', undefined, true));
  const progress = events.filter(e => e.type === 'progress');
  const terminals = events.filter(e => e.type === 'result' || e.type === 'error');
  assert.deepEqual(progress.map(e => e.stage), ['catalog', 'plan', 'photos']);
  assert.ok(progress.every(e => !('cards' in e)), '进度事件不得携带卡片');
  assert.equal(terminals.length, 1);
  assert.equal(terminals[0].type, 'result');
  assert.equal(terminals[0].mode, 'qwen');
  assert.equal(terminals[0].category, 'venue');
  assert.equal(terminals[0].requestId, id);
  assert.equal(terminals[0].count, 1);
  assert.deepEqual(terminals[0].cards.map(c => c.name), ['雪地仪式']);
  assert.equal(modelCalls(network), 4);
  assert.equal((await draftRow('venue', '雪地仪式')).mentions, 1);
});

test('路由门控：未启用或未协商时保持 JSON，启用且协商时走 SSE', async t => {
  await setup(t, { streaming: 'false' });
  mockModel(t, snowScript);
  const { POST } = await import('../app/api/design/inspiration/route.ts');
  const routePost = (accept, requestId) => POST(new Request('http://127.0.0.1:3000/api/design/inspiration', {
    method: 'POST', headers: { 'content-type': 'application/json', host: '127.0.0.1:3000', origin: 'http://127.0.0.1:3000', accept },
    body: JSON.stringify({ category: 'venue', input: '雪地婚礼仪式', requestId }),
  }));
  const off = await routePost('text/event-stream', randomUUID());
  assert.match(off.headers.get('content-type'), /application\/json/);
  assert.equal((await off.json()).count, 1);
  process.env.INSPIRATION_STREAMING = 'true';
  const noAccept = await routePost('application/json', randomUUID());
  assert.match(noAccept.headers.get('content-type'), /application\/json/);
  const negotiated = await routePost('text/event-stream', randomUUID());
  const events = await sseEvents(negotiated);
  assert.equal(events.filter(e => e.type === 'result').length, 1);
});

test('断流后按原 requestId 重放：唯一终态、零额外外调', async t => {
  await setup(t, { streaming: 'true' });
  const network = mockModel(t, snowScript);
  const sid = randomUUID(), id = randomUUID();
  globalThis.__vvTestCookies.set('vv_inspiration', sid);
  const first = await sseEvents(await post('雪地婚礼仪式', id, null, 'venue', undefined, true));
  const calls = modelCalls(network);
  const replay = await sseEvents(await post('雪地婚礼仪式', id, null, 'venue', undefined, true));
  assert.equal(replay.length, 1);
  assert.equal(replay[0].type, 'result');
  assert.deepEqual(replay[0], first.find(e => e.type === 'result'));
  assert.equal(modelCalls(network), calls);
});

test('流式取消：唯一 error 终态、不写草稿、结果不落库', async t => {
  await setup(t, { streaming: 'true' });
  const sid = randomUUID(), id = randomUUID();
  globalThis.__vvTestCookies.set('vv_inspiration', sid);
  const controller = new AbortController();
  const network = mockModel(t, { ...snowScript, hangCards: true, onCards: () => controller.abort() });
  const events = await sseEvents(await post('雪地婚礼仪式', id, null, 'venue', controller.signal, true));
  const terminals = events.filter(e => e.type === 'result' || e.type === 'error');
  assert.equal(terminals.length, 1);
  assert.equal(terminals[0].type, 'error');
  assert.equal(terminals[0].status, 503);
  assert.ok(!events.some(e => e.type === 'result'));
  assert.equal(await draftRow('venue', '雪地仪式'), undefined);
  assert.equal((await requestRow(sid, id)).result, null);
});

test('流式预算耗尽：error 终态 429、零外调', async t => {
  await setup(t, { streaming: 'true', limit: '0' });
  const network = mockModel(t, snowScript);
  const events = await sseEvents(await post('雪地婚礼仪式', randomUUID(), null, 'venue', undefined, true));
  const terminals = events.filter(e => e.type === 'result' || e.type === 'error');
  assert.equal(terminals.length, 1);
  assert.equal(terminals[0].type, 'error');
  assert.equal(terminals[0].status, 429);
  assert.match(terminals[0].error, /上限/);
  assert.equal(modelCalls(network), 0);
});

test('GET 探测暴露流式开关但不泄露配置', async t => {
  await setup(t, { streaming: 'true' });
  const { GET } = await import('../app/api/design/inspiration/route.ts');
  const on = await (await GET()).json();
  assert.equal(on.enabled, true);
  assert.equal(on.streaming, true);
  assert.equal(on.categories.length, 7);
  assert.ok(!('DASHSCOPE_API_KEY' in on) && !JSON.stringify(on).includes('test-key'));
  process.env.INSPIRATION_STREAMING = 'false';
  assert.equal((await (await GET()).json()).streaming, false);
});
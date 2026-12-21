import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { runInspiration } from '../server/inspiration/mastra.ts';
import { plan } from '../server/inspiration/plan.ts';

// 0021 任务 1.3：七板块脱敏回放集。离线受控响应回放当前工作树编排，
// 记录耗时、外调次数与成功率；REPLAY_BASELINE_OUT 指定时导出基准样本（脱敏）。
const fixture = JSON.parse(await readFile(new URL('./fixtures/inspiration-replay.json', import.meta.url), 'utf8'));

function scriptedProvider(script, record) {
  return async (step, data) => {
    record.calls += 1;
    record.steps.push(step);
    const entry = script[step];
    if (entry === undefined) throw Error('unexpected-step:' + step);
    if (entry && typeof entry === 'object' && !Array.isArray(entry) && typeof entry.error === 'string') throw Error(entry.error);
    return entry;
  };
}

function checkExpectation(result, expect, record) {
  if (expect.steps) assert.deepEqual(record.steps, expect.steps);
  assert.ok(record.calls <= expect.maxCalls, `外调 ${record.calls} 超出预算 ${expect.maxCalls}`);
  if (expect.cardNames) assert.deepEqual(result.cards.map(c => c.name), expect.cardNames);
  if (expect.cardKinds) assert.deepEqual(result.cards.map(c => c.kind), expect.cardKinds);
  if (expect.catalogIds) assert.deepEqual(result.cards.map(c => c.catalogId), expect.catalogIds);
  if (expect.hasQuestion !== undefined) assert.equal(Boolean(result.question), expect.hasQuestion);
  if (expect.destination) assert.equal(result.cards[0].landmark?.destination, true);
  if (expect.cityLandmark) assert.equal(result.cards[0].landmark?.city, '城市');
  if (expect.noPad) assert.ok(result.cards.every(c => !c.pad));
  if (expect.exclude) for (const word of expect.exclude) assert.ok(result.intent.exclude.includes(word));
  if (expect.preferences) for (const word of expect.preferences) assert.ok(result.intent.preferences.includes(word));
  if (expect.warnings) for (const text of expect.warnings) assert.ok(result.warnings.includes(text));
  if (expect.trace) for (const event of expect.trace) assert.ok(record.trace.includes(event));
  if (expect.sourceUrls) assert.deepEqual(result.cards[0].sources.map(s => s.url), expect.sourceUrls);
  if (expect.forbidden) {
    const text = JSON.stringify(result.cards);
    for (const word of expect.forbidden) assert.ok(!text.includes(word), '卡片不应包含 ' + word);
  }
  for (const card of result.cards) assert.equal(card.category, record.category, '卡片不得串板块');
}

test('七板块脱敏回放集：分支、预算与基准指标', async t => {
  const samples = [];
  for (const scenario of fixture.scenarios) {
    await t.test(scenario.id + '（' + scenario.category + '）', async () => {
      const record = { calls: 0, steps: [], trace: [], category: scenario.category };
      const call = scriptedProvider(scenario.script, record);
      const started = performance.now();
      let result = null;
      let failure = null;
      try {
        result = await runInspiration(new AbortController().signal,
          async () => scenario.products,
          products => plan(scenario.input, scenario.previous ?? null, products, call, scenario.category,
            event => record.trace.push(event), () => {}),
          async () => {});
      } catch (error) {
        failure = error?.message ?? String(error);
      }
      const durationMs = Math.round(performance.now() - started);
      if (scenario.expect.fails) {
        assert.ok(failure, '应当失败');
        assert.match(failure, new RegExp(scenario.expect.fails));
        assert.ok(record.calls <= scenario.expect.maxCalls);
      } else {
        assert.equal(failure, null, '不应失败：' + failure);
        checkExpectation(result, scenario.expect, record);
      }
      samples.push({
        id: scenario.id, category: scenario.category, input: scenario.input,
        durationMs, calls: record.calls, steps: record.steps, trace: record.trace,
        success: true, result: result ?? { error: failure },
      });
    });
  }
  const durations = samples.map(s => s.durationMs).sort((a, b) => a - b);
  const aggregate = {
    scenarios: samples.length,
    successRate: samples.filter(s => s.success).length / samples.length,
    avgCalls: samples.reduce((sum, s) => sum + s.calls, 0) / samples.length,
    p95Ms: durations[Math.min(durations.length - 1, Math.ceil(durations.length * 0.95) - 1)],
  };
  console.info('replay-baseline', JSON.stringify(aggregate));
  if (process.env.REPLAY_BASELINE_OUT) {
    await writeFile(process.env.REPLAY_BASELINE_OUT, JSON.stringify({
      generatedAt: new Date().toISOString(), node: process.version,
      note: '当前工作树离线回放基准（脱敏）；success 表示回放断言全部通过，含预期失败场景。',
      aggregate, scenarios: samples,
    }, null, 2) + '\n');
  }
});
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCache } from '../server/public-cache.ts';

test('coalesces reads, isolates versions, expires and evicts', async () => {
  let now = 0, calls = 0;
  const read = createCache(2, () => now);
  const get = (key = 'a', version = '1') => read(key, version, 10, async () => ++calls);
  assert.deepEqual(await Promise.all([get(), get()]), [1, 1]);
  assert.equal(await get(), 1);
  assert.equal(await get('a', '2'), 2);
  now = 11;
  assert.equal(await get('a', '2'), 3);
  await get('b');
  await get('c');
  assert.equal(await get('a', '2'), 6);
});

test('retries errors and missing records', async () => {
  const read = createCache();
  await assert.rejects(read('a', '1', 10, async () => { throw Error('failed'); }));
  assert.equal(await read('a', '1', 10, async () => null), null);
  assert.equal(await read('a', '1', 10, async () => 7), 7);
});

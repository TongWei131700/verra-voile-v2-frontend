import assert from 'node:assert/strict';
import test from 'node:test';
import { loadDirectory } from '../app/styles/directory.ts';

const forest = { slug: 'forest', name: '森林', heroImage: { url: '/forest' } };
const castle = { slug: 'castle', name: '城堡', heroImage: { url: '/castle' } };
const listing = (styles = [castle, forest]) => Promise.resolve({ listingStyles: { defaultStyleSlug: 'forest', styles } });
const home = Promise.resolve({ homeStyleCards: [
  { id: '1', targetStyleSlug: 'castle', image: { url: '/first' } },
  { id: '2', targetStyleSlug: 'castle', image: { url: '/second' } },
  { id: '3', targetStyleSlug: 'hidden', image: { url: '/hidden' } },
  { id: '4', targetStyleSlug: null, title: '草原', image: { url: '/meadow' } },
] });

test('目录优先展示默认风格，合并重复关联，排除未发布项', async () => {
  const cards = await loadDirectory(listing([castle, forest, castle]), home);
  assert.deepEqual(cards.map(c => c.slug), ['forest', 'castle', null]);
  assert.equal(cards[1].image, '/first');
  assert.equal(cards[2].name, '草原');
});

test('区分空目录、首页失败、目录失败以及重新请求成功', async () => {
  assert.deepEqual(await loadDirectory(listing([]), home), []);
  assert.deepEqual((await loadDirectory(listing(), Promise.reject(Error()))).map(c => c.image), ['/forest', '/castle']);
  assert.equal(await loadDirectory(Promise.reject(Error()), home), null);
  assert.equal((await loadDirectory(listing(), home)).length, 3);
});

import { afterAll, beforeAll, expect, test } from '@jest/globals';
import { readFile } from 'node:fs/promises';
import { startNextServer } from './support/next-server.cjs';

let server;
beforeAll(async () => { server = await startNextServer(); });
afterAll(async () => { await server?.close(); });

const listingQuery = `
  query ListingVenues($input: ListingVenuesInput!) {
    listingVenues(input: $input) {
      totalCount
      nodes { id slug name originalName country { code name } coverImage { url alt } }
      pageInfo { hasNextPage endCursor }
    }
  }`;
const listingInput = { styleSlug: 'castle', sort: 'FEATURED', first: 8 };

async function graphql(query, variables = {}, headers = {}) {
  const response = await fetch(server.url + '/api/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...headers },
    body: JSON.stringify({ query, variables }),
  });
  expect(response.headers.get('content-type')).toMatch(/^application\/(?:graphql-response\+)?json/);
  return { response, body: await response.json() };
}

async function getListing(input = listingInput) {
  const { response, body } = await graphql(listingQuery, { input });
  expect(response.status).toBe(200);
  expect(body.errors).toBeUndefined();
  return body.data.listingVenues;
}

test('GQL-01 版本化 SDL 定义页面查询和草稿写入', async () => {
  const schema = await readFile(new URL('../graphql/schema.graphql', import.meta.url), 'utf8');
  expect(schema).toMatch(/type Query\s*\{/);
  for (const operation of ['homeStyleCards', 'listingStyles', 'listingVenues', 'designDraft', 'saveDesignDraft']) {
    expect(schema).toMatch(new RegExp(`\\b${operation}\\s*[:(]`));
  }
});

test('GQL-02 首页 GraphQL 返回按展示位排序的真实目录字段', async () => {
  const { response, body } = await graphql(`
    query HomePage {
      homeStyleCards { id title englishTitle position targetStyleSlug image { url alt } }
    }`);
  expect(response.status).toBe(200);
  expect(body.errors).toBeUndefined();
  expect(body.data.homeStyleCards.map(card => [card.position, card.title])).toEqual([
    [1, '草原'], [2, '教堂'], [3, '城堡'],
  ]);
  expect(body.data.homeStyleCards[2].targetStyleSlug).toBe('castle');
});

test('CAT-01 listing 默认使用城堡并返回约定的图片字段', async () => {
  const { response, body } = await graphql(`
    query ListingStyles {
      listingStyles { defaultStyleSlug styles { slug name compactDescription heroImage { url alt } countries { code name } } }
    }`);
  expect(response.status).toBe(200);
  expect(body.errors).toBeUndefined();
  expect(body.data.listingStyles.defaultStyleSlug).toBe('castle');
  expect(body.data.listingStyles.styles.map(style => style.slug)).toEqual(['castle', 'forest', 'coast']);
  const page = await getListing();
  expect(page.nodes).toHaveLength(8);
  expect(page.totalCount).toBeGreaterThanOrEqual(8);
  for (const venue of page.nodes) {
    expect(venue.coverImage.url).toMatch(/^(?:https:\/\/|\/(?!\/))/);
    expect(venue.country.code).toMatch(/^[A-Z]{2}$/);
  }
});

test('CAT-02 搜索没有匹配时返回空集合和零总数', async () => {
  const page = await getListing({ ...listingInput, search: '无匹配-测试-3939' });
  expect(page).toEqual({ nodes: [], totalCount: 0, pageInfo: { hasNextPage: false, endCursor: null } });
});

test('CAT-02 以国家代码筛选并按原名搜索', async () => {
  const page = await getListing({ ...listingInput, countryCode: 'DE', search: '  KRONBERG  ' });
  expect(page.nodes.map(venue => venue.slug)).toContain('schlosshotel-kronberg');
  expect(page.nodes.every(venue => venue.country.code === 'DE')).toBe(true);
});

test('CAT-03 翻页沿用原排序且场地不重复', async () => {
  const input = { ...listingInput, first: 2 };
  const first = await getListing(input);
  expect(first.pageInfo.hasNextPage).toBe(true);
  expect(first.pageInfo.endCursor).toEqual(expect.any(String));
  const second = await getListing({ ...input, after: first.pageInfo.endCursor });
  expect(second.totalCount).toBe(first.totalCount);
  const ids = [...first.nodes, ...second.nodes].map(venue => venue.id);
  expect(ids).toHaveLength(4);
  expect(new Set(ids).size).toBe(4);
});

test('GQL-03 拒绝非法分页参数', async () => {
  const { body } = await graphql(listingQuery, { input: { ...listingInput, first: 51 } });
  expect(body.errors).toEqual(expect.arrayContaining([
    expect.objectContaining({ extensions: expect.objectContaining({ code: 'BAD_USER_INPUT' }) }),
  ]));
});

test('DFT-01 和 DFT-02 草稿写入后只在原匿名会话可读', async () => {
  const [venue] = (await getListing({ ...listingInput, first: 1 })).nodes;
  const draftQuery = `query VenueDesignDraft($venueId: ID!) {
    designDraft(venueId: $venueId) { venueId notes updatedAt }
  }`;
  const fresh = await graphql(draftQuery, { venueId: venue.id });
  expect(fresh.body.errors).toBeUndefined();
  expect(fresh.body.data.designDraft).toBeNull();
  const notes = '选择暖白花艺';
  const saved = await graphql(`
    mutation SaveDesignDraft($input: SaveDesignDraftInput!) {
      saveDesignDraft(input: $input) { venueId notes updatedAt }
    }`, { input: { venueId: venue.id, notes } }, { Origin: server.origin });
  expect(saved.body.errors).toBeUndefined();
  expect(saved.body.data.saveDesignDraft).toMatchObject({ venueId: venue.id, notes });
  const cookie = saved.response.headers.get('set-cookie');
  expect(cookie).toMatch(/HttpOnly/i);
  const owner = await graphql(draftQuery, { venueId: venue.id }, { Cookie: cookie.split(';')[0] });
  expect(owner.body.data.designDraft).toMatchObject({ venueId: venue.id, notes });
  expect(owner.response.headers.get('cache-control')).toMatch(/no-store/i);
  const separate = await graphql(draftQuery, { venueId: venue.id });
  expect(separate.body.data.designDraft).toBeNull();
});

test('DFT-03 跨站请求无法写入设计草稿', async () => {
  const [venue] = (await getListing({ ...listingInput, first: 1 })).nodes;
  const result = await graphql(`
    mutation SaveDesignDraft($input: SaveDesignDraftInput!) {
      saveDesignDraft(input: $input) { venueId }
    }`, { input: { venueId: venue.id, notes: '跨站测试' } }, { Origin: 'https://example.test' });
  expect(result.body.errors[0].extensions.code).toBe('FORBIDDEN');
  expect(result.response.headers.get('set-cookie')).toBeNull();
});

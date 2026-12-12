import { expect, test } from '@jest/globals';
import { startNextServer } from './support/next-server.cjs';

test('OTA 后台保护写入，校验数据并在提交后立即更新公开接口', async () => {
  const server = await startNextServer({
    ...process.env,
    OTA_ADMIN_DATABASE_URL: process.env.DATABASE_URL,
    OTA_ADMIN_PASSWORD: 'isolated-test-admin-password',
  });
  const route = server.url + '/api/admin/ota';
  const headers = { Origin: server.origin, 'Content-Type': 'application/json' };
  const post = (data, cookie) => fetch(route, {
    method: 'POST',
    headers: cookie ? { ...headers, Cookie: cookie } : headers,
    body: JSON.stringify(data),
  });
  const readPublic = async () => {
    const result = await fetch(server.url + '/api/graphql', {
      method: 'POST',
      headers,
      body: JSON.stringify({ query: '{ otaConfiguration { name } otaVenue(slug: "chateau-de-la-pascalette") { tagline } }' }),
    });
    return (await result.json()).data;
  };
  try {
    expect((await fetch(route)).status).toBe(401);
    const loginPage = await fetch(server.url + '/admin/ota');
    expect(await loginPage.text()).toContain('管理员密码');
    const login = await post({ action: 'login', password: 'isolated-test-admin-password' });
    expect(login.status).toBe(200);
    expect(login.headers.get('set-cookie')).toContain('HttpOnly');
    const cookie = login.headers.get('set-cookie').split(';')[0];
    const editorPage = await fetch(server.url + '/admin/ota', { headers: { Cookie: cookie } });
    expect(await editorPage.text()).toContain('退出登录');
    const load = async key => {
      const response = await fetch(route + '?key=' + key, { headers: { Cookie: cookie } });
      expect(response.status).toBe(200);
      return response.json();
    };
    const before = await readPublic();
    const config = await load('configuration');
    const venueKey = 'chateau-de-la-pascalette';
    const venue = await load(venueKey);
    const save = (key, document, data) => post({ action: 'save', key, revision: document.revision, data }, cookie);
    const invalid = structuredClone(config.data);
    invalid[0].options[0].imageUrl = 'javascript:alert(1)';
    expect((await save('configuration', config, invalid)).status).toBe(422);
    expect(await readPublic()).toEqual(before);

    const updated = structuredClone(config.data);
    updated[0].name = '已更新门店资质';
    try {
      expect((await save('configuration', config, updated)).status).toBe(200);
      expect((await save('configuration', config, config.data)).status).toBe(409);
      expect((await save(venueKey, venue, { ...venue.data, tagline: '已更新场地简介' })).status).toBe(200);
      const current = await readPublic();
      expect(current.otaConfiguration[0].name).toBe('已更新门店资质');
      expect(current.otaVenue.tagline).toBe('已更新场地简介');
      expect((await load(venueKey)).history).toHaveLength(1);
    } finally {
      await save('configuration', await load('configuration'), config.data);
      await save(venueKey, await load(venueKey), venue.data);
    }
  } finally {
    await server.close();
  }
});

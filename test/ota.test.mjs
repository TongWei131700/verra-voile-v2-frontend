import { expect, test } from '@jest/globals';
import pg from 'pg';
import { readFile } from 'node:fs/promises';
import { importOtaVenue } from '../db/import-ota.mjs';
import { chromium } from 'playwright-core';
import { startNextServer } from './support/next-server.cjs';

test('OTA 模块独立收起、回流并通过右下角图标恢复', async () => {
  const server = await startNextServer();
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE_PATH || undefined });
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const response = await page.goto(server.url + '/listing');
    expect(response.status()).toBe(200);
    const designLinks = page.getByRole('link', { name: /^设计/ });
    const hrefs = await designLinks.evaluateAll(links => links.map(link => link.href));
    expect(hrefs).toHaveLength(8);
    expect(hrefs.every(href => href === server.url + '/ota')).toBe(true);
    await designLinks.last().click();
    await page.waitForURL(server.url + '/ota');
    const button = name => page.getByRole('button', { name, exact: true });
    const details = page.getByRole('region', { name: '详情' });
    expect(await details.getByRole('heading').allTextContents()).toEqual([
      '关于场地', '场地特色', '接待空间', '住宿', '自然景观', '服务与特色', '地点', '图集',
    ]);
    expect(await details.getByRole('link', { name: /^Château de la Pascalette/ }).count()).toBe(12);
    const documentTop = () => details.evaluate(element => element.getBoundingClientRect().top + scrollY);
    const originalTop = await documentTop();
    const configuration = page.getByRole('region', { name: '设计您自己的场地需求' });
    const configurationTop = await configuration.evaluate(element => element.getBoundingClientRect().top + scrollY);
    expect(Math.abs(configurationTop - (844 * 0.54 + 96))).toBeLessThan(1);
    expect(await page.getByRole('heading', { name: '拉斯卡莱特城堡', level: 1 }).isVisible()).toBe(true);
    const vendorsRegion = page.getByRole('region', { name: '报价商家' });
    expect(originalTop).toBe(await vendorsRegion.evaluate(element => element.getBoundingClientRect().bottom + scrollY));

    await button('收起设计您自己的场地需求').click();
    expect(await page.getByRole('region', { name: '设计您自己的场地需求' }).isVisible()).toBe(false);
    expect(await documentTop()).toBe(originalTop - 396);

    await button('收起报价商家').click();
    expect(await page.getByRole('region', { name: '报价商家' }).isVisible()).toBe(false);
    expect(await documentTop()).toBe(configurationTop - 16);
    const detailsBox = await details.boundingBox();
    expect([detailsBox.x, detailsBox.width]).toEqual([0, 390]);

    const config = await button('恢复设计您自己的场地需求').boundingBox();
    const vendors = await button('恢复报价商家').boundingBox();
    expect([vendors.x, vendors.y + vendors.height, vendors.y - config.y]).toEqual([342, 828, 40]);
    for (const name of ['恢复设计您自己的场地需求', '恢复报价商家']) {
      expect(await button(name).locator('img').evaluate(img => img.complete && img.naturalWidth === 18)).toBe(true);
    }

    await button('恢复设计您自己的场地需求').click();
    expect(await page.getByRole('region', { name: '设计您自己的场地需求' }).isVisible()).toBe(true);
    expect((await button('恢复报价商家').boundingBox()).y).toBe(vendors.y);

    await button('恢复报价商家').click();
    expect(await documentTop()).toBe(originalTop);
    expect(await page.getByRole('group', { name: '恢复已收起的模块' }).isVisible()).toBe(false);
    const galleryPhoto = details.getByRole('link', { name: /^Château de la Pascalette/ }).first();
    for (const [width, columns] of [[320, '1'], [390, '2'], [1024, '3']]) {
      await page.setViewportSize({ width, height: 844 });
      expect(await galleryPhoto.evaluate(link => getComputedStyle(link.parentElement).columnCount)).toBe(columns);
    }
  } finally {
    await browser?.close();
    await server.close();
  }
});


test('OTA 路由按请求读取 PostgreSQL，并对缺失场地返回 404', async () => {
  const server = await startNextServer();
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const slug = 'chateau-de-la-pascalette';
  const marker = 'OTA PostgreSQL 验收简介';
  let existing;
  try {
    expect((await fetch(server.url + '/ota/unknown-venue')).status).toBe(404);
    const result = await pool.query('SELECT d.tagline FROM venue_ota_details d JOIN venues v ON v.id = d.venue_id WHERE v.slug = $1', [slug]);
    existing = result.rows[0].tagline;
    await pool.query('UPDATE venue_ota_details SET tagline = $2 WHERE venue_id = (SELECT id FROM venues WHERE slug = $1)', [slug, marker]);
    for (const route of ['/ota', '/ota/' + slug]) {
      const response = await fetch(server.url + route);
      expect(response.status).toBe(200);
      const html = await response.text();
      expect(html).toContain(marker + '</p>');
      expect(html).toContain('content="' + marker + '"');
    }
    await pool.query('UPDATE venues SET published = false WHERE slug = $1', [slug]);
    try {
      expect((await fetch(server.url + '/ota/' + slug)).status).toBe(404);
    } finally {
      await pool.query('UPDATE venues SET published = true WHERE slug = $1', [slug]);
    }
  } finally {
    if (existing) await pool.query('UPDATE venue_ota_details SET tagline = $2 WHERE venue_id = (SELECT id FROM venues WHERE slug = $1)', [slug, existing]);
    await pool.end();
    await server.close();
  }
});


test('OTA 导入可重复执行，坏图不会覆盖已导入数据', async () => {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const venue = JSON.parse(await readFile(new URL('../db/data/ota-pascalette.json', import.meta.url), 'utf8'));
  const readImported = async () => (await pool.query(`
    SELECT d.tagline, m.role, m.position, m.url, m.alt
    FROM venues v JOIN venue_ota_details d ON d.venue_id = v.id
    JOIN venue_ota_media m ON m.venue_id = v.id
    WHERE v.slug = $1 ORDER BY m.role, m.position
  `, [venue.slug])).rows;
  try {
    const before = await readImported();
    expect(before).toHaveLength(14);
    await importOtaVenue(pool, venue);
    expect(await readImported()).toEqual(before);

    venue.tagline = '不应覆盖现有数据';
    const lastPhoto = venue.media.at(-1);
    const url = lastPhoto.url;
    lastPhoto.url = 'http://invalid.example/photo.jpg';
    await expect(importOtaVenue(pool, venue)).rejects.toThrow('Invalid OTA venue data');
    expect(await readImported()).toEqual(before);

    lastPhoto.url = url;
    lastPhoto.alt = '数据库拒绝的字符' + String.fromCharCode(0);
    await expect(importOtaVenue(pool, venue)).rejects.toThrow();
    expect(await readImported()).toEqual(before);
  } finally {
    await pool.end();
  }
});

test('数据库不可用时，OTA 显示可重试状态', async () => {
  const server = await startNextServer({ ...process.env, DATABASE_URL: '' });
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE_PATH || undefined });
    const page = await browser.newPage();
    await page.goto(server.url + '/ota');
    await page.getByRole('heading', { name: '场地详情暂时无法加载' }).waitFor();
    expect(await page.getByRole('button', { name: '重试' }).isVisible()).toBe(true);
  } finally {
    await browser?.close();
    await server.close();
  }
});

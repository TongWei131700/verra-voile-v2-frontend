import { expect, test } from '@jest/globals';
import pg from 'pg';
import { readFile } from 'node:fs/promises';
import { importOtaVenue } from '../db/import-ota.mjs';
import { chromium } from 'playwright-core';
import { startNextServer } from './support/next-server.cjs';

test('OTA 咨询清单按模块显示选项图卡，配置模块可收起和恢复，无报价时紧接详情', async () => {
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
    const configuration = page.getByRole('region', { name: '设计您自己的场地需求' });
    const more = configuration.getByRole('button', { name: '查看更多', exact: true });
    await more.waitFor({ timeout: 5000 });
    const documentTop = () => details.evaluate(element => element.getBoundingClientRect().top + scrollY);
    const originalTop = await documentTop();
    const configurationHeight = (await configuration.boundingBox()).height;
    expect(await configuration.getByRole('heading', { level: 3 }).allTextContents()).toEqual(['门店资质', '团队配置']);
    expect(await configuration.getByRole('checkbox').count()).toBe(5);
    const preview = configuration.locator('#consultation-module-preview');
    expect(await preview.evaluate(element => getComputedStyle(element).maskImage)).toContain('linear-gradient');
    expect(await preview.evaluate(element => element.scrollHeight > element.clientHeight)).toBe(true);
    expect((await more.boundingBox()).width).toBeLessThan((await configuration.boundingBox()).width / 2);
    await more.click();
    expect(await preview.evaluate(element => getComputedStyle(element).maskImage)).toBe('none');
    const moduleHeadings = await configuration.getByRole('heading', { level: 3 }).allTextContents();
    expect(moduleHeadings).toHaveLength(13);
    expect(moduleHeadings[0].trim()).toBe('门店资质');
    expect(moduleHeadings.at(-1).trim()).toBe('时间节点与售后');
    expect(await configuration.getByText(/^(初了解阶段|深入了解阶段)$/).count()).toBe(0);
    expect(await configuration.locator('button[aria-haspopup="dialog"]').count()).toBe(76);
    const cards = configuration.getByRole('list', { name: '门店资质', exact: true }).getByRole('button');
    expect(await cards.count()).toBe(2);
    expect((await cards.nth(0).boundingBox()).y).toBe((await cards.nth(1).boundingBox()).y);
    expect((await cards.nth(0).boundingBox()).x).toBeLessThan((await cards.nth(1).boundingBox()).x);
    const firstCard = cards.first();
    await firstCard.click();
    const question = page.getByRole('dialog', { name: '本地自营门店' });
    expect(await question.getByText('是否有本地自营门店？开店多久了？').isVisible()).toBe(true);
    await page.keyboard.press('Escape');
    expect(await question.isVisible()).toBe(false);
    expect(await firstCard.evaluate(card => card === document.activeElement)).toBe(true);
    expect(await firstCard.locator('img').evaluate(async img => {
      await img.decode();
      return img.naturalWidth;
    })).toBeGreaterThan(0);
    const team = configuration.getByRole('list', { name: '团队配置', exact: true });
    const teamHeading = configuration.locator('summary', { hasText: '团队配置' });
    const staffing = team.getByRole('checkbox', { name: '服务人员配置' });
    const pricing = team.getByRole('checkbox', { name: '团队配置报价' });
    await staffing.check();
    await pricing.check();
    expect(await staffing.isChecked()).toBe(true);
    expect(await pricing.isChecked()).toBe(true);
    expect(await page.getByRole('dialog').isVisible()).toBe(false);
    await teamHeading.click();
    expect(await team.isVisible()).toBe(false);
    expect(await firstCard.isVisible()).toBe(true);
    await teamHeading.click();
    expect(await staffing.isChecked()).toBe(true);
    expect(await pricing.isChecked()).toBe(true);
    await staffing.uncheck();
    expect(await staffing.isChecked()).toBe(false);
    const less = configuration.getByRole('button', { name: '收起列表', exact: true });
    const lastModule = configuration.getByRole('list', { name: '时间节点与售后', exact: true });
    const lastModuleBox = await lastModule.boundingBox();
    expect((await less.boundingBox()).y).toBeGreaterThan(lastModuleBox.y + lastModuleBox.height);
    await less.click();
    expect(await configuration.getByRole('heading', { name: '婚礼场地', exact: true }).isVisible()).toBe(false);
    await more.click();
    expect(await pricing.isChecked()).toBe(true);
    await less.click();
    const configurationTop = await configuration.evaluate(element => element.getBoundingClientRect().top + scrollY);
    expect(Math.abs(configurationTop - (844 * 0.54 + 96))).toBeLessThan(1);
    expect(await page.getByRole('heading', { name: '拉斯卡莱特城堡', level: 1 }).isVisible()).toBe(true);
    expect(await page.locator('#vendors').count()).toBe(0);
    expect(originalTop).toBe(await configuration.evaluate(element => element.getBoundingClientRect().bottom + scrollY));

    await button('收起设计您自己的场地需求').click();
    expect(await configuration.isVisible()).toBe(false);
    expect(await documentTop()).toBe(originalTop - configurationHeight - 16);
    expect(await documentTop()).toBe(configurationTop - 16);
    const detailsBox = await details.boundingBox();
    expect([detailsBox.x, detailsBox.width]).toEqual([0, 390]);

    const restoreConfiguration = button('恢复设计您自己的场地需求');
    const config = await restoreConfiguration.boundingBox();
    expect([config.x, config.y + config.height]).toEqual([342, 828]);
    expect(await button('恢复报价商家').count()).toBe(0);
    expect(await restoreConfiguration.locator('img').evaluate(async img => {
      await img.decode();
      return img.naturalWidth;
    })).toBe(18);

    await restoreConfiguration.click();
    expect(await configuration.isVisible()).toBe(true);
    expect(await documentTop()).toBe(originalTop);
    expect(await page.getByRole('group', { name: '恢复已收起的模块' }).isVisible()).toBe(false);
    const galleryPhoto = details.getByRole('link', { name: /^Château de la Pascalette/ }).first();
    for (const [width, columns] of [[320, '1'], [390, '1'], [516, '1'], [639, '1'], [640, '2'], [1024, '3'], [2560, '3']]) {
      await page.setViewportSize({ width, height: 844 });
      expect(await galleryPhoto.evaluate(link => getComputedStyle(link.parentElement).columnCount)).toBe(columns);
      const pageWidth = (await page.getByRole('main').boundingBox()).width;
      expect(pageWidth).toBe(width < 768 ? Math.min(width, 480) : width);
      if (width >= 768) {
        expect((await firstCard.boundingBox()).width).toBeLessThanOrEqual(240);
        if (width === 2560) {
          const cardGrid = configuration.getByRole('list', { name: '团队配置' });
          expect(await cardGrid.evaluate(grid => getComputedStyle(grid).gridTemplateColumns.split(' ').length)).toBeGreaterThanOrEqual(5);
        }
      }
    }
  } finally {
    await browser?.close();
    await server.close();
  }
}, 30000);


test('OTA 配置接口加载时显示骨架屏，失败后可重试', async () => {
  const server = await startNextServer();
  let browser;
  let releaseRequest;
  const firstResponse = new Promise(resolve => { releaseRequest = resolve; });
  try {
    browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE_PATH || undefined });
    const page = await browser.newPage();
    page.setDefaultTimeout(5000);
    let configurationRequests = 0;
    await page.route('**/api/graphql', async route => {
      expect(route.request().postDataJSON().query).toContain('query OtaConfiguration');
      configurationRequests++;
      if (configurationRequests === 1) {
        await firstResponse;
        await route.fulfill({ status: 503 });
      } else {
        await route.continue();
      }
    });
    await page.goto(server.url + '/ota');
    const configuration = page.getByRole('region', { name: '设计您自己的场地需求' });
    const skeleton = configuration.getByRole('status', { name: '正在加载场地配置' });
    await skeleton.waitFor();
    expect(await configuration.getByRole('checkbox').count()).toBe(0);
    expect(await page.getByRole('heading', { name: '关于场地' }).isVisible()).toBe(true);

    releaseRequest();
    const failure = configuration.getByRole('alert');
    await failure.waitFor();
    await failure.getByRole('button', { name: '重试' }).click();

    await configuration.getByRole('button', { name: '查看更多', exact: true }).waitFor();
    expect(configurationRequests).toBe(2);
    expect(await skeleton.isVisible()).toBe(false);
    expect(await configuration.getByRole('checkbox').count()).toBe(5);
  } finally {
    releaseRequest();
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

test('OTA 保存后前往设计表汇总，两个编辑入口返回对应配置并恢复勾选', async () => {
  const server = await startNextServer();
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE_PATH || undefined });
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    page.setDefaultTimeout(5000);
    const slug = 'chateau-de-la-pascalette';
    const ota = server.url + '/ota/' + slug;
    const summary = server.url + '/order?venue=' + slug;
    await page.goto(ota);
    await page.getByRole('button', { name: '查看更多', exact: true }).click();
    await page.getByRole('checkbox', { name: '场地独家使用', exact: true }).check();
    await page.getByRole('button', { name: '保存配置', exact: true }).click();
    await page.waitForURL(summary);
    await page.getByRole('heading', { name: '设计表汇总', exact: true }).waitFor();

    const editLinks = [
      ['场地名称', '2.1:16'], ['使用日期', '2.1:25'], ['使用时段', '2.1:18'],
      ['场地费用', '2.7:69'], ['摄影师', '2.4:45'], ['活动纪实', '2.4:41'],
      ['单机位', '2.4:46'], ['服务时长', '2.5:48'], ['摄影费用', '1.2:5'],
    ];
    const editUrl = target => ota + '?' + new URLSearchParams({ edit: target }) + '#configuration';
    for (const [label, target] of editLinks) {
      const link = page.getByRole('link', { name: '修改' + label, exact: true });
      expect(await link.evaluate(element => element.href)).toBe(editUrl(target));
    }
    await page.getByRole('link', { name: '修改场地名称', exact: true }).click();
    await page.waitForURL(editUrl('2.1:16'));
    const venueTarget = page.getByRole('checkbox', { name: '备选场地与环境', exact: true });
    await venueTarget.waitFor();
    expect(await venueTarget.evaluate(node => node === document.activeElement)).toBe(true);
    const venueOption = page.getByRole('checkbox', { name: '场地独家使用', exact: true });
    await venueOption.waitFor();
    expect(await venueOption.isChecked()).toBe(true);

    await page.getByRole('button', { name: '保存配置', exact: true }).click();
    await page.waitForURL(summary);
    await page.getByRole('link', { name: '修改单机位', exact: true }).click();
    await page.waitForURL(editUrl('2.4:46'));
    const photography = page.getByRole('checkbox', { name: '拍摄机位与航拍', exact: true });
    await photography.waitFor();
    expect(await photography.evaluate(node => {
      const { top, bottom } = node.getBoundingClientRect();
      return node === document.activeElement && top >= 0 && bottom <= innerHeight;
    })).toBe(true);
    expect(await venueOption.isChecked()).toBe(true);
  } finally {
    await browser?.close();
    await server.close();
  }
});

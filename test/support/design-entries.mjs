// Standalone archive tests must navigate explicitly. No UI link points at it.
export async function verifyScene(page) {
  await page.waitForURL(url => url.pathname.endsWith('/design'), { waitUntil: 'commit' });
  const scene = page.frameLocator('iframe[title="深海秘境 · 3D 婚礼设计"]');
  await scene.getByRole('button', { name: '开始设计', exact: true }).waitFor({ timeout: 8000 });
  return scene;
}

export async function verifySceneThenVisitArchive(page) {
  await verifyScene(page);
  const url = new URL(page.url());
  url.pathname = url.pathname.replace(/\/design$/, '/old-design');
  await page.goto(url.href, { waitUntil: 'domcontentloaded' });
}

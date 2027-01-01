import { execFile, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, writeFile, mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseEnv, promisify } from 'node:util';
import EmbeddedPostgres from 'embedded-postgres';
import pg from 'pg';
import { migrate } from '../db/migrate.mjs';
import { importCatalog } from '../db/import-catalog.mjs';

import { importChapels } from '../db/import-chapels.mjs';
const persistent = process.argv.includes('--persistent');
const exec = promisify(execFile);
const containerImage = process.argv.find(arg => arg.startsWith('--container-image='))?.slice(18);
const preview = persistent || process.argv.includes('--preview');
const previewPort = process.argv.find(arg => arg.startsWith('--port='))?.slice(7) ?? '3045';
const folder = persistent ? join(homedir(),'Library','Application Support','VerraVoile','local-pg') : await mkdtemp(join(tmpdir(), 'verra-postgres-'));
async function freePort() {
  const socket = createServer().listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const { port } = socket.address();
  await new Promise((resolve, reject) => socket.close(error => error ? reject(error) : resolve()));
  return port;
}

const port = await freePort();
await mkdir(folder,{recursive:true,mode:0o700});
const secret = join(folder,'password');
if (!existsSync(secret)) await writeFile(secret,randomBytes(18).toString('hex'),{mode:0o600,flag:'wx'});
const password = await readFile(secret,'utf8');
const postgres = new EmbeddedPostgres({
  databaseDir: join(folder, 'data'),
  port, user: 'postgres', password, persistent: true, autoRehydrateSymlinks: true,
  authMethod: 'scram-sha-256',
  postgresFlags: ['-c','listen_addresses=127.0.0.1','-c','unix_socket_directories='],
  onLog: () => {},
});
const databaseUrl = `postgresql://postgres:${password}@127.0.0.1:${port}/postgres`;
const home = join(homedir(),'Library','Application Support','VerraVoile');
const bundle = process.env.SCENE_BUNDLE_DIR || join(home,'scene-bundle');
const sceneDir = preview ? process.env.SCENE_STORAGE_DIR || join(home,'scene-objects') : join(folder,'scene-objects');
if (!preview) {
  process.env.SCENE_STORAGE = 'disk';
  delete process.env.SCENE_PUBLIC_URL;
}
process.env.SCENE_STORAGE_DIR = sceneDir;
let started = false;
let child;
let worker;

function run(command, args, env) {
  return new Promise((resolve, reject) => {
    child = spawn(command, args, { stdio: 'inherit', env });
    child.once('error', reject);
    child.once('exit', code => { child = undefined; resolve(code ?? 1); });
  });
}
function stopChild() { child?.kill(); worker?.kill(); }
process.on('SIGINT', stopChild);
process.on('SIGTERM', stopChild);

try {
  if (!existsSync(join(folder,'data','PG_VERSION'))) await postgres.initialise();
  await postgres.start();
  started = true;
  const catalog = JSON.parse(await readFile(new URL('../db/data/venue-catalog.json', import.meta.url), 'utf8'));
  if (!preview) {
    const original = catalog.styles[0].venues[0];
    for (const index of [1, 2]) {
      catalog.styles[0].venues.push({ ...original, slug: 'test-extra-' + index, name: '测试场地 ' + index });
    }
  }
  const pool = new pg.Pool({ connectionString: databaseUrl });
  try {
    await migrate(pool);
    const seed = !persistent || !(await pool.query('SELECT 1 FROM venue_styles LIMIT 1')).rowCount;
    if (seed) await importCatalog(pool, catalog);
    await importChapels(pool);
    if (!preview) {
      const { sceneFixture } = await import('../test/support/scene-fixture.mjs');
      await sceneFixture();
    } else if (process.env.SCENE_STORAGE !== 'oss' && !existsSync(join(sceneDir,'manifest.json')) && existsSync(join(bundle,'manifest.json'))) {
      const { importBundle } = await import('./import-scenes.mjs');
      console.log('导入外部三维场景', await importBundle(bundle));
    }
    if (persistent) console.log((await pool.query('SELECT count(*) AS profiles FROM venue_design_profiles')).rows);
  } finally {
    await pool.end();
  }
  const env = { ...process.env, DATABASE_URL: databaseUrl, APP_ORIGIN: '', VERRA_TEST_DATABASE: preview ? '' : 'isolated' };
  // next start 不加载开发环境文件。只给本地预览传入灵感配置，写入当前隔离库。
  if (preview && existsSync('.env.development.local')) {
    const local = parseEnv(await readFile('.env.development.local', 'utf8'));
    for (const [key, value] of Object.entries(local)) {
      if (/^(DASHSCOPE_API_KEY$|WEDDING_SCENE_PREVIEW$|QWEN_|INSPIRATION_)/.test(key)) env[key] ??= value;
    }
  }
  if (preview && (env.ADMIN_PASSWORD || env.INSPIRATION_MODE)) env.ADMIN_DATABASE_URL = databaseUrl;
  const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  if (!env.CHROME_EXECUTABLE_PATH && existsSync(chrome)) env.CHROME_EXECUTABLE_PATH = chrome;
  if (persistent && process.argv.includes('--check')) {
    console.log('Database checked');
  } else if (containerImage) {
    const port = await freePort();
    const origin = 'http://127.0.0.1:' + port;
    // 容器内 node 用户只能读取隔离测试生成的非敏感样例。
    const { chmod, readdir } = await import('node:fs/promises');
    await chmod(sceneDir,0o755);
    for (const file of await readdir(sceneDir)) await chmod(join(sceneDir,file),0o644);
    const { stdout } = await exec('docker', [
      'run', '--rm', '-d', '--network', 'host', '--env', 'DATABASE_URL',
      '--volume', sceneDir + ':/scenes:ro', '--env', 'SCENE_STORAGE_DIR=/scenes',
      '--env', 'HOSTNAME=127.0.0.1', '--env', 'PORT=' + port, containerImage,
    ], { env });
    const container = stdout.trim();
    try {
      process.exitCode = await run('npm', ['run', 'test:smoke'], { ...env, VERRA_SMOKE_ORIGIN: origin });
    } finally {
      await exec('docker', ['stop', container]);
    }
  } else if (persistent) {
    // 开发服务即使无人打开制卡页，也定期清除过期原件。
    const cleanupPool = new pg.Pool({ connectionString: databaseUrl, max: 1 });
    const purge = () => cleanupPool.query("UPDATE card_batches SET material=NULL WHERE material IS NOT NULL AND created_at<now()-interval '7 days'");
    const cleanup = setInterval(() => purge().catch(() => console.warn('制卡原件清理失败，将在下一周期重试')), 3600000);
    try {
      await purge();
      // 场地发现独立 worker 随开发服务启动；计划默认关闭，启用后自动执行，浏览器关闭不影响。
      if (env.ADMIN_DATABASE_URL) {
        worker = spawn(process.execPath, ['--experimental-transform-types', 'scripts/discovery-worker.mjs'],
          { stdio: 'inherit', env: { ...env, NODE_ENV: 'development' } });
        worker.once('exit', () => { worker = undefined; });
      }
      process.exitCode = await run('npm', ['run','dev:web','--','--hostname','127.0.0.1','--port',previewPort], env);
    } finally {
      clearInterval(cleanup);
      worker?.kill();
      await cleanupPool.end();
    }
  } else if (preview) {
    process.exitCode = await run(process.execPath, [
      'node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', previewPort,
    ], env);
  } else {
    const smoke = await run('npm', ['run', 'test:smoke'], env);
    const tdd = await run('npm', ['run', 'test:tdd'], env);
    process.exitCode = smoke || tdd;
  }
} finally {
  if (started) await postgres.stop();
  if (!persistent) await rm(folder, { recursive: true, force: true });
}

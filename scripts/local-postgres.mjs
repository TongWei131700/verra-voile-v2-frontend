import { execFile, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import EmbeddedPostgres from 'embedded-postgres';
import pg from 'pg';
import { migrate } from '../db/migrate.mjs';
import { importCatalog } from '../db/import-catalog.mjs';
import { importOtaVenue } from '../db/import-ota.mjs';

const exec = promisify(execFile);
const containerImage = process.argv.find(arg => arg.startsWith('--container-image='))?.slice(18);
const preview = process.argv.includes('--preview');
const previewPort = process.argv.find(arg => arg.startsWith('--port='))?.slice(7) ?? '3045';
const folder = await mkdtemp(join(tmpdir(), 'verra-postgres-'));
async function freePort() {
  const socket = createServer().listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const { port } = socket.address();
  await new Promise((resolve, reject) => socket.close(error => error ? reject(error) : resolve()));
  return port;
}

const port = await freePort();
const password = randomBytes(18).toString('hex');
const postgres = new EmbeddedPostgres({
  databaseDir: join(folder, 'data'),
  port, user: 'postgres', password, persistent: true, autoRehydrateSymlinks: true,
  onLog: () => {},
});
const databaseUrl = `postgresql://postgres:${password}@127.0.0.1:${port}/postgres`;
let started = false;
let child;

function run(command, args, env) {
  return new Promise((resolve, reject) => {
    child = spawn(command, args, { stdio: 'inherit', env });
    child.once('error', reject);
    child.once('exit', code => { child = undefined; resolve(code ?? 1); });
  });
}
function stopChild() { child?.kill(); }
process.on('SIGINT', stopChild);
process.on('SIGTERM', stopChild);

try {
  await postgres.initialise();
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
    await importCatalog(pool, catalog);
    const ota = JSON.parse(await readFile(new URL('../db/data/ota-pascalette.json', import.meta.url), 'utf8'));
    await importOtaVenue(pool, ota);
  } finally {
    await pool.end();
  }
  const env = { ...process.env, DATABASE_URL: databaseUrl, APP_ORIGIN: '', VERRA_TEST_DATABASE: preview ? '' : 'isolated' };
  if (preview && env.OTA_ADMIN_PASSWORD) env.OTA_ADMIN_DATABASE_URL = databaseUrl;
  const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  if (!env.CHROME_EXECUTABLE_PATH && existsSync(chrome)) env.CHROME_EXECUTABLE_PATH = chrome;
  if (containerImage) {
    const port = await freePort();
    const origin = 'http://127.0.0.1:' + port;
    const { stdout } = await exec('docker', [
      'run', '--rm', '-d', '--network', 'host', '--env', 'DATABASE_URL',
      '--env', 'HOSTNAME=127.0.0.1', '--env', 'PORT=' + port, containerImage,
    ], { env });
    const container = stdout.trim();
    try {
      process.exitCode = await run('npm', ['run', 'test:smoke'], { ...env, VERRA_SMOKE_ORIGIN: origin });
    } finally {
      await exec('docker', ['stop', container]);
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
  await rm(folder, { recursive: true, force: true });
}

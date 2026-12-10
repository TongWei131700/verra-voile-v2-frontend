const { spawn } = require('node:child_process');
const { createServer } = require('node:net');
const { once } = require('node:events');
const { setTimeout: delay } = require('node:timers/promises');

async function startNextServer(env = process.env) {
  const socket = createServer().listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const { port } = socket.address();
  await new Promise((resolve, reject) => {
    socket.close(error => error ? reject(error) : resolve());
  });

  const origin = `http://127.0.0.1:${port}`;
  const basePath = env.NEXT_PUBLIC_BASE_PATH ?? '';
  const child = spawn(process.execPath, [
    require.resolve('next/dist/bin/next'), 'start', '--hostname', '127.0.0.1', '--port', String(port),
  ], { env });
  let output = '';
  for (const stream of [child.stdout, child.stderr]) {
    stream.on('data', chunk => { output += chunk; });
  }

  async function close() {
    if (child.exitCode !== null || child.signalCode !== null) return;
    const exited = once(child, 'close');
    child.kill();
    await exited;
  }

  for (let attempt = 0; attempt < 60 && child.exitCode === null; attempt++) {
    const response = await fetch(origin + basePath + '/', {
      signal: AbortSignal.timeout(1000),
    }).catch(() => null);
    if (response) {
      await response.body?.cancel();
      return { origin, url: origin + basePath, close };
    }
    await delay(100);
  }

  await close();
  throw new Error(`Next.js did not start.\n${output}`);
}

module.exports = { startNextServer };

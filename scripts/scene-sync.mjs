import { keys, decodeManifest } from '../server/scenes/schema.ts';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { readLocal, directory, storageMode, publishAsset, publishManifest } from '../server/scenes/storage.ts';

if (storageMode()!=='oss') throw new Error('请配置 OSS 写入环境和本地工作目录');
const manifest = decodeManifest(JSON.parse(await readFile(join(directory(),'manifest.json'),'utf8')));
const seen = new Set();
for (const entry of manifest) {
  for (const key of keys(entry.config)) {
    if (seen.has(key)) continue;
    await publishAsset(key,await readLocal(key));
    seen.add(key);
  }
}
if (!seen.size) throw new Error('不能发布空清单');
if (process.argv.includes('--publish')) await publishManifest(manifest);
console.log('已核对',seen.size,'个资源',process.argv.includes('--publish')?'并发布清单':'未切换清单');

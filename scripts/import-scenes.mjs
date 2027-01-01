import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { decodeManifest, keys } from '../server/scenes/schema.ts';
import { saveAsset } from '../server/scenes/storage.ts';
import { publishManifest, storageMode, readManifest } from '../server/scenes/storage.ts';

// 仅接受运维提供的本地 JSON 与按内容命名的文件，绝不导入脚本和网页。
export async function importBundle(folder) {
  const records = JSON.parse(await readFile(join(folder,'manifest.json'),'utf8'));
  return importScenes(records, key => readFile(join(folder,key)));
}

export async function importScenes(records, read) {
  if (storageMode() !== 'disk') throw new Error('请先导入本地工作目录，再同步至 OSS');
  const parsed = decodeManifest(records);
  if (!parsed.length) throw new Error('导入包为空');
  const stored = new Set();
  for (const {config} of parsed) {
    for (const key of keys(config)) {
      if (stored.has(key)) continue;
      await saveAsset(await read(key),key.endsWith('.glb'),key);
      stored.add(key);
    }
  }
  const existing = decodeManifest(await readManifest());
  const fresh = parsed.filter(scene=>!existing.some(entry=>entry.scope===scene.scope));
  if (fresh.length) await publishManifest(decodeManifest([...existing,...fresh]));
  return {created:fresh.length,assets:stored.size};
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  if (!process.argv[2]) throw new Error('请指定场景导入包目录');
  console.log(await importBundle(process.argv[2]));
}

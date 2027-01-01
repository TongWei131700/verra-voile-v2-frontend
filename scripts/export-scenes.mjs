import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { decodeManifest, keys } from '../server/scenes/schema.ts';
import { readLocal, readManifest, storageMode, publishAsset } from '../server/scenes/storage.ts';

// 导出到全新目录，避免残留草稿、未引用的旧文件和工作目录下的隐藏文件。
export async function exportBundle(folder) {
  if (storageMode() !== 'disk') throw new Error('请从本地发布目录导出');
  const records = decodeManifest(await readManifest());
  if (!records.length) throw new Error('已发布清单为空');
  await mkdir(folder,{mode:0o700});
  const assets = new Set(records.flatMap(({config})=>keys(config)));
  const save = (key,bytes)=>writeFile(join(folder,key),bytes,{flag:'wx',mode:0o600});
  for (const key of assets) {
    const bytes = await readLocal(key);
    await publishAsset(key,bytes);
    await save(key,bytes);
  }
  await save('manifest.json',JSON.stringify(records));
  return {scenes:records.length,assets:assets.size};
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  if (!process.argv[2]) throw new Error('请指定新的导出目录');
  console.log(await exportBundle(process.argv[2]));
}

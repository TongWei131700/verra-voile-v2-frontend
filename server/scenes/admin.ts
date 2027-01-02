import { z } from 'zod';
import { randomBytes } from 'node:crypto';
import { mkdir, rmdir } from 'node:fs/promises';
import { join } from 'node:path';
import { AdminDataError } from '../admin-db';
import { camera, scope, sceneConfig, keys, type SceneConfig } from './schema';
import { readLocal, storageMode, saveAsset, previewURL, publishAsset, atomicSave, publishManifest, readManifest, directory } from './storage';
import { framePath, archive, liveScenes, decodeManifest } from './registry';

const command = z.object({
  action:z.enum(['save','publish','withdraw']), scope, revision:z.number().int().nonnegative(),
  id:z.string().regex(/^[a-f0-9]{64}$/).optional(),
});
const details = z.object({
  name:z.string().trim().min(1).max(140), description:z.string().trim().max(4000), label:z.string().trim().max(140),
  camera, background:z.string().regex(/^#[a-fA-F0-9]{6}$/).optional(),
  flowerMaterial:z.string().trim().max(140).optional(),
});
// 只有管理端需要持久化的工作目录。草稿与历史文件不进入公开分发清单。
export async function sceneHistory(target:string) {
  scope.parse(target);
  const [state, published] = await Promise.all([archive(),liveScenes()]);
  const live = published.find(v=>v.scope===target);
  const versions = state.versions.filter(v=>v.scope===target);
  if (live && !versions.some(v=>v.id===live.id)) versions.push(live);
  return {scope:target, revision:state.revision, liveId:live?.id ?? null,
    storage:storageMode(), distributed:Boolean(process.env.SCENE_PUBLIC_URL),
    versions:versions.map(({id,version,config,created})=>({
      id, version, created, config, cover:previewURL(config.covers[2]), preview:framePath(id)+'?preview=1',
    }))};
}
export type History = Awaited<ReturnType<typeof sceneHistory>>;

async function asset(form:FormData, field:string, model=false) {
  const input = form.get(field);
  if (input == null || (input instanceof File && !input.name && !input.size)) return;
  if (!(input instanceof File) || !input.size) throw new AdminDataError('文件内容为空');
  return saveAsset(Buffer.from(await input.arrayBuffer()),model);
}

async function makeConfig(form:FormData, target:string, base?:SceneConfig) {
  const fields = details.parse(JSON.parse(String(form.get('details'))));
  const standard = await asset(form,'standard',true);
  const light = await asset(form,'light',true);
  const cover = await asset(form,'cover');
  const phone = await asset(form,'phone');
  const portrait = await asset(form,'portrait');
  if (!base && (!standard || !cover)) throw new AdminDataError('新建场景需要主模型与封面');
  if (light && !standard && base?.model.type !== 'glb') throw new AdminDataError('请先选择主模型');
  const old = base?.model.type === 'glb' ? base.model.levels : undefined;
  const model = standard || old ? {
    type:'glb', background:fields.background, flowerMaterial:fields.flowerMaterial,
    stream: !standard && !light && base?.model.type==='glb' ? base.model.stream : undefined,
    levels:{standard:standard ?? old?.standard,light:light ?? standard ?? old?.light},
  } : base?.model;
  // 更换主模型后不能继续向手机分发旧版轻量模型。
  const covers = [phone ?? cover ?? base?.covers[0],portrait ?? cover ?? base?.covers[1],cover ?? base?.covers[2]];
  const next = sceneConfig.parse({
    ...base, id:base?.id ?? ('scene-' + (target || 'default')), name:fields.name,
    label:fields.label,description:fields.description,camera:fields.camera,model,covers,
    originals:base?.originals ?? [],concepts:cover ? [...new Set(covers)] : base?.concepts,
    fallbackLabel:base?.fallbackLabel ?? '三维场景示意',
    ...(standard && !old ? {mounts:undefined,demoCatalog:undefined,props:undefined} : {}),
  });
  return next;
}

export async function changeScene(form:FormData) {
  const op = command.parse(JSON.parse(String(form.get('command'))));
  const {scope:target,action,id,revision} = op;
  const existing = await sceneHistory(target);
  const conflict = () => new AdminDataError('场景已被修改，请刷新后重试',409);
  if (existing.revision !== revision) throw conflict();
  const base = existing.versions.find(v=>v.id===id);
  if ((id || action==='publish') && !base) throw new AdminDataError('该场地没有这个版本',404);
  if (action==='withdraw' && (!target || !existing.liveId)) throw new AdminDataError('不能撤下默认场景或未发布的场景');
  if (action==='save' && !existing.versions.length && target) {
    const {readCatalog} = await import('../catalog-admin');
    if (!(await readCatalog('venue')).products.some(item=>item.id===target))
      throw new AdminDataError('请从场地目录选择有效场地');
  }
  const config = action==='save' ? await makeConfig(form,target,base?.config) : undefined;
  if (action==='publish' && base) {
    const selected = keys(sceneConfig.parse(base.config));
    for (const key of selected) {
      const bytes = await readLocal(key);
      await publishAsset(key,bytes);
    }
  }
  // 所有发布者共享一个持久工作目录。仅持锁时重新读取清单并切换版本。
  await mkdir(directory(),{recursive:true,mode:0o700});
  const lock = join(directory(),'.publish-lock');
  try { await mkdir(lock); }
  catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'EEXIST') throw conflict();
    throw e;
  }
  try {
    const state = await archive();
    if (state.revision !== revision) throw conflict();
    const published = decodeManifest(await readManifest());
    if ((published.find(v=>v.scope===target)?.id ?? null) !== existing.liveId) throw conflict();
    for (const v of published) if (!state.versions.some(it=>it.id===v.id)) state.versions.push(v);
    if (config) state.versions.unshift({scope:target,config,created:new Date().toISOString(),
      id:randomBytes(32).toString('hex'),version:(existing.versions[0]?.version ?? 0)+1});
    state.revision++;
    await atomicSave('.history.json',Buffer.from(JSON.stringify(state)));
    if (!config) {
      const next = published.filter(v=>v.scope!==target);
      if (base && action==='publish') next.push(state.versions.find(v=>v.id===base.id)!);
      await publishManifest(next);
    }
  } finally { await rmdir(lock); }
  return sceneHistory(target);
}

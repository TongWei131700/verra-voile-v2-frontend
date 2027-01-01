import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { parseScene, sceneId, scenes, sceneVersion, type AisleView } from '../../utils/venue-scene';

const schema = z.object({
  venue:z.literal(sceneId), version:z.literal(sceneVersion), preset:z.number().int().min(0).max(3),
  input:z.string().trim().min(1).max(160), previous:z.uuid().optional(),
}).strict();
type Edition = { id:string; preset:number; edits:string[]; images:string[] };
type Session = { owner:string; expiry:number; tasks:Map<string,Promise<Edition>>; editions:Map<string,Edition> };

export class SceneError extends Error {
  constructor(message:string, readonly status = 400) { super(message); }
}

// 本地单进程试验。缓存不落盘，不跨浏览器共享，也不存储供应商临时链接。
export function createSceneEditor(render:(file:AisleView, prompt:string)=>Promise<string>) {
  const sessions = new Map<string,Session>();
  let date = '', used = 0;
  function start(owner:string) {
    for (const [key,value] of sessions) {
      if (value.expiry <= Date.now()) sessions.delete(key);
      else if (value.owner === owner) return key;
    }
    const key = randomUUID();
    if (sessions.size >= 16) sessions.delete(sessions.keys().next().value!);
    sessions.set(key,{owner, expiry:Date.now()+30*60_000, tasks:new Map(), editions:new Map()});
    return key;
  }
  async function edit(owner:string, key:string, body:unknown, limit:number) {
    const session = sessions.get(key);
    if (!session || session.owner !== owner || session.expiry <= Date.now()) throw new SceneError('预览会话已失效，请恢复标准图后重新提交',403);
    const request = schema.safeParse(body);
    if (!request.success) throw new SceneError('无效的场地或图片版本');
    const { preset,input,previous } = request.data;
    const source = previous ? session.editions.get(previous) : undefined;
    if (previous && source?.preset !== preset) throw new SceneError('无法读取上一版，请先恢复标准图',409);
    const change = parseScene(input,preset);
    const relight = source && change.kind === 'preset' && !change.flowers && change.preset !== preset;
    if (change.kind !== 'live' && !relight) throw new SceneError('仅支持通道花艺调整');
    if (!('preset' in change)) throw new SceneError('请补充花艺要求');
    const edits = source?.edits.slice() ?? [];
    if (!relight) {
      if (source && edits.at(-1) === input) return source;
      edits.push(input);
    }
    const next = change.preset;
    const fingerprint = JSON.stringify([next,edits]);
    const cached = session.tasks.get(fingerprint);
    if (cached) return cached;
    const today = new Date(Date.now()+8*3600_000).toISOString().slice(0,10);
    if (date !== today) { used = 0; date = today; }
    const cost = relight ? 1 : 2;
    if (!(used + cost <= limit)) throw new SceneError('本次需要的出图额度不足',429);
    used += cost;
    const [wide,close] = scenes[next];
    const prompt = edits.join('。然后') + (relight ? '。天幕保持底图当前颜色，以底图为准。' : '');
    const result = Promise.all([
      render(wide,prompt), relight ? source.images[1] : render(close,prompt),
    ]).then(images=>{
      const edition = {id:randomUUID(), preset:next, edits, images};
      if (session.editions.size >= 12) {
        const first = session.editions.values().next().value!;
        session.editions.delete(first.id);
        session.tasks.delete(JSON.stringify([first.preset,first.edits]));
      }
      session.editions.set(edition.id,edition);
      return edition;
    }).catch(error=>{
      session.tasks.delete(fingerprint);
      throw error;
    });
    session.tasks.set(fingerprint,result);
    return result;
  }
  return {start,edit};
}

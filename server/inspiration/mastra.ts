import { createTool } from "@mastra/core/tools";
import { ModelRouterLanguageModel } from '@mastra/core/llm';
import { Agent } from '@mastra/core/agent';
import { createStep, createWorkflow } from '@mastra/core/workflows';
import { z } from 'zod';
import type { plan, Provider } from './plan';

export const qwenBase = 'https://cn-beijing.maas.qianwenaiapi.com/compatible-mode/v1';
const words = z.array(z.string().max(40)).max(8);
const schemas = {
  intent: z.looseObject({ keywords: words, exclude: words, preferences: words }),
  cards: z.object({ cards: z.array(z.unknown()).max(8) }),
  intro: z.object({ description: z.string().max(400) }),
  review: z.object({ accepted: z.array(z.number().int().nonnegative()) }),
  destination: z.object({ suggestedCategory: z.unknown().optional(), description: z.string(), fit: z.string(), suggestion: z.string() }),
};

// 路由器外层仍可能重试 503。每个实例只负责一次已扣预算的请求。
export class SingleCallModel extends ModelRouterLanguageModel {
  private called = false;
  override async doGenerate(options: Parameters<ModelRouterLanguageModel['doGenerate']>[0]) {
    if (this.called) throw Error('retry-disabled');
    this.called = true;
    return super.doGenerate(options);
  }
}

// 每个阶段只允许一次模型请求。细粒度候选校验由 plan.select 逐张执行。
export async function generateJson(
  stage: keyof typeof schemas, instructions: string, prompt: string,
  model: string, apiKey: string, signal: AbortSignal,
) {
  signal.throwIfAborted();
  const agent = new Agent({
    id: 'inspiration-' + stage, name: '婚礼灵感', instructions,
    model: new SingleCallModel({ id: `alibaba/${model}`, url: qwenBase, apiKey, api: 'chat' }),
    maxRetries: 0,
  });
  const result = await agent.generate(prompt, {
    maxSteps: 1, abortSignal: signal,
    modelSettings: { maxRetries: 0, maxOutputTokens: stage === 'intent' ? 300 : 1800 },
    providerOptions: { alibaba: { enable_thinking: false, response_format: { type: 'json_object' } } },
  });
  signal.throwIfAborted();
  if (result.error) throw Error('model');
  const parsed = schemas[stage].safeParse(JSON.parse(result.text));
  if (!parsed.success) throw Error('schema');
  if (stage === 'destination') {
    const {description,fit,suggestion,suggestedCategory} = schemas.destination.parse(parsed.data);
    const {subject} = JSON.parse(prompt);
    return {cards:[{kind:'concept',suggestedCategory,name:subject,keywords:[subject],reason:'婚礼目的地',description,pad:{fit,suggestion}}]};
  }
  return parsed.data;
}

type Products = Parameters<typeof plan>[2];
type Result = Awaited<ReturnType<typeof plan>>;
const catalog = z.array(z.object({
  image:z.string(), id:z.string(), name:z.string(), description:z.string(), local:z.string(), styles:z.array(z.string()),
}));
const output = z.custom<Result>(value => !!value && typeof value === 'object' &&
  'cards' in value && Array.isArray(value.cards) && 'intent' in value);

// 闭包只属于本次请求。工作流没有写库工具，事务在成功返回后由 service 提交。
export async function runInspiration(
  signal: AbortSignal, load: () => Promise<Products>,
  compose: (products: Products) => Promise<Result>, enrich: (value: Result) => Promise<void>,
): Promise<Result> {
  signal.throwIfAborted();
  const start = z.object({});
  const workflow = createWorkflow({id:'wedding-inspiration', inputSchema:start, outputSchema:output})
    .then(createStep({id:'catalog', inputSchema:start, outputSchema:catalog, retries:0,
      execute:async()=>{ signal.throwIfAborted(); return load(); }}))
    .then(createStep({id:'plan', inputSchema:catalog, outputSchema:output, retries:0,
      execute:async({inputData})=>{ signal.throwIfAborted(); return compose(inputData); }}))
    .then(createStep({id:'photos', inputSchema:output, outputSchema:output, retries:0,
      execute:async({inputData})=>{ signal.throwIfAborted(); await enrich(inputData); return inputData; }}))
    .commit();
  const run = await workflow.createRun();
  const response = await run.start({inputData:{}});
  signal.throwIfAborted();
  // Mastra 将步骤错误序列化为 {message,name}；还原为 Error 保留 limit/schema/AbortError 分类。
  if (response.status === 'failed') {
    const raw = response.error as Error | {message?:string;name?:string};
    throw raw instanceof Error ? raw : Object.assign(new Error(raw?.message ?? 'workflow'), {name: raw?.name ?? 'Error'});
  }
  if (response.status !== 'success') throw Error('workflow');
  return response.result;
}

// 工作流根据目录缺口选择工具，模型无法指定请求地址、板块或数据库操作。
export function withLookupTools(call: Provider): Provider {
  const term = z.string().min(1).max(200).refine(value => !/https?:|www\./i.test(value));
  const keywords = z.array(term).min(1).max(8);
  const query = z.union([keywords,z.strictObject({subject:term,region:term.optional()})]);
  const photo = z.strictObject({keywords,place:term.optional()});
  const search = createTool({
    id:'search-inspiration', description:'查找当前板块的候选来源', inputSchema:query,
    execute:async input=>call('search',input),
  });
  const images = createTool({
    id:'search-photo', description:'查找指定主体的图片来源', inputSchema:photo,
    execute:async input=>call('images',input),
  });
  const requests = new Map<string,Promise<unknown>>();
  return async (step,data)=>{
    if(step!=='search' && step!=='images') return call(step,data);
    const invoke = step==='search'
      ? ()=>search.execute!(query.parse(data))
      : ()=>images.execute!(photo.parse(data));
    const key = step+JSON.stringify(data);
    if(!requests.has(key)) requests.set(key,invoke());
    const value = await requests.get(key);
    if(!Array.isArray(value)) throw Error('schema');
    return value;
  };
}

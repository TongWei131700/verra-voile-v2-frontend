import { createHash } from 'node:crypto';
import type { Provider } from './plan';
import type { Category } from '../design/categories';

// 照片缓存键按板块隔离，同名对象在不同板块互不串用。
export function photoKey(category:Category,name:string){
  return createHash('sha256').update(category+':'+name).digest('hex');
}

// 组卡后复核原话、卡片与 Pad，只放行模型明确通过的条目；任何异常或越界序号一律整体拒绝。
export async function reviewCards(category:Category,input:string,intent:unknown,rows:any[],call:Provider){
  if(!rows.length) return [];
  let answer:any;
  try {
    answer=await call('review',{input,category,intent,cards:rows});
  } catch(error) {
    if(error instanceof Error && error.name==='AbortError') throw error;
    return [];
  }
  const accepted=answer?.accepted;
  if(!Array.isArray(accepted) || accepted.some(index=>!Number.isInteger(index)||index<0||index>=rows.length)) return [];
  return [...new Set<number>(accepted)].sort((a,b)=>a-b).map(index=>rows[index]);
}

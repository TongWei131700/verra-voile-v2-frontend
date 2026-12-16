import { groups } from './mock/options';

export const planKey = 'verra.design.demo.v1';

export function readDesignPlan(): string[][] {
  const saved = JSON.parse(localStorage.getItem(planKey) ?? 'null');
  if (Array.isArray(saved) && saved.length === groups.length &&
    saved.every(list => Array.isArray(list) && list.every(value => typeof value === 'string'))) {
    return saved;
  }
  return groups.map(() => []);
}

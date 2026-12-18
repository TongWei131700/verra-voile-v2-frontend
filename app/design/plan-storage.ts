import { meadowKey, meadows } from './mock/meadows';
import { groups } from './mock/options';

export const planKey = 'verra.design.demo.v1';

export function modulePlanKey(storageKey: string) {
  return storageKey + '.plan';
}

export function readDesignPlan(key = planKey): string[][] {
  const saved = JSON.parse(localStorage.getItem(key) ?? 'null');
  if (Array.isArray(saved) && saved.length === groups.length &&
    saved.every(list => Array.isArray(list) && list.every(value => typeof value === 'string'))) {
    return saved;
  }
  return groups.map(() => []);
}

// 旧版只保存单个场地 ID，新版按最近加入的顺序保存数组。
export function readMeadowIds(): string[] {
  const raw = localStorage.getItem(meadowKey);
  if (!raw) return [];
  const values: unknown = raw.startsWith('[') ? JSON.parse(raw) : [raw];
  if (!Array.isArray(values)) return [];
  return [...new Set(values.filter(id => meadows.some(place => place.id === id)))];
}

export type Venue = typeof meadows[number] & { feature?: string };
export const chapelKey = 'verra.design.chapels.v1';
export const chapelPath = '/design?category=venue&style=chapel';
export function readSelectionIds(storageKey: string): string[] {
  const stored: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
  if (!Array.isArray(stored)) return [];
  // Older plans stored entire cards. Only restore the chosen identifiers.
  return [...new Set(stored.map(item => typeof item === 'string' ? item : item?.id)
    .filter((id): id is string => typeof id === 'string'))];
}

export function readChapels(venues: Venue[], storageKey = chapelKey): Venue[] {
  const ids = readSelectionIds(storageKey);
  return ids.flatMap(id => venues.filter(venue => venue.id === id));
}

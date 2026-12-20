import { moduleCover } from '../../utils/design-sections';
import { planKey, readDesignPlan, modulePlanKey, chapelKey, chapelPath, readMeadowIds, readSelectionIds, type Venue } from '../design/plan-storage';
import { meadowKey, meadowPath, meadows } from '../design/mock/meadows';
import { publicAsset } from '../../utils/public-asset';

const categories = {
  venue: '场地', 'wedding-team': '婚礼团队', flowers: '花艺', dresses: '礼服',
  photography: '摄影', wine: '酒水宴席', 'travel-photo': '目的地旅拍',
};

export type Source = {
  key: string; category?: string; heading: string; designPath: string; endpoint?: `/${string}`;
};
export type SavedModule = Source & { defaultImage?: string; plan: string[][]; locations: Venue[]; suggestionIds: string[] };

export function summaryPlanKey(key: string) {
  return key === planKey ? planKey : modulePlanKey(key);
}

export function sources(includeDefault = false): Source[] {
  return [
    ...(includeDefault ? [{ key: planKey, heading: '婚礼编排', designPath: '/design' }] : []),
    { key: chapelKey, heading: '场地', designPath: chapelPath, endpoint: '/api/design/chapels' },
    ...Object.entries(categories).map(([category, heading]) => ({
      key: 'verra.design.catalog.' + category, category, heading, designPath: '/design?category=' + category,
      endpoint: `/api/design/catalog/${category}` as const,
    })),
    { key: meadowKey, heading: '草原场地', designPath: meadowPath },
  ];
}

export function readModule(source: Source) {
  const { key, endpoint } = source;
  const ids = endpoint ? readSelectionIds(key) : key === meadowKey ? readMeadowIds() : [];
  const plan = readDesignPlan(summaryPlanKey(key));
  if (!ids.length && !plan.some(list => list.length)) return null;
  const meta = JSON.parse(localStorage.getItem(key + '.summary') ?? '{}');
  const style = key.startsWith('verra.design.catalog.') && (localStorage.getItem(modulePlanKey(key) + '.style') || (typeof meta?.style === 'string' && meta.style));
  const suggestionIds: string[] = Array.isArray(meta?.suggestions) ? meta.suggestions : [];
  return { source, ids, plan, suggestionIds, style };
}

export async function loadModule(saved: NonNullable<ReturnType<typeof readModule>>, signal: AbortSignal): Promise<SavedModule> {
  const { source, ids, plan, suggestionIds, style } = saved;
  const { endpoint } = source;
  const cards: Venue[] = [];
  if (!endpoint) {
    if (source.key === meadowKey) cards.push(...meadows);
  }
  else {
    // Request only saved identifiers, without filtering out selections from other styles.
    for (let start = 0; start < ids.length; start += 6) {
      const params = new URLSearchParams({ only: '1' });
      ids.slice(start, start + 6).forEach(id => params.append('id', id));
      const response = await fetch(publicAsset(endpoint) + '?' + params, { signal });
      if (!response.ok) throw new Error('Selection unavailable');
      cards.push(...(await response.json()).items);
    }
  }
  const locations = ids.flatMap(id => cards.filter(card => card.id === id));
  return {
    ...source, plan, locations, defaultImage: source.key === planKey ? undefined : moduleCover(source.category ?? 'venue'), suggestionIds,
    designPath: source.designPath + (style ? '&style=' + encodeURIComponent(style) : ''),
  };
}

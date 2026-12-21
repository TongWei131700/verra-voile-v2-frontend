import { moduleCover } from './design-sections';

// 本地试用版只拆分用户明确输入的词组，不把系统推荐项写入后台。
export function candidates(input: string) {
  const names = new Set<string>();
  for (const clause of input.split(/[，,。；;！!？?\n]|但是|而是|(?=不要|不想|不需要|不喜欢|拒绝|避免)/)) {
    if (/不要|不想|不需要|不喜欢|拒绝|避免|不安排|没有|不希望|不用/.test(clause)) continue;
    for (const part of clause.split(/、|以及|还有/)) {
      const name = part.trim().replace(/^(?:我想要|想要|我希望|希望|我想|喜欢|加上|再加|最好有|有)?(?:一场|一个|一款)?\s*/, '').trim();
      if (name.length >= 2 && /[\p{L}]/u.test(name)) names.add(name);
    }
  }
  return [...names].slice(0, 12);
}

export function normalizeName(name: string) {
  return name.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]/gu, '');
}

// 卡片快照按板块隔离；花艺旧键 vv.flower.* 读取时兼容并补写新键。
export type CardSnapshot = { id: string; name: string; image: string; illustrative?: boolean };
const snapshotKey = (category: string, kind: 'card' | 'name', value: string) => `vv.inspiration.${category}.${kind}.${value}`;

export function rememberCards(category: string, cards: CardSnapshot[], names: string[], fallback: string) {
  for (const card of cards.filter(item => names.includes(item.name))) {
    const image = card.illustrative ? fallback : card.image;
    localStorage.setItem(snapshotKey(category, 'card', card.id), JSON.stringify({ ...card, image }));
    localStorage.setItem(snapshotKey(category, 'name', card.name), card.id);
  }
}

export function savedCardSnapshot(category: string, name: string) {
  try {
    let id = localStorage.getItem(snapshotKey(category, 'name', name));
    if (!id && category === 'flowers') {
      id = localStorage.getItem('vv.flower.name.' + name);
      const legacy = id && localStorage.getItem('vv.flower.card.' + id);
      if (id && legacy) {
        localStorage.setItem(snapshotKey(category, 'card', id), legacy);
        localStorage.setItem(snapshotKey(category, 'name', name), id);
      }
    }
    if (id) {
      const saved = JSON.parse(localStorage.getItem(snapshotKey(category, 'card', id)) ?? 'null');
      if (saved && saved.name === name && (!saved.category || saved.category === category)) {
        return saved as Awaited<ReturnType<typeof import('../server/inspiration/plan').plan>>['cards'][number];
      }
    }
  } catch {}
  return null;
}

export function savedCard(category: string, name: string): string | null {
  const saved = savedCardSnapshot(category, name);
  return saved?.illustrative ? moduleCover(category) ?? null : saved?.image ?? null;
}

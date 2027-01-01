import { publicAsset } from '../../utils/public-asset';

type Entry = { source: 'home' | 'listing'; target: string };
let pending: Entry | undefined;

// 记录本标签页实际发起的导航。直接粘贴网址或另开标签页不会继承其他页面的来路。
export function enterDesign(source: Entry['source'], href: string) {
  const target = new URL(publicAsset('/design'), location.origin);
  target.search = new URL(href, location.origin).searchParams.toString();
  pending = { source, target: target.pathname + target.search };
}

export function designOrigin() {
  const current = location.pathname + '?' + new URLSearchParams(location.search);
  const entry = pending;
  pending = undefined;
  if (entry?.target === current) {
    history.replaceState({ ...history.state, designEntry: entry }, '');
    return entry.source;
  }
  const saved: Entry | undefined = history.state?.designEntry;
  if (saved?.target === current && (saved.source === 'home' || saved.source === 'listing')) return saved.source;
}

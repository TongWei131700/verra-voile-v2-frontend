export function createCache(limit = 256, clock = Date.now) {
  const entries = new Map<string, { expires: number; value: Promise<unknown> }>();
  return function read<T>(key: string, version: string, ttl: number, load: () => Promise<T>): Promise<T> {
    const id = version + ':' + key;
    const hit = entries.get(id);
    if (hit && hit.expires > clock()) return hit.value as Promise<T>;
    entries.delete(id);
    if (entries.size >= limit) entries.delete(entries.keys().next().value!);
    const value = Promise.resolve().then(load);
    entries.set(id, { expires: clock() + ttl, value });
    function discard() {
      if (entries.get(id)?.value === value) entries.delete(id);
    }
    value.then(result => { if (result == null) discard(); }, discard);
    return value;
  };
}

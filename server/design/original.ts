const origin = 'https://europewedding.cn';
export type Row = Record<string, unknown>;
export function text(...values: unknown[]): string {
  for (const value of values) if (typeof value === 'string' && value.trim()) return value;
  return '';
}
export function list(value: unknown): unknown[] {
  if (typeof value === 'string') {
    try { value = JSON.parse(value); } catch { return []; }
  }
  return Array.isArray(value) ? value : [];
}
export function row(value: unknown): Row {
  return value && typeof value === 'object' ? value as Row : {};
}
export function photo(path: unknown) {
  const url = new URL(text(path), origin);
  return url.origin === origin && url.pathname.startsWith('/uploads/') ? url.href : '';
}
export async function original(path: string): Promise<unknown> {
  for (const timeout of [4000, 8000]) {
    try {
      const response = await fetch(origin + '/api/products/' + path, {
        cache: 'no-store', signal: AbortSignal.timeout(timeout),
      });
      if (response.status === 404) return null;
      if (!response.ok) throw new Error('Original catalog unavailable');
      const payload = await response.json();
      if (!payload.success || !payload.data) throw new Error('Invalid catalog response');
      return payload.data;
    } catch (error) {
      if (timeout === 8000) throw error;
    }
  }
}

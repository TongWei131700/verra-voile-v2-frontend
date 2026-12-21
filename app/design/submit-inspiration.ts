import { publicAsset } from '../../utils/public-asset';

export async function submitInspiration(category: string, input: string) {
  if (process.env.NODE_ENV !== 'development' || !input.trim()) return;
  try {
    const response = await fetch(publicAsset('/api/design/inspiration'), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category, input }), keepalive: true,
    });
    if (!response.ok) throw new Error(String(response.status));
    return (await response.json()).count as number;
  } catch {
    return -1;
  }
}

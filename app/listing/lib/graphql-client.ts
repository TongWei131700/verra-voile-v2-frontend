import { publicAsset } from '../../../utils/public-asset';

export async function requestGraphQL<T>(query: string, variables: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  const response = await fetch(publicAsset('/api/graphql'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
    signal,
  });
  if (!response.ok) throw new Error('GraphQL request failed');
  const result = await response.json();
  if (result.errors?.length || !result.data) throw new Error('GraphQL operation failed');
  return result.data as T;
}

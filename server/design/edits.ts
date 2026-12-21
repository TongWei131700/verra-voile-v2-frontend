import { database } from '../database';
import type { CatalogEdits, Category } from './categories';

export async function catalogEdits(category: Category): Promise<{revision:number; data:CatalogEdits}> {
  const result = await database().query('SELECT revision, data FROM catalog_edits WHERE category=$1', [category]);
  return result.rows[0] ?? { revision: 0, data: { products: {}, styles: {} } };
}

import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { normalizeName } from '../utils/inspiration';
import { entries, isCategory } from './design/catalog';
import { managedSection, type Category } from './design/categories';
import { catalogEdits } from './design/edits';
import { AdminDataError, writer } from './admin-db';

export async function readCatalog(category: Category) {
  const { revision, data } = await catalogEdits(category);
  const { groups } = managedSection(category, data);
  const styles = groups.flatMap(group => group.items.map(({slug, name, english}) =>
    ({ id: slug, group: group.key, name, english: english ?? '' })));
  const rules = groups.flatMap(group => group.items);
  const products = (await entries(category, data)).map(({card, row}) => ({
    id: card.id, name: card.name, image: card.image, country: card.country,
    local: card.local, description: card.description,
    styles: rules.filter(item => item.match(row, card)).map(item => item.slug),
  }));
  return { revision, styles, products, groups: groups.filter(group => !group.source).map(({key,title}) => ({key,title})) };
}

export type CatalogDocument = Awaited<ReturnType<typeof readCatalog>>;

function invalid(message: string): never { throw new AdminDataError(message); }

export async function writeCatalog(category: Category, input: Record<string, unknown>, client?: PoolClient) {
  const { kind, id, revision, operation } = input;
  if ((kind !== 'products' && kind !== 'styles') || typeof id !== 'string' ||
      !/^[\p{L}\d_-]{1,160}$/u.test(id) || id in Object.prototype ||
      (operation !== 'create' && operation !== 'update' && operation !== 'delete')) invalid('无效的操作或标识');
  if (kind === 'styles' && id.length > 60) invalid('风格标识最多 60 字符');
  const { data, revision: current } = await catalogEdits(category);
  const conflict = () => new AdminDataError('数据已更新，请刷新后重试', 409);
  if (current !== revision) throw conflict();
  const { groups } = managedSection(category, data);
  const rules = groups.flatMap(group => group.items);
  const exists = kind === 'styles' ? rules.some(item => item.slug === id)
    : (await entries(category, data)).some(entry => entry.card.id === id);
  if (operation === 'create' ? exists : !exists) invalid(exists ? '标识已存在' : '记录不存在');
  const field = (key: string, max = 160, required = false) => {
    const value = input[key];
    if (typeof value !== 'string' || value.length > max || (required && !value.trim())) invalid('字段无效：' + key);
    return value.trim();
  };
  if (operation === 'delete') {
    data[kind][id] = null;
    if (kind === 'styles') for (const product of Object.values(data.products)) {
      if (product) product.styles = product.styles.filter(value => value !== id);
    }
  } else if (kind === 'styles') {
    const group = field('group');
    if (!groups.some(item => !item.source && item.key === group)) invalid('请选择风格分组');
    data.styles[id] = { group, name: field('name',160,true), english: field('english') };
  } else {
    const image = field('image',2048,true);
    const styles = input.styles;
    if (!URL.canParse(image) || new URL(image).protocol !== 'https:' ||
        new URL(image).username || new URL(image).password) invalid('请输入 HTTPS 图片网址');
    if (!Array.isArray(styles) || !styles.every(value => rules.some(rule => rule.slug === value))) invalid('风格无效');
    data.products[id] = { name: field('name',160,true), local: field('local'), country: field('country'),
      description: field('description',10000), image, styles: [...new Set<string>(styles)],
      created: operation === 'create' || !!data.products[id]?.created };
  }
  const result = await (client ?? writer()).query(current === 0
    ? 'INSERT INTO catalog_edits(category,data,revision) VALUES ($1,$2,$3+1) ON CONFLICT DO NOTHING'
    : 'UPDATE catalog_edits SET data=$2, revision=revision+1 WHERE category=$1 AND revision=$3',
    [category, JSON.stringify(data), current]);
  if (!result.rowCount) throw conflict();
  return { revision: current + 1 };
}

export async function reviewDraft(category: Category | 'admin', body: Record<string, unknown>) {
  const { decision, key, mentions } = body;
  if (typeof key !== 'string' || !Number.isSafeInteger(mentions) ||
      (decision !== 'approve' && decision !== 'reject')) invalid('审核参数无效');
  const target = decision === 'approve' ? body.targetCategory : null;
  if (decision === 'approve' && !isCategory(target)) invalid('请选择入库板块');
  const client = await writer().connect();
  try {
    await client.query('BEGIN');
    const productId = decision === 'approve' ? 'idea-' + randomUUID() : null;
    const changed = await client.query(`
      UPDATE inspiration_drafts SET status=$4, reviewed_at=now(), product_id=$5, approved_category=$6
      WHERE category=$1 AND normalized_name=$2 AND mentions=$3 AND status='pending'
    `, [category, key, mentions, productId ? 'approved' : 'rejected', productId, target]);
    if (!changed.rowCount) throw new AdminDataError('这条灵感已变化，请关闭后重新查看', 409);
    if (productId && isCategory(target)) {
      const catalog = await readCatalog(target);
      if (body.revision !== undefined && body.revision !== catalog.revision)
        throw new AdminDataError('目录已更新，请重新打开审核', 409);
      const name = typeof body.name === 'string' ? normalizeName(body.name) : '';
      if (!name) invalid('请填写商品名称');
      if (catalog.products.some(item => normalizeName(item.name) === name)) invalid('该板块已有同名商品');
      await writeCatalog(target, { ...body, revision: catalog.revision, kind: 'products',
        operation: 'create', id: productId }, client);
    }
    await client.query('COMMIT');
    return { productId };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}

export async function rejectDrafts(items: unknown) {
  if (!Array.isArray(items) || !items.length || items.some(item =>
    !item || (!isCategory(item.category) && item.category !== 'admin') || typeof item.key !== 'string' || !item.key ||
    !Number.isSafeInteger(item.mentions) || item.mentions < 1)) invalid('请选择有效的待审核记录');
  const client = await writer().connect();
  try {
    await client.query('BEGIN');
    const changed = await client.query(`
      UPDATE inspiration_drafts AS draft SET status='rejected', reviewed_at=now()
      FROM jsonb_to_recordset($1::jsonb) AS chosen(category text, key text, mentions bigint)
      WHERE draft.category=chosen.category AND draft.normalized_name=chosen.key
        AND draft.mentions=chosen.mentions AND draft.status='pending'
    `, [JSON.stringify(items)]);
    if (changed.rowCount !== items.length)
      throw new AdminDataError('候选已变化，本次未移除任何记录，请重新选择',409);
    await client.query('COMMIT');
    return { count: changed.rowCount };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}

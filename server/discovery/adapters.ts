import { createHash } from 'node:crypto';
import { parse } from 'node-html-parser';
import { plainPage } from '../card-agent/material';

// 适配器只做确定性解析；规则无法提取时由工作流决定是否请模型辅助（任务 3.2）。
export type AdapterContext = { agency?: string };
export type Announcement = {
  kind: 'announcement'; stage: 'official' | 'comment' | 'draft' | 'revoked'; title: string;
  agency: string | null; publishedOn: string | null; docNumber?: string;
  entries: { province: string; city: string; name: string; rating?: string; year?: string }[]; excerpt: string;
};
export type Closure = {
  kind: 'closure' | 'reopening'; title: string; agency: string | null; publishedOn: string | null;
  placeName?: string; effectiveOn: string | null; excerpt: string;
};
export type HeatReport = {
  kind: 'heat'; agency: string; publishedOn: string | null;
  periodStart: string | null; periodEnd: string | null; scope: string; listId: string;
  rankings: { rank: number; name: string; value?: number; unit?: string }[]; listSize: number;
  totals: { value: number; unit: string; scope: 'city' }[]; excerpt: string;
};
export type Listing = {
  kind: 'listing'; agency: string | null;
  entries: { name: string; rating?: string; year?: string; city?: string }[]; excerpt: string;
};
export type Mismatch = { mismatch: true; reason: string };
export type AdapterResult = Announcement | Closure | HeatReport | Listing | Mismatch;

const iso = (y: string | number, m: string | number, d: string | number) =>
  `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const titleOf = (html: string) => parse(html).querySelector('title')?.text?.trim() ?? '';
const dateOf = (text: string) => {
  const dashed = text.match(/发布日期[：:]\s*(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (dashed) return iso(dashed[1], dashed[2], dashed[3]);
  const cn = text.match(/(\d{4})年(\d{1,2})月(\d{1,2})日/);
  return cn ? iso(cn[1], cn[2], cn[3]) : null;
};
const agencyOf = (text: string, title: string, ctx?: AdapterContext) => {
  if (ctx?.agency) return ctx.agency;
  const declared = text.match(/(?:发布机构|来源)[：:]\s*([\u4e00-\u9fa5]{2,20}?(?:局|厅|部|委|司|院))/);
  if (declared) return declared[1];
  const prefix = title.split('_')[0];
  return /局|厅|部|委/.test(prefix) && prefix.length >= 4 ? prefix : null;
};
const body = (html: string, url: string) => {
  const { content } = plainPage(html, url);
  if (!content || /^(登录|请登录|sign in|login|enable javascript)/i.test(content)) throw Error('website');
  if (content.length > 30000) throw Error('large');
  return { text: content, compact: content.replace(/\s+/g, '') };
};

const entryPattern = /((?:[\u4e00-\u9fa5]{2,7}?(?:省|自治区))|北京市|天津市|上海市|重庆市)((?:[\u4e00-\u9fa5]{2,9}?(?:自治州|地区|盟|市|州)))([\u4e00-\u9fa5]{2,20}?(?:景区|旅游区|风景名胜区))/g;

export function parseAnnouncement(html: string, url: string, ctx?: AdapterContext): Announcement | Mismatch {
  const { compact } = body(html, url);
  const title = titleOf(html);
  const publishedOn = dateOf(compact);
  const stage = /公示/.test(title) ? 'comment' : /拟确定|拟定/.test(title) ? 'draft' : /撤销|取消/.test(title) ? 'revoked' : 'official';
  const rating = title.match(/(5A|4A|3A|2A|1A)/)?.[1];
  const entries = [...compact.matchAll(entryPattern)].map(m => ({
    province: m[1], city: m[2], name: m[3], rating, year: publishedOn?.slice(0, 4),
  }));
  if (!entries.length) return { mismatch: true, reason: '公告未含可解析名单' };
  return {
    kind: 'announcement', stage, title, agency: agencyOf(compact, title, ctx), publishedOn,
    docNumber: compact.match(/[\u4e00-\u9fa5]+〔\d{4}〕\d+号/)?.[0],
    entries, excerpt: compact.slice(0, 200),
  };
}

const holidays: Record<string, [string, string]> = { 五一: ['05-01', '05-05'], 国庆: ['10-01', '10-07'], 元旦: ['01-01', '01-01'] };

export function parseHeat(html: string, url: string, ctx?: AdapterContext): HeatReport | Mismatch {
  const { compact } = body(html, url);
  const title = titleOf(html);
  const publishedOn = dateOf(compact);
  const agency = agencyOf(compact, title, ctx) ?? '未知机构';
  let periodStart: string | null = null, periodEnd: string | null = null;
  const range = compact.match(/(\d{4})年(\d{1,2})月(\d{1,2})日[至到—\-](?:(\d{4})年)?(\d{1,2})月(\d{1,2})日/);
  if (range) {
    periodStart = iso(range[1], range[2], range[3]);
    periodEnd = iso(range[4] ?? range[1], range[5], range[6]);
  } else {
    const holiday = compact.match(/五一|国庆|元旦/);
    if (holiday && publishedOn && holidays[holiday[0]]) {
      const year = publishedOn.slice(0, 4);
      periodStart = year + '-' + holidays[holiday[0]][0];
      periodEnd = year + '-' + holidays[holiday[0]][1];
    }
  }
  const rankings: HeatReport['rankings'] = [];
  const named = compact.match(/排名前十的景区（地区）分别是[：:]([^。]+)。/);
  if (named) {
    // 顿号逐项拆分；末项的「和」仅作连词拆分，避免误伤「颐和园」等含和名称。
    const parts = named[1].split('、').filter(Boolean);
    const last = parts.pop() ?? '';
    const conj = last.lastIndexOf('和');
    if (conj >= 2 && last.length - conj - 1 >= 2) parts.push(last.slice(0, conj), last.slice(conj + 1));
    else parts.push(last);
    parts.forEach((name, i) => rankings.push({ rank: i + 1, name }));
  }
  const root = parse(html);
  for (const table of root.querySelectorAll('table')) {
    const rows = table.querySelectorAll('tr');
    const header = rows[0]?.text ?? '';
    if (!/景区/.test(header) || !/接待|客流/.test(header)) continue;
    const unit = header.match(/（([^）]+)）/)?.[1] ?? '人次';
    for (const row of rows.slice(1)) {
      const cells = row.querySelectorAll('td').map(c => c.text.trim());
      if (cells.length < 3) continue;
      const rank = Number(cells[0]), value = Number(cells[2]);
      if (rank > 0 && cells[1] && Number.isFinite(value)) rankings.push({ rank, name: cells[1], value, unit });
    }
  }
  const totals = [...compact.matchAll(/全市接待游客总量([\d.]+)(万人次|人次)/g)]
    .map(m => ({ value: Number(m[1]), unit: m[2], scope: 'city' as const }));
  if (!rankings.length && !totals.length) return { mismatch: true, reason: '客流材料未含榜单或总量' };
  const listId = createHash('sha256')
    .update([agency, periodStart ?? '', periodEnd ?? '', rankings.map(r => r.name).sort().join('|')].join('\u0000'))
    .digest('hex');
  return {
    kind: 'heat', agency, publishedOn, periodStart, periodEnd,
    scope: /全省/.test(compact) ? '全省' : '全市', listId, rankings, listSize: rankings.length, totals,
    excerpt: (named?.[0] ?? compact).slice(0, 200),
  };
}

export function parseClosure(html: string, url: string, ctx?: AdapterContext): Closure | Mismatch {
  const { compact } = body(html, url);
  const title = titleOf(html);
  const kind = /恢复开放|复开|重新开放/.test(title) ? 'reopening'
    : /闭园|暂停开放|停业|关闭/.test(title) ? 'closure'
    : /恢复开放|复开|重新开放/.test(compact) ? 'reopening'
    : /闭园|暂停开放|停业/.test(compact) ? 'closure' : null;
  if (!kind) return { mismatch: true, reason: '运营公告未含闭园或恢复信息' };
  const effective = compact.match(/自(\d{4})年(\d{1,2})月(\d{1,2})日/);
  return {
    kind, title, agency: agencyOf(compact, title, ctx), publishedOn: dateOf(compact),
    placeName: compact.match(/(?:关于|有关)?([\u4e00-\u9fa5]{2,20}?(?:风景名胜区|景区|公园|旅游区))/)?.[1],
    effectiveOn: effective ? iso(effective[1], effective[2], effective[3]) : null,
    excerpt: compact.slice(0, 200),
  };
}

export function parseListing(html: string, url: string, ctx?: AdapterContext): Listing | Mismatch {
  const stripped = html.replace(/<[^>]*>/g, '');
  if (/共\s*0\s*条/.test(stripped) && /\$\.ajax|getsm4key|scenicspot/.test(html))
    return { mismatch: true, reason: '动态加密接口，待适配（可转人工导入或截图制卡）' };
  const { compact } = body(html, url);
  const root = parse(html);
  const entries: Listing['entries'] = [];
  for (const table of root.querySelectorAll('table')) {
    const rows = table.querySelectorAll('tr');
    if (!/景区|等级/.test(rows[0]?.text ?? '')) continue;
    for (const row of rows.slice(1)) {
      const cells = row.querySelectorAll('td').map(c => c.text.trim());
      if (cells.length < 2 || !cells[0]) continue;
      entries.push({
        name: cells[0],
        rating: cells.find(c => /^[1-5]A$/.test(c)),
        year: cells.find(c => /^\d{4}$/.test(c)),
        city: cells.find(c => /市$/.test(c)),
      });
    }
  }
  if (!entries.length) return { mismatch: true, reason: '名录未含可解析条目' };
  return { kind: 'listing', agency: agencyOf(compact, titleOf(html), ctx), entries, excerpt: compact.slice(0, 200) };
}

const parsers: Record<string, (html: string, url: string, ctx?: AdapterContext) => AdapterResult> = {
  announcement: parseAnnouncement, heat: parseHeat, closure: parseClosure, listing: parseListing,
};

export function runAdapter(parser: string, html: string, url: string, ctx?: AdapterContext): AdapterResult {
  const fn = parsers[parser];
  if (!fn) return { mismatch: true, reason: '未知适配器：' + parser };
  try { return fn(html, url, ctx); }
  catch (error) {
    const code = error instanceof Error ? error.message : 'unknown';
    if (code === 'website') return { mismatch: true, reason: '站点拒绝或需登录' };
    if (code === 'large') return { mismatch: true, reason: '页面过长，待分段适配' };
    return { mismatch: true, reason: '解析异常：' + code };
  }
}
import { readHome } from '../../../server/home';

export async function GET() {
  try {
    return Response.json(await readHome(), {
      headers: { 'Cache-Control': 'public, max-age=30, s-maxage=60, stale-while-revalidate=120' },
    });
  } catch (error) {
    console.error('首页数据读取失败', error instanceof Error ? error.name : 'UnknownError');
    return Response.json({ error: '首页暂时无法加载' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}

import { readHome } from '../../../server/home';

export async function GET() {
  try {
    return Response.json(await readHome(), {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    console.error('首页数据读取失败', error instanceof Error ? error.name : 'UnknownError');
    return Response.json({ error: '首页暂时无法加载' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}

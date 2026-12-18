import { extractTags } from '../../../../server/design/extract-tags';

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (typeof body?.input !== 'string' || !body.input.trim() || body.input.length > 2000) {
    return Response.json({ error: '请输入 1 至 2000 字的想法' }, { status: 400 });
  }
  const round = Number.isSafeInteger(body.round) && body.round > 0 ? body.round : 0;
  return Response.json(extractTags(body.input.trim(), round, body.style === 'meadow'));
}

import { chapelDetail } from '../../../../../server/design/chapels';

export async function GET(_: Request, { params }: { params: Promise<{slug: string}> }) {
  const { slug } = await params;
  try {
    const detail = await chapelDetail(slug);
    return detail ? Response.json(detail) : new Response(null, { status: 404 });
  } catch {
    return new Response(null, { status: 502 });
  }
}

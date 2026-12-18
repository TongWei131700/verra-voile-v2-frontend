import { chapelPage } from '../../../../server/design/chapels';

export async function GET(request: Request) {
  try { return Response.json(await chapelPage(new URL(request.url).searchParams)); }
  catch { return new Response(null, { status: 502 }); }
}

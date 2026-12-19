import { destinationPage } from '../../../../server/design/catalog';

export async function GET(request: Request) {
  try {
    const page = await destinationPage(new URL(request.url).searchParams);
    return page ? Response.json(page) : Response.json({ error: 'Invalid destination query' }, { status: 400 });
  } catch {
    return new Response(null, { status: 502 });
  }
}

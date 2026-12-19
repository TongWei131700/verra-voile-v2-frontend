import { catalogListing, isCategory } from '../../../../../server/design/catalog';

export async function GET(request: Request, { params }: { params: Promise<{ category: string }> }) {
  const { category } = await params;
  if (!isCategory(category) || category === 'venue') return new Response(null, { status: 404 });
  try {
    const page = await catalogListing(category, new URL(request.url).searchParams);
    return page ? Response.json(page) : Response.json({ error: 'Invalid listing query' }, { status: 400 });
  } catch {
    return new Response(null, { status: 502 });
  }
}

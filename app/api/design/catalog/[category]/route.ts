import { catalogPage, isCategory } from '../../../../../server/design/catalog';

export async function GET(request: Request, {params}: {params: Promise<{category:string}>}) {
  const {category} = await params;
  if (!isCategory(category)) return new Response(null, {status:404});
  try { return Response.json(await catalogPage(category, new URL(request.url).searchParams)); }
  catch { return new Response(null, {status:502}); }
}

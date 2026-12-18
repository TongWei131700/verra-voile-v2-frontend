import { catalogDetail, isCategory } from '../../../../../../server/design/catalog';

export async function GET(_: Request, {params}: {params: Promise<{category:string;slug:string}>}) {
  const {category,slug} = await params;
  if (!isCategory(category)) return new Response(null, {status:404});
  try {
    const detail = await catalogDetail(category,slug);
    return detail ? Response.json(detail) : new Response(null, {status:404});
  } catch { return new Response(null, {status:502}); }
}

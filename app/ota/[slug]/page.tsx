import { renderVenue, venueMetadata, type OtaSearchParams } from '../ota-route';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<OtaSearchParams> };

export async function generateMetadata({ params }: Props) {
  return venueMetadata((await params).slug);
}

export default async function OtaVenueRoute({ params, searchParams }: Props) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  return renderVenue(slug, query);
}

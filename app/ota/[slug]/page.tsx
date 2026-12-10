import { renderVenue, venueMetadata } from '../ota-route';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  return venueMetadata((await params).slug);
}

export default async function OtaVenueRoute({ params }: Props) {
  return renderVenue((await params).slug);
}

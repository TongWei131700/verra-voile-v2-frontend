import { defaultOtaSlug, renderVenue, venueMetadata, type OtaSearchParams } from './ota-route';

export const dynamic = 'force-dynamic';

export function generateMetadata() {
  return venueMetadata(defaultOtaSlug);
}

// 默认 OTA 预览入口。
export default async function OtaRoute({ searchParams }: { searchParams: Promise<OtaSearchParams> }) {
  return renderVenue(defaultOtaSlug, await searchParams);
}

import { defaultOtaSlug, renderVenue, venueMetadata } from './ota-route';

export const dynamic = 'force-dynamic';

export function generateMetadata() {
  return venueMetadata(defaultOtaSlug);
}

// 默认 OTA 预览入口。
export default function OtaRoute() {
  return renderVenue(defaultOtaSlug);
}

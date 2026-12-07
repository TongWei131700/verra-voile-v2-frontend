import { redirect } from 'next/navigation';
import { weddingStylesHref } from '../../../wedding-styles';

export default async function LegacyStylePage({ params }: { params: Promise<{ theme: string; venue: string }> }) {
  const { theme, venue } = await params;
  redirect(weddingStylesHref(theme, venue));
}

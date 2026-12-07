import { redirect } from 'next/navigation';
import { weddingStylesHref } from '../../wedding-styles';

export default async function LegacyStylePage({ params }: { params: Promise<{ theme: string }> }) {
  const { theme } = await params;
  redirect(weddingStylesHref(theme));
}

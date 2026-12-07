import Link from 'next/link';
import type { Metadata } from 'next';
import WeddingSummary from './wedding-summary';

export const metadata: Metadata = {
  title: '我的婚礼 | Verra Voile 2.0',
};

export default function MyWeddingPage() {
  return (
    <main className="wedding-page">
      <Link className="mb-[18px] inline-block underline underline-offset-4" href="/#home">
        ← 返回首页
      </Link>
      <h1 className="wedding-heading">我的婚礼</h1>
      <WeddingSummary />
    </main>
  );
}

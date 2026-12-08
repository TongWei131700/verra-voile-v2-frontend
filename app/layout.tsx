import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '../theme/globals.css';

export const metadata: Metadata = {
  title: '欧婚纪 | The Wedding Atlas',
  description: 'Verra Voile wedding platform',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <body className="bg-paper font-sans text-ink">{children}</body>
    </html>
  );
}

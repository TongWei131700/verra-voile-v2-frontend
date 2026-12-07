import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: '婚礼风格 | Verra Voile 2.0',
  description: 'Verra Voile wedding platform',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <body className="bg-paper font-sans text-ink">{children}</body>
    </html>
  );
}

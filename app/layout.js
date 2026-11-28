export const metadata = {
  title: 'Verra Voile 2.0',
  description: 'Verra Voile wedding platform',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const renderedAt = new Date().toISOString();

  return (
    <main>
      <h1>Verra Voile 2.0</h1>
      <p>Server-rendered at <time dateTime={renderedAt}>{renderedAt}</time>.</p>
    </main>
  );
}

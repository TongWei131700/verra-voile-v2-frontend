# Verra Voile 2.0

The `web-app/` directory is the Next.js App Router project for the web UI and server-side code.

Use Node.js 24 and run `npm ci` followed by `npm run dev`.
Open http://localhost:3000. For production, run `npm run build` followed by `npm start`.

Tailwind CSS handles responsive layouts and shared design tokens. Less handles card themes and
reveal animations. The dev server watches the Less source, and both development and production
builds generate the card CSS module automatically.

Venue pages can load the Dali consultation checklist from an optional service configured through
`BACKEND_URL` (default `http://127.0.0.1:3001`). If the service is unavailable, the page uses its existing fallback.

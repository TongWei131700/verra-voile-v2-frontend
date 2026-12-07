# Verra Voile 2.0 Frontend

Next.js App Router starter written in TypeScript. The home page renders on the server for each request.

Use Node.js 24 and run `npm ci` followed by `npm run dev`.
Open http://localhost:3000. For production, run `npm run build` followed by `npm start`.

Tailwind CSS handles responsive layouts and shared design tokens. Less handles card themes and
reveal animations. The dev server watches the Less source, and both development and production
builds generate the card CSS module automatically.

Venue pages load the Dali consultation checklist from the backend. Set
`BACKEND_URL` to override the default backend origin `http://127.0.0.1:3001`.

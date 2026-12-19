# Verra Voile 2.0

[前后端接口文档](docs/api/README.md) · [离线手册](docs/api/index.html) · [OTA OpenAPI](docs/api/ota-admin.openapi.json) · [发布管理 OpenAPI](docs/api/release.openapi.json)

The `web-app/` directory is the Next.js App Router project for the web UI and server-side code.

Use Node.js 24 and run `npm ci` followed by `npm run dev`.
Open http://localhost:3000. For production, run `npm run build` followed by `npm start`.

## Editing styles

| To change | Edit |
| --- | --- |
| Tailwind layout and spacing | The component's `className` |
| Global Tailwind theme | `theme/globals.css` |
| Homepage container and footer | `app/home/styles/home.less` |
| Homepage hero and venue cards | `app/home/styles/hero.less` |
| Shared homepage style tokens | `app/home/styles/tokens.less` |

`npm run dev` and `npm run build` compile Less into ignored CSS Modules in
`.generated/styles/`. The development watcher rebuilds them when Less changes.
Imports under `@generated/styles/` point to build outputs. Edit the Less sources above.

The homepage is the only application page currently in this project. Its entry is
`app/home/home-page.tsx`, with components in `app/home/components/`,
mock data in `app/home/mock/`, and Less sources in `app/home/styles/`.

## Project conventions

See [AGENTS.md](AGENTS.md) for code structure, style ownership and testing conventions.
Major change proposals, review decisions and release verification are recorded in [OpenSpec](openspec/README.md).

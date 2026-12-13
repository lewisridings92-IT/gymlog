# ApexForm

Personal strength-training planner and log, used by one person on an iPhone. Rebuild of a Base44 app. Read `PLAN.md` for the screens, data model, rules for the plan generator and the build phases.

## Decisions

- **Local-only.** No backend, no accounts, no API keys. All data is in IndexedDB on the phone (Dexie). Never add code that sends workout data off the device.
- **PWA** via `vite-plugin-pwa`, installed from Safari with "Add to Home Screen". It must work offline.
- **Hosting:** GitHub Pages at https://lewisridings92-it.github.io/apexform/ (repo `lewisridings92-IT/apexform`, public). `.github/workflows/deploy.yml` lints, tests, builds and deploys on every push to `main`. The build sets `base` from the `GITHUB_PAGES` env var (see `vite.config.ts`). Routing uses hash routes (`#/plan`) so refreshes never 404.
- **Plan generator:** rules only, deterministic, runs in the browser, with unit tests.
- **Guides:** every user-facing change also updates `README.md` (the user guide), `PLAN.md` (design notes), this file if commands or decisions change, and the shareable plain-text instructions outside the repo at `C:\Users\lewis\Desktop\ApexForm - How to install.txt`.
- **Data safety:** keep the Export/Import JSON backup working for every table. Schema changes need a new `db.version(n)` with an upgrade in `src/db/db.ts`; never edit an existing version.

## Stack

React 19, Vite, TypeScript, Tailwind v4, shadcn/ui (base-nova style, Base UI primitives, `cn` from the `cn` package), lucide icons, Dexie and `dexie-react-hooks`, React Router (hash router), Vitest with `fake-indexeddb`, Playwright for end-to-end tests. Recharts for charts (colours as `--series-*` tokens in `src/index.css`). `fflate` to read the Apple Health export zip.

## Layout

- `src/db/`: types, Dexie database, storage helpers (persistence, installed check)
- `src/lib/`: pure logic (calculations, later the plan generator) with `*.test.ts` alongside
- `src/pages/`: one file per screen; `src/components/`: shared pieces; `src/components/ui/`: generated shadcn components (add with `npx shadcn@latest add <name>`)

## Style

- Dark theme only (`class="dark"` on `<html>`). Mobile-first, max width `max-w-lg`; respect iPhone safe areas.
- Weights in kg.

## Commands

- `npm run dev`: local dev server
- `npm test`: unit tests
- `npm run e2e`: Playwright end-to-end tests in `e2e/` (`*.e2e.ts`), on an emulated iPhone (WebKit) and Android phone (Chromium); also run in CI
- `npm run lint`: oxlint
- `npm run build`: type-check and build; `GITHUB_PAGES=1 npm run build` for the Pages build

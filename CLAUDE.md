# Business OS

Personal, self-hosted business and habit app: ledger, invoices with purchase vs selling profit, estimates, reports, habits and goals. Indian formatting (₹, en-IN, financial year April–March). One user today, built so it can become multi-tenant later.

@AGENTS.md

## Before any UI work
Read and follow these skills. They are requirements, not suggestions:
- `.claude/skills/ui-design-system`: tokens, components, layout. No one-off colours or spacing.
- `.claude/skills/ux-minimum-clicks`: tap budgets and smart defaults. The e2e tests assert them.
- `.claude/skills/a11y-check`: WCAG AA checklist. axe runs on every route in both themes.

## Stack
Next.js 16 (App Router, Cache Components, `src/proxy.ts`), React 19, TypeScript, Tailwind v4, SQLite (better-sqlite3) + Drizzle, Zod 4, @react-pdf/renderer, Recharts. Auth is a PIN (argon2) plus a jose-signed cookie with a 30-day sliding expiry.

## Rules
- **Money is integer paise** everywhere (DB, actions, props). Convert only with `toPaise()` and `formatINR()` from `src/lib/money.ts`.
- **Dates** are `'YYYY-MM-DD'` strings. Use the `src/lib/dates.ts` helpers; never `toISOString()` for dates, because it is UTC.
- **Every query is scoped by `workspaceId`**, which comes from `requireSession()` (`src/lib/auth.ts`). New top-level tables get `workspace_id`.
- **Cache Components**: data reads (cookies, `searchParams`, sync SQLite) must sit inside `<Suspense>`. Pattern: page = `<Suspense><Content/></Suspense>`, and `Content` awaits `requireSession()` first. Client components that call `usePathname`/`useSearchParams` outside page content need their own `<Suspense>` (see `app-shell.tsx`).
- **Purchase rates are internal only.** The PDF receives data only through `toPdfData()` (`src/lib/pdf-data.ts`), which drops them. A unit test enforces this.
- Mutations are Server Actions in `src/app/(app)/<module>/actions.ts`. They validate with `src/lib/validators.ts`, return `ActionResult`, and call `revalidatePath("/", "layout")`.
- Deletes are soft (`deleted_at`) and the UI offers Undo. No confirm dialogs.
- Schema change: edit `src/db/schema.ts`, then run `npm run db:generate`. Migrations run automatically on startup.

## Commands
- `npm run dev`: dev server (DB at `./data/bizos.db`, created and seeded on first run)
- `npm test`: unit tests (Vitest)
- `npm run build && npm run test:e2e`: Playwright flows and axe, on the standalone server with a throwaway DB
- `npm run typecheck`, `npm run lint`
- `node scripts/start-standalone.mjs [port]`: run the production build locally

---
name: ui-design-system
description: Design tokens, typography, Indian number formatting, and the shared component inventory for Business OS. Use before writing or restyling any screen, component, or style in this repo.
---

# Business OS design system

Speed and simplicity like Vyapar, a clear hierarchy like Zoho Books, and the calm look of Linear. Every screen is built **only** from the tokens and components below. No one-off hex colours, pixel spacing or font sizes in screen code.

## Tokens (defined in `src/app/globals.css`)

| Token | Light | Dark | Use |
|---|---|---|---|
| `--background` | `#F8FAFC` | `#0F1115` | Page |
| `--card` | `#FFFFFF` | `#161920` | Cards, sheets, tables |
| `--border` | `#E2E8F0` | `#262A33` | Dividers, inputs |
| `--foreground` | `#0F172A` | `#E6E8EC` | Body text |
| `--muted-foreground` | `#475569` | `#9BA3AF` | Secondary text (AA on card) |
| `--primary` | `#4F46E5` | `#818CF8` | Primary buttons, focus ring, active nav, links (dark: dark text on buttons) |
| `--income` | `#065F46` | `#34D399` | Income, profit, paid, habit 100% |
| `--expense` | `#BE123C` | `#FB7185` | Expense, unpaid, habit < 50% |
| `--warn` | `#92400E` | `#FBBF24` | Estimates, partial, habit 50–99% |

The text colours are the AA-safe shades of the brand emerald `#10B981`, rose `#EF4444` and amber `#F59E0B`. Use the brand shades only for fills such as progress bars and chart bars.

- **Spacing:** 4px scale only, through Tailwind (`1`=4px, `2`=8px, `3`=12px, `4`=16px, `6`=24px, `8`=32px).
- **Radius:** `rounded-md` (inputs, pills), `rounded-xl` (cards), `rounded-2xl` (sheets), `rounded-full` (FAB, avatars).
- **Shadow:** `shadow-sm` for cards, `shadow-lg` for FAB and sheets. Nothing else.
- **Pills/badges:** background is the semantic colour at 10–15% (`bg-income/10`) with text in the full semantic colour (`text-income`).

## Typography and localisation

- Font: **Inter** (`next/font`). Sizes: `text-xs` (labels), `text-sm` (table/body), `text-base` (inputs: 16px stops iOS zoom), `text-lg`/`text-2xl` (headings, KPI values).
- Every number, amount, percentage and date gets the `.num` class (`tabular-nums`).
- **Money:** always `formatINR(paise)` from `src/lib/money.ts` gives `₹1,25,000.00`. Never format by hand and never store rupees as floats.
- **Dates:** `fmtDate()` from `src/lib/dates.ts` gives `31-Dec-2026`. The financial year runs April to March.

## Component inventory (`src/components/ui/*`)

| Component | Purpose |
|---|---|
| `Button` | Variants `primary`, `secondary`, `ghost`, `danger`. Minimum height 44px |
| `Input`, `Select`, `Textarea` | Label always visible. Min 44px tall, 16px text |
| `MoneyInput` | `inputMode="decimal"`, ₹ prefix, emits paise |
| `Pill` | Coloured badge for Type, Category, Bank and Status (`tone` prop) |
| `KpiCard` | Label, big `.num` value, optional delta |
| `ProgressBar` | Thin bar with red/amber/green from `%` |
| `Sheet` | Bottom sheet on mobile, centred dialog on desktop |
| `EmptyState` | Icon, one sentence and **one** primary action |
| `Toast` (`useToast`) | Feedback and Undo |
| `Segmented` | 2–4 option toggle (Income/Expense, Today/Month/FY) |

If a screen needs something that is not listed, add it to `src/components/ui/` and to this table. Do not build it inline.

## Layout

- **Desktop (≥ 768px):** left sidebar (Dashboard, Ledger, Invoices, Estimates, Reports, Habits, Settings), collapsible to icons. Content max width `max-w-6xl`.
- **Mobile:** sticky bottom nav with 5 slots: Home, Ledger, **+** (raised FAB in the centre, opens quick-add), Invoices, Habits. Settings, Reports and Estimates are reached from the Home header menu. Leave `pb-24` for the nav, and respect `env(safe-area-inset-bottom)`.
- One primary action per screen, top right on desktop and in the thumb zone (bottom) on mobile.
- Internal purchase values are always marked **Internal only** with a lock icon, and collapse on narrow screens.

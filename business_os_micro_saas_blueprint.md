# Business OS & Personal Productivity Web App (Single-File PRD & Architecture)

> **Platform Type:** Responsive **Web App (Desktop + Mobile)** with **PWA (Progressive Web App)** support.  
> **Vision:** An Indian-style, ultra-simple business accounting and personal habit tracking app inspired by **Vyapar** and **Zoho Books**. Hosted on a **Home Server** today, architected to scale into a multi-tenant **Micro-SaaS** tomorrow.

---

## 1. Latest Tech Stack (System + Mobile PWA + Micro-SaaS Ready)

A single **Full-Stack TypeScript Monolith** built for speed, easy maintenance, and one-command Docker deployment.

| Layer | Latest Technology | Why It Fits |
| :--- | :--- | :--- |
| **Framework** | **Next.js 16 (App Router + Turbopack) & React 19** | Unified frontend & API routes, Server Actions for instant form submits, single codebase for desktop and mobile. |
| **Language** | **TypeScript 5.x** | End-to-end type safety across DB, API, and UI. |
| **UI & Styling** | **Tailwind CSS v4 + shadcn/ui (Radix / Base UI)** | Crisp dark/light modes, accessible components, mobile-first layouts. |
| **PWA / Mobile** | **Serwist (`@serwist/next`) + Web App Manifest** | Installs to Android/iOS home screen like a native app with splash screen & bottom navigation. |
| **Database** | **PostgreSQL 17 + Drizzle ORM** | Strict financial integrity, generated columns for live profit math, lightweight & fast migrations. |
| **Auth** | **Better-Auth** | Simple PIN/Passkey/Email login for home server; built-in Organization/Multi-tenant plugin for future SaaS. |
| **Validation** | **Zod v4 + React Hook Form** | Reliable validation for invoices, GST/non-GST items, and daily ledger entries. |
| **PDF & Print** | **`@react-pdf/renderer` + Print CSS (`@media print`)** | Crisp GST/non-GST Indian PDF invoices with custom Header/Footer logos & UPI QR codes. |
| **Charts** | **Recharts / Tremor** | Clean dashboard bar/area charts and habit progress bars. |
| **State / Caching** | **TanStack Query v5** | Optimistic UI updates for instant habit checkbox tapping & fast ledger entry on mobile. |
| **Deployment** | **Docker Compose + Cloudflare Tunnel (`cloudflared`)** | Secure HTTPS access from anywhere on mobile/desktop without opening router ports. |

### Why Web App (PWA) Works Best for Both System & Mobile
* **Single Codebase:** Build once, use on Windows/Mac/Linux browsers and Android/iOS phones.
* **App-Like Mobile Feel:** Tap **Add to Home Screen** on mobile for full-screen launch and quick daily entry.
* **Micro-SaaS Scalability:** Every table includes a `workspace_id` (UUID). On your home server you use 1 workspace; when launching as a SaaS, every signup gets an isolated workspace.

---

## 2. Core Modules & Feature Specifications

### Module 1: Executive Dashboard (`/`)
Real-time overview reflecting data immediately from the Daily Income/Expense Tracker, Invoices, and Habit Tracker.

* **Top KPI Cards (Today / This Month / FY):**
  * Total Income (`₹`) vs Total Expense (`₹`)
  * **Net Cashflow** (`Income - Expense`)
  * **Invoice Profit** (`Selling Value - Purchase Value`)
  * **Pending Payments** (Unpaid / Partial Invoices)
* **Quick Action Bar (Sticky FAB on Mobile):**
  * `+ Income / Expense` (1-tap modal)
  * `+ New Invoice`
  * `+ New Estimate`
* **Live Widgets:**
  * Recent 5 Transactions (synced from Module 2)
  * Monthly Cashflow Chart
  * **Today's Habit Score %** (synced from Module 6)

---

### Module 2: Daily Income & Expense Tracker (`/transactions`)
*Directly modeled after your spreadsheet reference for 5-second daily entry on mobile or desktop.*

| Column | Format / Behavior |
| :--- | :--- |
| **1. Date** | `DD-MMM-YYYY` (defaults to Today) |
| **2. Description** | Text input with autocomplete from previous descriptions |
| **3. Category** | Color-coded badge dropdown (`Service Income`, `Food/Restaurant`, `Product Purchase`, `Travel`, `Rent`, etc.) |
| **4. Income VS Expense** | Toggle Pill: `Income` (Green) \| `Expense` (Red) |
| **5. Amount** | `₹` formatted in `en-IN` (`1,00,000.00`). Opens numeric keypad on mobile. |
| **6. Bank From** | Color-coded pill (`UPI`, `HDFC`, `ICICI`, `Cash`, etc.) |

* **UX Features:**
  * **Inline Quick-Add Row** pinned at the top (desktop) or bottom sheet (mobile).
  * Instant filters by Date, Category, Type, and Bank Mode.
  * Sticky footer showing Total Income, Total Expense, and Net Balance.
  * **Auto-reflects on the Dashboard** immediately on save.

---

### Module 3: Estimates / Quotations (`/estimates`)
*Completely separate from your financial reports and dashboard revenue until you explicitly convert it.*

* Same user-friendly item builder as Invoices.
* **Statuses:** `Draft`, `Sent`, `Approved`, `Rejected`, `Converted`.
* **1-Click Convert:** **"Convert to Invoice"** button copies the estimate into a live Invoice. Unconverted estimates never pollute your profit or revenue totals.

---

### Module 4: Smart Invoice & Profit Calculator (`/invoices`)
*Vyapar / Zoho Books simplicity with **same-page Purchase vs. Selling Profit Tracking**.*

#### Single-Page Invoice Builder
1. **Client Details:** Quick search or inline add for Client Name, Phone, Address, optional GSTIN.
2. **Mixed Line Items Table:**
   * Toggle per row: **`[ Service ]`** or **`[ Product ]`**
   * **Service Item:** Description | Qty | Selling Price (`₹`) | Total (`₹`)
   * **Product Item (Dual Value on Same Page):**
     * Item Name | Qty
     * **Purchase Value (`₹`)** *(Internal only — NEVER shown on client PDF)*
     * **Selling Value (`₹`)** *(Printed on client PDF)*
     * **Auto Line Profit (`₹`):** `(Selling - Purchase) × Qty`
3. **Live Internal Profit Summary (Hidden from PDF):**
   * `Client Invoice Total:` **₹15,000**
   * `Your Purchase Cost:` **₹9,500**
   * `Net Invoice Profit:` **₹5,500 (36.6%)**
4. **Payment Sync & Sharing:**
   * Status: `Unpaid` / `Partial` / `Paid`.
   * Marking **Paid** optionally auto-creates a linked `INCOME` entry in Module 2.
   * **Download PDF** or **Share via WhatsApp**.

#### Profit Reports (`/reports`)
* Item-wise Profit Report (Product vs Service margins)
* Client-wise Profitability Report
* Monthly P&L Summary (Cashflow vs Invoice Profit)

---

### Module 5: Business Settings & Branding (`/settings`)
* **Business Profile:** Name, Tagline, Address, Phone, Email, PAN, optional GSTIN.
* **Branding for Invoices & Estimates:**
  * Upload **Header Logo**
  * Upload **Footer Logo / Authorized Signature Stamp**
  * Upload **UPI QR Code** (auto-embedded on invoice PDFs)
  * Default Bank Details & Terms & Conditions
* **Master Lists:** Customize Categories, Bank Modes (`UPI`, `Cash`, etc.), Invoice Prefix (`INV-2026-`), Estimate Prefix (`EST-2026-`).

---

### Module 6: Yearly Goals & Habit Tracker (`/habits`)
*Directly modeled after your mobile spreadsheet habit tracker reference.*

* **Fixed Header Row:**
  * Columns `A–E` (Customizable): **Emoji / Icon** per daily habit (e.g., 🧿 Focus, 🤖 Build/AI, 🩸 Health, 🔮 Mindset, 🇯🇵 Skill)
  * Column `F`: **`%`** (Daily Completion %)
  * Column `G`: **`Confident` / Progress Bar** (Red `< 50%`, Amber `50–80%`, Green `100%`)
  * Column `H`: **`LIFE!`** (Timeline label)
* **Pinned Summary Rows:**
  * **Yearly Totals Row (e.g. `2026`):** Total checkmarks per habit + Yearly `%` + Thin progress bar.
  * **Monthly Totals Row (e.g. `JANUARY`):** Total checkmarks per habit + Monthly `%` + Progress bar.
* **Daily Grid Rows:** `Jan/01/Thu`, `Jan/02/Fri`, ... with large, thumb-friendly checkboxes.
* **Yearly Goals Card:** High-level targets (e.g. Annual Revenue, Profit Goal, Habit Consistency) synced with Dashboard and Habit totals.

---

## 3. Claude Skill: UI/UX Design System Prompt

Save this as `CLAUDE.md` or `.claude/skills/ui-ux.md` so AI consistently builds clean, Indian-style mobile & desktop UI.

```markdown
# Role: Principal UI/UX Designer & Frontend Engineer (Indian SMB & Productivity)

Rules for every screen you design or code:

1. Aesthetic & Inspiration:
   - Combine the speed and simplicity of **Vyapar** with the clean hierarchy of **Zoho Books** and **Linear**.
   - Support **Dark Mode** (bg `#0F1115`, cards `#161920`) and **Light Mode** (bg `#F8FAFC`, cards `#FFFFFF`).

2. Typography & Indian Localization:
   - Use `Inter` or `Plus Jakarta Sans`.
   - Always apply `tabular-nums` to all currency, percentages, and dates.
   - Format currency using `en-IN` locale (`₹1,25,000.00`).

3. Color Semantics:
   - Primary Accent: Indigo (`#4F46E5`)
   - Income / Profit / 100% Habit: Emerald (`#10B981`)
   - Expense / Unpaid / Low Habit (<50%): Rose (`#EF4444`)
   - Estimates / Partial: Amber (`#F59E0B`)
   - Category & Bank Pills: Soft 10% tint background with crisp high-contrast text.

4. Desktop + Mobile Ergonomics:
   - Minimum touch target of `44×44px` on all buttons, inputs, and habit checkboxes.
   - Desktop: Collapsible left sidebar (`Dashboard`, `Ledger`, `Estimates`, `Invoices`, `Reports`, `Habits`, `Settings`).
   - Mobile: Sticky bottom navigation bar + floating `+` quick-add button.
   - Keep internal Purchase Value clearly tagged ("Internal Only") and collapsible on narrow mobile screens.

5. Instant Feedback:
   - Use optimistic UI updates for habit checkboxes and daily ledger entries.
   - Show crisp toast notifications (e.g., "Invoice saved • Profit ₹5,500").
```

---

## 4. Database Schema (PostgreSQL 17)

```sql
-- Multi-tenant readiness
CREATE TABLE workspaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  currency TEXT DEFAULT 'INR',
  settings JSONB, -- Header logo, Footer logo, UPI QR, GSTIN, Bank details, Terms
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Module 2: Daily Income & Expense Tracker
CREATE TABLE transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  tx_date DATE NOT NULL DEFAULT CURRENT_DATE,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  type TEXT CHECK (type IN ('INCOME', 'EXPENSE')) NOT NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  bank_mode TEXT NOT NULL,
  linked_invoice_id UUID NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Module 3 & 4: Estimates & Invoices
CREATE TABLE documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  doc_type TEXT CHECK (doc_type IN ('ESTIMATE', 'INVOICE')) NOT NULL,
  doc_number TEXT NOT NULL,
  client_name TEXT NOT NULL,
  client_phone TEXT,
  doc_date DATE NOT NULL DEFAULT CURRENT_DATE,
  status TEXT DEFAULT 'UNPAID', -- DRAFT, SENT, APPROVED, CONVERTED, UNPAID, PARTIAL, PAID
  total_selling NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_purchase NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_profit NUMERIC(12, 2) GENERATED ALWAYS AS (total_selling - total_purchase) STORED,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE document_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  item_type TEXT CHECK (item_type IN ('SERVICE', 'PRODUCT')) NOT NULL,
  description TEXT NOT NULL,
  qty NUMERIC(10, 2) NOT NULL DEFAULT 1,
  purchase_rate NUMERIC(12, 2) NOT NULL DEFAULT 0, -- Internal only (hidden from PDF)
  selling_rate NUMERIC(12, 2) NOT NULL
);

-- Module 6: Yearly Goals & Habit Tracker
CREATE TABLE habits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  icon TEXT NOT NULL,
  label TEXT NOT NULL,
  sort_order INT DEFAULT 0,
  is_active BOOLEAN DEFAULT TRUE
);

CREATE TABLE habit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  habit_id UUID NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
  log_date DATE NOT NULL,
  completed BOOLEAN DEFAULT FALSE,
  UNIQUE(habit_id, log_date)
);
```

---

## 5. Home Server Deployment (`docker-compose.yml`)

```yaml
services:
  db:
    image: postgres:17-alpine
    container_name: bizos_db
    restart: unless-stopped
    environment:
      POSTGRES_USER: bizos
      POSTGRES_PASSWORD: change_this_secure_password
      POSTGRES_DB: bizos_prod
    volumes:
      - ./pgdata:/var/lib/postgresql/data

  app:
    build: .
    container_name: bizos_app
    restart: unless-stopped
    ports:
      - "3000:3000"
    environment:
      DATABASE_URL: postgresql://bizos:change_this_secure_password@db:5432/bizos_prod
      BETTER_AUTH_SECRET: generate_a_random_32_char_secret
    depends_on:
      - db
    volumes:
      - ./uploads:/app/public/uploads # Header/Footer logos & UPI QR
```

* **Mobile Access Anywhere:** Run **Cloudflare Tunnel (`cloudflared`)** on your home server and map a custom domain (e.g., `app.yourdomain.in`) to `http://localhost:3000` for free HTTPS and zero open router ports.

---

## 6. Build Roadmap

1. **Phase 1 — Foundation:** Next.js 16 + Drizzle + PostgreSQL 17, Auth, Settings (Logo/UPI QR upload), and **Module 2 (Daily Income & Expense Tracker)**.
2. **Phase 2 — Billing Engine:** **Module 4 (Invoice + Dual Purchase/Selling Profit Calculator)**, PDF export, and **Module 3 (Estimates)** with 1-click conversion.
3. **Phase 3 — Habit OS & Dashboard:** **Module 6 (Yearly Emoji Habit Tracker)** and live KPI widgets on **Module 1 (Dashboard)**.
4. **Phase 4 — Mobile PWA & Launch:** Configure Serwist manifest, deploy with `docker compose up -d`, and connect Cloudflare Tunnel.
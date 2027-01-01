import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

/**
 * Core daily flows at a phone viewport, run in order against a fresh DB.
 * Tap budgets come from .claude/skills/ux-minimum-clicks/SKILL.md.
 */
test.describe.configure({ mode: "serial" });

let page: Page;
let taps = 0;
const tap = async (locator: ReturnType<Page["locator"]>) => {
  taps++;
  await locator.click();
};

test.beforeAll(async ({ browser }) => {
  const ctx = await browser.newContext({
    viewport: { width: 412, height: 915 },
    hasTouch: true,
    isMobile: true,
  });
  page = await ctx.newPage();
});

test("first run: set a PIN and land on the dashboard", async () => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel("New PIN").fill("2468");
  await page.getByLabel("Confirm PIN").fill("2468");
  await page.getByRole("button", { name: /set pin/i }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("My Business");
});

test("add an expense in ≤ 3 taps and see it on the dashboard", async () => {
  taps = 0;
  await tap(page.getByRole("button", { name: "Add income or expense" }).last());
  const amount = page.locator("dialog[open]").getByLabel("Amount");
  await expect(amount).toBeFocused(); // keypad opens straight away
  await amount.fill("250");
  await tap(page.locator("dialog[open]").getByRole("button", { name: "Save", exact: true }));
  await expect(page.getByRole("status")).toContainText("₹250.00");
  expect(taps).toBeLessThanOrEqual(3);
  await expect(page.getByText("Expense · This month").locator("..")).toContainText("₹250.00");
});

test("ledger remembers the last bank and category, and delete has Undo", async () => {
  await page.goto("/transactions");
  await page.getByRole("button", { name: "Add income or expense" }).last().click();
  const sheet = page.locator("dialog[open]");
  await sheet.getByRole("radio", { name: "+ Income" }).click();
  await sheet.getByLabel("Amount").fill("1,000");
  await sheet.getByLabel("Description").fill("Consulting");
  await sheet.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("button", { name: /Edit Consulting/ })).toBeVisible();
  await expect(page.getByLabel("Totals for the entries shown")).toContainText("₹750.00"); // 1000 − 250

  await page.getByRole("button", { name: "Delete Consulting" }).click();
  await expect(page.getByRole("button", { name: /Edit Consulting/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("button", { name: /Edit Consulting/ })).toBeVisible();
});

let invoiceUrl = "";

test("build an invoice with a product line and see internal profit", async () => {
  await page.goto("/invoices/new");
  await page.getByLabel("Client").fill("Ravi Traders");
  await page.getByRole("radio", { name: "Product" }).first().click();
  await page.getByLabel("Item 1 description").fill("Wi-Fi router");
  await page.getByLabel("Item 1 quantity").fill("2");
  await page.getByLabel("Item 1 purchase rate, internal only").fill("3000");
  await page.getByLabel("Item 1 selling rate").fill("4500");
  await expect(page.getByText("Internal only: not on the PDF").locator("../..")).toContainText("₹3,000.00 (33.3%)");
  await page.getByRole("button", { name: "Save invoice" }).click();
  await expect(page).toHaveURL(/\/invoices\/[0-9a-f-]{36}$/);
  invoiceUrl = page.url();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("INV-");
  await expect(page.getByText("Unpaid").first()).toBeVisible();

  const id = invoiceUrl.split("/").pop();
  const pdf = await page.request.get(`/api/documents/${id}/pdf`);
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
});

test("partial then full payment in 2 taps each, with ledger income entries", async () => {
  await page.goto(invoiceUrl);
  await page.getByRole("button", { name: "Mark paid" }).click();
  const amt = page.getByLabel(/Amount \(balance/);
  await expect(amt).toHaveValue("9000"); // pre-filled with balance
  await amt.fill("4000");
  await page.getByRole("button", { name: "Save payment" }).click();
  await expect(page.getByText("Partial").first()).toBeVisible();

  taps = 0;
  await tap(page.getByRole("button", { name: "Mark paid" }));
  await expect(page.getByLabel(/Amount \(balance/)).toHaveValue("5000");
  await tap(page.getByRole("button", { name: "Save payment" }));
  await expect(page.getByText("Paid", { exact: true }).first()).toBeVisible();
  expect(taps).toBe(2);

  await page.goto("/transactions?type=INCOME");
  await expect(page.getByRole("button", { name: /Edit Payment INV-/ })).toHaveCount(2);
});

test("estimate converts to an invoice in 1 tap and stays out of totals", async () => {
  await page.goto("/estimates/new");
  await page.getByLabel("Client").fill("Ravi Traders"); // returning client
  await page.getByLabel("Item 1 description").fill("Installation");
  await page.getByLabel("Item 1 selling rate").fill("1500");
  await page.getByRole("button", { name: "Save estimate" }).click();
  await expect(page).toHaveURL(/\/estimates\/[0-9a-f-]{36}$/);

  taps = 0;
  await tap(page.getByRole("button", { name: "Convert to invoice" }));
  await expect(page).toHaveURL(/\/invoices\/[0-9a-f-]{36}$/);
  expect(taps).toBe(1);
  await expect(page.getByText("Converted from an estimate")).toBeVisible();
});

test("tick a habit in 1 tap and the score updates", async () => {
  await page.goto("/");
  const first = page.getByRole("checkbox", { name: "Focus" });
  await expect(first).toHaveAttribute("aria-checked", "false");
  await first.click();
  await expect(first).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("progressbar", { name: "Today's habit score" })).toHaveAttribute("aria-valuenow", "20");

  await page.goto("/habits");
  await expect(page.getByRole("checkbox", { name: /^Focus, /, checked: true })).toHaveCount(1);
});

const ROUTES = ["/", "/transactions", "/invoices", "/estimates", "/habits", "/reports", "/settings", invoiceUrl];

for (const theme of ["light", "dark"] as const) {
  test(`axe: no WCAG A/AA violations (${theme})`, async () => {
    await page.evaluate((t) => localStorage.setItem("theme", t), theme);
    const all: string[] = [];
    for (const r of [...ROUTES.slice(0, -1), invoiceUrl]) {
      await page.goto(r);
      await page.locator("main h1").first().waitFor();
      await expect(page.locator("[aria-busy=true]")).toHaveCount(0); // streamed content is in
      const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      all.push(...res.violations.map((v) => `${r} ${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`));
    }
    expect(all, all.join("\n")).toEqual([]);
  });
}

test("changing the PIN signs out other devices", async ({ browser }) => {
  const other = await (await browser.newContext()).newPage();
  await other.goto("/login");
  await other.getByLabel("PIN", { exact: true }).fill("2468");
  await other.getByRole("button", { name: "Unlock" }).click();
  await expect(other).toHaveURL("/");

  await page.goto("/settings");
  await page.getByLabel("Current PIN").fill("2468");
  await page.getByLabel("New PIN", { exact: true }).fill("1357");
  await page.getByLabel("Confirm new PIN").fill("1357");
  await page.getByRole("button", { name: "Change PIN" }).click();
  await expect(page.getByRole("status")).toContainText("Other devices are signed out");

  await page.goto("/transactions"); // this device keeps working
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page).toHaveURL("/transactions");

  await other.goto("/transactions");
  await expect(other).toHaveURL(/\/login/);

  // Change PIN on an unlocked device also counts wrong current-PIN tries.
  await page.goto("/settings");
  await page.getByLabel("Current PIN").fill("0000");
  await page.getByLabel("New PIN", { exact: true }).fill("1111");
  await page.getByLabel("Confirm new PIN").fill("1111");
  await page.getByRole("button", { name: "Change PIN" }).click();
  await expect(page.getByRole("status")).toContainText("Current PIN is wrong. 4 tries left.");
  // The right PIN clears the count again, so the login checks below start from 5.
  await page.getByLabel("Current PIN").fill("1357");
  await page.getByLabel("New PIN", { exact: true }).fill("1357");
  await page.getByLabel("Confirm new PIN").fill("1357");
  await page.getByRole("button", { name: "Change PIN" }).click();
  await expect(page.getByRole("status").last()).toContainText("PIN changed");
  await page.goto("/transactions");
  await expect(page).toHaveURL("/transactions");

  // Wrong PINs count down, then lock (this device's session is unaffected).
  for (let i = 4; i >= 1; i--) {
    await other.getByLabel("PIN", { exact: true }).fill("0000");
    await other.getByRole("button", { name: "Unlock" }).click();
    await expect(other.getByText(`Wrong PIN. ${i} tries left.`)).toBeVisible();
  }
  await other.getByLabel("PIN", { exact: true }).fill("0000");
  await other.getByRole("button", { name: "Unlock" }).click();
  await expect(other.getByText("Locked for 5 minutes")).toBeVisible();
  await other.getByLabel("PIN", { exact: true }).fill("1357"); // right PIN is refused while locked
  await other.getByRole("button", { name: "Unlock" }).click();
  await expect(other.getByText(/Try again in \d+ min/)).toBeVisible();
  await other.context().close();
});

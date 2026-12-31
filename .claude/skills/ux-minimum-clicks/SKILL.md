---
name: ux-minimum-clicks
description: Hard minimum-click UX rules and tap budgets for Business OS. Use when designing or building any flow, form, table, or navigation in this repo, and when reviewing a screen before calling it done.
---

# Minimum-click UX rules

The app is used several times a day on a phone. Every extra tap is friction. These rules are **requirements**, and the e2e tests assert the tap budgets.

## Tap budgets (counted after the app is open)

| Task | Budget | How |
|---|---|---|
| Add an expense | **≤ 3** | FAB → type amount → Save. Type, date, bank and category are pre-filled |
| Add income | ≤ 4 | FAB → Income toggle → amount → Save |
| Tick a habit | **1** | Tap the cell (on Habits or the Dashboard card) |
| New invoice, returning client | ≤ 6 | New → pick client → pick item (rates auto-fill) → Save |
| Mark invoice paid | **2** | "Mark paid" → confirm amount (pre-filled with balance). Creates the INCOME entry |
| Convert estimate → invoice | **1** | "Convert to invoice" |
| Undo a delete | 1 | "Undo" in the toast |

If a design goes over budget, change the design. Do not change the budget.

## Smart defaults

- Date = today. Type = Expense. Bank = the last one used. Category = the last one used, then re-suggested from the description (matched against earlier entries with the same description).
- The **amount field gets focus first** and opens the numeric keypad (`inputMode="decimal"`).
- New documents get their next number automatically (`INV-2026-0007`).
- Payment amount = the balance due.

## Autocomplete everywhere

- Ledger descriptions, client names and invoice item names autocomplete from history.
- Picking a past item fills in its type, last purchase rate and last selling rate.
- Picking a client fills in phone, address and GSTIN.

## No confirm dialogs: Undo instead

- Delete runs at once, and a toast shows **Undo** for 5 s. No "Are you sure?" pop-ups.

## Keyboard (desktop)

`N` new ledger entry · `I` new invoice · `E` new estimate · `/` focus search · `Ctrl+Enter` save · `Esc` close sheet. Ignore single-key shortcuts while typing in a field.

## Interaction rules

- Tap a row to edit it in the same pre-filled sheet used for adding. On desktop, the ledger also has a one-line inline add row (amount → Tab → description → Enter).
- Filters live in the URL (`?type=EXPENSE&month=2026-12`), so the back button and bookmarks work.
- Optimistic updates for ledger entries and habit ticks. Roll back with a toast on error.
- No full page reloads. Use Server Actions and `revalidatePath`.
- Every empty state offers its next action as one button ("Add your first expense").
- After a save, keep the sheet open for the next entry only when adding in bulk ("Save & add another"). Otherwise close it and show the toast, e.g. "Saved • Food ₹250".

---
name: a11y-check
description: Accessibility checklist (WCAG 2.1 AA) for Business OS screens. Run through it before calling any screen or component done, and when reviewing UI changes in this repo.
---

# Accessibility check

A screen is not done until every item passes in **both light and dark themes**. The automated part runs with `npm run test:e2e` (axe on every route). The manual part is below.

## Contrast
- [ ] Body text ≥ 4.5:1 and large text (≥ 24px, or 19px bold) ≥ 3:1 against its background.
- [ ] Pill text against its 10–15% tint background ≥ 4.5:1. Use the semantic text tokens (`text-income` etc.), never the brand fill shades.
- [ ] Input borders, focus rings and icons that carry meaning ≥ 3:1.

## Keyboard
- [ ] Every action can be reached with Tab, in a logical order, and works with Enter/Space.
- [ ] A visible focus ring (`focus-visible:ring-2 ring-primary`) on every interactive element. Never `outline-none` without a replacement.
- [ ] Sheets trap focus, close on `Esc`, and give focus back to the element that opened them.

## Screen readers
- [ ] Icon-only buttons have an `aria-label` ("Add entry", "Delete").
- [ ] Habit cells are `role="checkbox"` with `aria-checked` and a label such as "Health, 02 Jan".
- [ ] Each form field has a `<label>`. Errors are linked with `aria-describedby` and `aria-invalid`.
- [ ] Toasts are announced (`role="status"` / `aria-live="polite"`).
- [ ] One `<h1>` per page. `<main>`, `<nav>` and landmarks are present. Tables use `<th scope>`.

## Touch and motion
- [ ] Touch targets are ≥ 44×44px, with ≥ 8px between neighbours.
- [ ] Colour is never the only signal: income/expense also show `+`/`−` and a label, and status pills show text.
- [ ] Animations are turned off under `prefers-reduced-motion: reduce`.
- [ ] Inputs are ≥ 16px so iOS does not zoom. The page works at 200% zoom and at 320px width.

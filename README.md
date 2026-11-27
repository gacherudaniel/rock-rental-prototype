# ROCK Rental — clickable prototype

Clickable front-end demo of a multi-property rental management system (React + TypeScript + Vite).

[![Deploy](https://github.com/gacherudaniel/rock-rental-prototype/actions/workflows/deploy.yml/badge.svg)](https://github.com/gacherudaniel/rock-rental-prototype/actions/workflows/deploy.yml)

**Live demo:** https://gacherudaniel.github.io/rock-rental-prototype/

> Front-end-only prototype: there is no backend. All data is mock data stored in your browser's `localStorage`, so your changes stay on your device. Use the **Demo** button → **Reset demo data** to restore the seed data.

### Run locally

```bash
npm ci          # install exact dependencies from package-lock.json
npm run dev     # http://localhost:5173
npm test        # Vitest unit and flow tests
npm run build   # type-check + production build to dist/
```

Every push to `main` runs the type check, tests and build in GitHub Actions and deploys `dist/` to GitHub Pages.

---

A front-end-only prototype of the ROCK Rental Management Platform for **ROCK Apartments** (Nairobi, 31 units). It has a **web app** (landlord, caretaker, platform admin) and a **mobile app** (tenant, caretaker, landlord, shown in a phone frame on desktop and full screen on a phone). There is no backend: all data is mock data in a Zustand store, saved to `localStorage`, so flows work end to end and survive a refresh.

Today in the demo is **03/12/2026 10:00 EAT**. Time only moves when you use Time travel.

## Run it

```bash
npm install && npm run dev      # http://localhost:5173
npm test                        # Vitest: domain functions, seed checks, end-to-end store flows
npm run build                   # type-check + production build to dist/
```

Node 18 or later. Routes use hash routing (`/#/`, `/#/web/...`, `/#/m/...`) so the build runs from any static folder.

## Demo controls

The dark **Demo** button (bottom left, every screen) lets you:

- switch role and app (tenant, caretaker or landlord on mobile; landlord, caretaker or admin on web) without logging in again
- pick which tenant the tenant app shows (default James Kamau, A12)
- **Go offline / online** (affects the mobile caretaker and tenant)
- **Time travel**: +5 hours, +3 days, jump to 01/01/2027 (invoice run), jump to 06/01/2027 (overdue notices and monthly summary)
- **Show SMS outbox**: every SMS the system "sent", with a 160-character count
- **Reset demo data** back to the seed

Login (mobile): any 6-digit code works (hint shows `123456`). Landlord PIN is **1234**, or tap "Use fingerprint". Financial actions ask for the PIN once every 10 minutes.

## Demo script (10 steps, matches the acceptance checklist)

1. **Launcher.** Open `/`. Choose *Mobile app* → *Tenant*. Log in (Send code → 123456 → Continue → I understand). Point out the Demo button.
2. **Tenant pays.** Home shows **KES 9,200** due and *KES 9,000 awaiting landlord confirmation*. Tap **Pay** → copy Paybill 123456, Account A12 and the amount → **I have paid** → *Use example SMS → Valid payment* → **Read message** → review → **Submit payment**. The *Received* screen appears; back on Home the balance is still KES 9,200.
3. **Bad messages.** Pay again: the *Duplicate* example is blocked ("This transaction code has already been submitted (A12 on 03/12/2026)."); *Wrong account* shows the amber A21 warning; *Unreadable message* falls back to manual entry.
4. **Landlord verifies.** Demo → *Landlord · web* → **Verification queue**. Select James's SL3XK7QW2D row, press **V**, enter PIN 1234, tick "I have seen this payment on the Family Bank statement", **Verify payment**. The allocation preview (Dec garbage 200, Dec rent 8,800) becomes the receipt. Verify the KES 200 too; the A12 tile turns green and the KPIs change. Do the same on *Landlord · mobile → Verify*. Switch to *Tenant · mobile*: balance KES 0 and **View receipt** shows RCT-ROCK-2026-xxxxx.
5. **Reject and reverse.** On mobile Verify, open Tom Ouma (B4, *Account mismatch*) → **Reject** → reason. Tom's notifications show why. On web, *Units and tenants* → A12 → Payments → **Reverse** with a reason: the receipt stays with a red *Reversed* badge, a contra entry appears and the balance comes back.
6. **New tenant.** *Caretaker · mobile* → Today → **Register tenant** for **A7**, moving in 18/12/2026: the preview reads "Deposit KES 9,000 + prorated rent KES 4,065 (18–31 Dec)". It shows *Pending landlord approval*. *Landlord · web* → **Approvals** → **Approve**: a move-in invoice of KES 13,065 is created.
7. **Offline reading.** *Caretaker · mobile*, Demo → Go offline. Readings → **A20** → type a reading → *Save offline*. Today shows "Offline · 2 items waiting to sync" (one is an older note). Go online: items sync one by one, and *Needs attention* says "Issue #ROCK-0042 was already closed by the landlord. Your note was kept." Set tenant persona to *A20 · Faith Achieng*, open *Tenant · mobile → More → Water reading* → **Dispute**. *Landlord · web → Approvals → Correct* with a reason.
8. **Urgent issue.** Persona back to James. *Tenant · mobile → Issues → Report*: Water, Urgent, a description, optional photos → Submit. Demo → **+5 hours**: "Escalated to landlord: A12". *Caretaker · mobile* → the issue → **Mark resolved** (note). Tenant → *Is it fixed?* → **Reopen** (note). Caretaker resolves again; tenant taps **Yes, it's fixed**.
9. **Month end.** Demo → **Jump to 1 January 2027**: January invoices are created and the push toast mentions *A2's KES 1,500 credit applied*. **Jump to 6 January 2027**: overdue SMS go out and a preview opens with the tenant SMS and the landlord email summary. **Show SMS outbox** lists them.
10. **Guard rails.** *Caretaker · web* and *Caretaker · mobile*: no Verify, no Record payment, no money totals, ID numbers shown as `•••• 5678`, payments view-only with a lock. Nowhere in the app is there a delete button on an invoice, payment or receipt. Export Excel on Units, Billing or Reports downloads a real `.xlsx` whose totals match the screen.

## Structure

```
src/
  app/         App (routes), Launcher
  mobile/      MobileApp (phone frame, guards), shell, auth, tenant, caretaker, landlord, common (issues, notifications)
  web/         WebApp (layout, sidebar, top bar), landlordPages, morePages, adminPages
  components/  ui/ (shadcn-style Button, Card, Dialog, Sheet, Tabs, DataTable, Badge, Input, Select, Tooltip, DropdownMenu, Skeleton),
               domain-ui (StatusChip, MoneyText, KpiCard, UnitGrid, Timeline…), finance (verify, receipt, statement…),
               landlord-shared (unit detail, end tenancy, approvals), dialogs (PIN, confirm, print preview), demo (Demo button, SMS outbox)
  domain/      types, format, mpesa (parseMpesaSms, normaliseRef, duplicates), proration, allocation, ledger (balance), kpis, sla + tests
  mock/        seed.ts, store.ts (Zustand + persist + reset), demoClock.ts (scheduled jobs), selectors, ops
  lib/         excel (SheetJS), utils
  strings.ts   all UI copy, ready for Kiswahili
```

Money is integer cents everywhere and formatted only at render (`fmtKES`). Times are stored as UTC ISO strings and always shown in Nairobi time (UTC+3) regardless of the browser's zone. Date and time inputs use DD/MM/YYYY and 24-hour HH:MM regardless of browser locale.

## Verification done

- `npm test`: 34 tests pass (23 domain, 6 seed checks, 5 end-to-end store flows).
- Every step above was driven in headless Chrome with Playwright; no console errors.
- Lighthouse accessibility: 1.00 on mobile login, web units, issues board and verification queue; 0.98 on the dashboard.
- At 360 px width and 130% font size the tenant screens have no horizontal scroll.

## Assumptions

- **Readings and the December bill.** 24 of 28 occupied units had December water billed on the 1 Dec invoice. A12 and A15 are *pending tenant*, and A20 and B5 have *not been read yet*. Their water is added to the December invoice as a new line when the reading is accepted (append-only, the issued lines are not changed). From the 24th of a month, readings belong to the next month's bill.
- **James's example payment.** The seed already holds James's KES 9,000 (SL3XK7QW2D) awaiting verification, so the *valid* example SMS is a second payment of **KES 200** (SL4NB8RT5K) for the rest of his December bill. The *duplicate* example reuses SL3XK7QW2D.
- **Unit status.** *Paid* = this month's bill settled and no older arrears; *Overdue* = older arrears or past the grace day; a unit with any submitted payment shows *Awaiting verification*. Reserved (A19) and pending (B3) units show grey with their own label.
- **Collected / KPIs.** One function, `kpis()`, settles verified payments and credits oldest bill first; *Collected* for a month is the part of that month's invoice lines that is settled. Deposits are excluded from KPIs. Jan–May 2026 collection rates are seeded history from "the previous system".
- **Reversal.** The original payment stays verified with a *Reversed* badge and a contra charge is added, so balance = charges + contra − credits − payments.
- **Approval.** An approved tenancy is *Reserved* until its move-in date, then *Active*. The move-in invoice is deposit + prorated rent. Existing tenants' deposits are assumed paid before June 2026.
- **Offline conflict.** Going offline the first time places one older caretaker note on #ROCK-0042 in the outbox, so the conflict can be shown on sync.
- **Escalation** applies to any issue not resolved within its SLA (4 h urgent water/security, 48 h otherwise), including ones in progress.
- **Jumping several weeks** runs every job in between (for example the 6 December overdue notices when jumping to 1 January); only the last job's summary preview pops up.
- **Water rate** is applied at KES 150/m³; garbage KES 200. SMS cost is shown at KES 1 each. Late penalties are off.
- **Calls and sharing** use `tel:` links and the Web Share API, falling back to copying text. *Download PDF* opens a print-styled preview and the browser's print dialog (Save as PDF).
- **Dependencies.** `xlsx` is the npm 0.18.5 build (the SheetJS CDN build was blocked in the build environment). It has known advisories for *parsing* untrusted files; the prototype only *writes* files. Swap to the SheetJS CDN package for production.

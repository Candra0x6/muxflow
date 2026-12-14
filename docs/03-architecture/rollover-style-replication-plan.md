# 12 — Rollover (Arche Blueprint) 100% Style Replication & Dual-Flow Plan

> **Style Baseline:** Arche Editorial Swiss-Blueprint Design System (`#f5f5f5` / `#0700ff` / `Instrument Serif` + `Geist Mono`)  
> **Objective:** Replicate **100%** of Rollover's editorial Swiss-architectural visual system (`Arche` landing + `(app)` blueprint UI) onto **MuxFlow**, while preserving **100%** of MuxFlow's **Two-Sided Stripe User Flow** (Business Reference App + Developer Infrastructure + 3-Column Interactive API Docs + Persistent Bottom `Workbench (~)` Drawer + ESP32 OLED/E-Ink Simulator + Live Stellar Testnet Protocol 30 / Blend V2 APIs).

---

## 1. Visual DNA Copied 100% from Rollover

| Design Layer | Exact Rollover Token / Class | MuxFlow Application |
| :--- | :--- | :--- |
| **Typography** | `Instrument Serif` (display `110px` H1, `75px` H2, `64px` App PageHead, `34px` Panel H2, italic quote) + `Geist Mono` (`.arche-mono`, OpenType `blwf/cv09/cv03/cv04/cv11`) + `Geist` | Identical font stack via `next/font/google` in `layout.tsx` |
| **Ground & Ink** | `#f5f5f5` (`bg-arche-bg`), `#000000` (`text-black`), `rgb(0 0 0 / 0.62)` (`text-app-muted`), `rgb(0 0 0 / 0.5)` (`text-app-faint`), `#111111` (dark code/terminal panels) | Identical ground, ink, and dark code surfaces |
| **Primary Blueprint Accent** | `#0700ff` (`--arche-accent` / `bg-arche-accent` / `text-arche-accent`) + `rgb(7 0 255 / 0.4)` (`--arche-line`) + `rgb(7 0 255 / 0.05)` (`bg-app-wash`) | Active links, Live Blend V2 pulsing dot, primary hover fill, dashed rails & corner crosshairs |
| **Semantic Status Colors** | `#0700ff` (`live` / `accent` / `solid`), `#ff5b1f` / `#b8400f` (`expired` / MockVault Testnet Fallback / Pending), `#d4141f` (`alert` / Tamper / Error), `#059669` (POS emerald paid flash) | Native Rollover `<Badge>` tones + POS settlement confirmation |
| **Architectural Framing** | `.arche-rails` (1440px vertical dashed cobalt rails), `<Square />` (dashed cobalt box + 4 corner `.arche-x` crosshairs rotating `45deg` on hover), `<Cross />` active nav marker | Every landing section, every `<Panel>`, secondary `<Button>`, and modal/drawer frame |
| **Motion & Scroll** | `lenis@^1.3.30` (`SmoothScroll` on landing), `motion@^13.5.1` (`TextReveal` blur-in, `Reveal` rise, `LoadFade`, `Accordion`), `.arche-roll` kinetic dual-label buttons with `--spring-04/06/08` | 100% preserved on Landing Page & App CTAs |
| **Halftone Editorial Assets** | Stored in `apps/web/public/ref-assets/` | Zero broken images; 100% faithful halftone sculptural atmosphere |

---

## 2. Route Map (Landing + `(app)` Two-Sided Blueprint Shell)

```text
apps/web/src/app/
├── page.tsx                            # Monumental Rollover Arche Landing Page (MuxFlow copy + live Testnet stats)
├── compat/page.tsx                     # 307 Redirect -> /developers/w-compat
├── api/**                              # 100% UNCHANGED hardened live Testnet APIs (7 route groups)
└── (app)/
    ├── layout.tsx                      # Rollover (app) Blueprint Shell: AppNav (2-sided Business | Developers) + LedgerPill + ⌘K + Workbench (~) + AppFooter
    ├── dashboard/page.tsx              # Business: Home Overview (64px Instrument Serif PageHead + 4 <Panel><Stat> KPIs + Recent Settlements <Table>)
    ├── balances/page.tsx               # Business: Balances & Blend v2.1 Yield (5-asset routing <Table> + Freighter Withdraw modal)
    ├── invoices/page.tsx               # Business: Invoices Table + Create Invoice Modal + Slide-Over Detail Drawer (QR, W..., to_muxed_id, 1-click Demo Pay, CSV)
    ├── pos/page.tsx                    # Business: Stripe Terminal Counter POS + ESP32 OLED/E-Ink Simulator
    ├── pos/standee/page.tsx            # Business: Print-clean A6 Counter Standee
    └── developers/
        ├── page.tsx                    # Developer: Overview & 3-Step Quickstart (Fintech, Wallet, Backend personas)
        ├── contracts/page.tsx          # Developer: Single-Contract Registry + Masked Webhook Secret + Batch W... Mint Simulator (0 stroops rent)
        ├── webhooks/page.tsx           # Developer: ERP Webhooks Manager (Jurnal/Xero/QuickBooks) + Verify & 1-Byte Tamper Test
        ├── events/page.tsx             # Developer: Live CAP-84 Soroban RPC getEvents Stream & JSON Inspector
        ├── w-compat/page.tsx           # Developer: @muxflow/w-compat StrKey Validator, u64 Encoder, Live RPC Probe & Wallet Matrix
        └── docs/page.tsx               # Developer: 3-Column Interactive API & SDK Docs (cURL / TS / Soroban Rust / ESP32 C++ + Live "Run Request")
```

---

## 3. Multi-Agent Execution Plan (Zero-Pause Auto-Advance)

| Wave | Role | Exclusive Ownership | Exit Verification |
| :--- | :--- | :--- | :--- |
| **Wave 1** | `arche-foundation` | `apps/web/package.json` (`lenis`, `motion`), `apps/web/public/ref-assets/**`, `apps/web/src/app/globals.css`, `apps/web/src/app/layout.tsx`, `apps/web/src/app/page.tsx`, `apps/web/src/components/arche/**`, `apps/web/src/components/app/ui/**`, `apps/web/src/components/app/shell/**`, `apps/web/src/app/(app)/layout.tsx`, `apps/web/src/components/CommandSearchModal.tsx`, `apps/web/src/components/WorkbenchDrawer.tsx`, `apps/web/src/components/YieldBadge.tsx`, `apps/web/src/components/CopyButton.tsx` | `pnpm install` + Landing `/` + `(app)` shell & primitives compile cleanly |
| **Wave 2 (Parallel)** | `fe-business-arche` | `apps/web/src/app/(app)/dashboard/page.tsx`, `balances/page.tsx`, `invoices/page.tsx`, `pos/page.tsx`, `pos/standee/page.tsx`, `apps/web/src/components/{HomeDashboard,BalancesView,InvoicesView,PosTerminal,StandeeCard}.tsx` *(cleans old root routes `/balances`, `/invoices`, `/pos`)* | All 5 Business routes 100% Rollover Arche styled + `tsc --noEmit` clean |
| **Wave 2 (Parallel)** | `fe-developer-arche` | `apps/web/src/app/(app)/developers/**/page.tsx`, `apps/web/src/components/{DevelopersOverview,ContractsKeysView,WebhooksManagerView,EventsIndexerView,CompatPlayground,ApiDocsView}.tsx` *(cleans old root `/developers/**` routes)* | All 6 Developer routes + 3-Col Interactive API Docs 100% Rollover Arche styled + `next build` clean |
| **Wave 3** | `qa-auditor` | Read-only verification → `docs/04-execution/qa-audit-report.md` (Gate G3c) | `next build` exit 0, HTTP 200 on `/` + all 11 `(app)` routes + 307 `/compat` + 6 GET APIs + 3 security regressions + 0 PII |
| **Wave 4** | Coordinator | Semantic git commits + restart live dev server on `http://localhost:3000` | Clean `git status`, live server ready |

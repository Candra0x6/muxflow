# 11 — Stripe-Grade Dashboard Layout & Technical Implementation Spec

> **Target App:** `apps/web` (`next@16.5.1`, `react@19.3.1`, `tailwindcss@4.3.5`, `typescript@7.0.2`)  
> **Constraint:** Preserve 100% of existing hardened API routes (`/api/treasury`, `/api/invoices`, `/api/pos/status/[id]`, `/api/demo-pay`, `/api/reconciler`, `/api/webhooks`, `/api/compat/probe`), zero security regressions (`G3-H2` SSRF allowlist, `G3-M1/M2` Zod/u64 validation, zero PII), and `experimental: { cpus: 4, workerThreads: false }`.

---

## 1. Visual Design System (Stripe Light Mode)

| Token | Hex / Value | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#FFFFFF` | Main content area, cards, drawers, tables |
| `--bg-sidebar` | `#F7F8FA` | Left navigation rail (`240px`), subtle table headers, code preview light blocks |
| `--bg-subtle` | `#F1F5F9` | Hover fills, pills, segmented controls |
| `--border-hairline` | `#E3E8EE` | Crisp 1px borders across cards, sidebar, topbar, table rows |
| `--ink-primary` | `#1A1F36` | Primary headings, KPI numerals (`tabular-nums`), table values |
| `--ink-secondary` | `#4F566B` | Body copy, labels, navigation text |
| `--ink-muted` | `#697386` | Sub-captions, timestamps, metadata |
| `--accent-stripe` | `#635BFF` | Primary CTA buttons, active sidebar items, focus rings, Developer links |
| `--accent-stripe-hover` | `#5248E5` | Primary CTA hover |
| `--status-emerald-bg` / `--text` | `#ECFDF5` / `#047857` | `Paid & Yielding`, `[LIVE BLEND V2]`, `200 OK`, POS Green Flash (`#059669`) |
| `--status-amber-bg` / `--text` | `#FEF3C7` / `#B45309` | **Testnet Mode** top strip (`#F59E0B` border), `[MOCK VAULT — TESTNET FALLBACK]`, `Pending` |
| `--code-surface` | `#0A2540` | Stripe Navy dark code blocks inside API Docs & Workbench Drawer |

---

## 2. Complete Route & Component Architecture

### 2.1 Global Shell (`apps/web/src/components/`)
- **`AppShell.tsx`**:
  - Top **Testnet Mode Banner** (`h-7`, amber tint `#FEF3C7` with `#F59E0B` bottom border): `TESTNET MODE · Stellar Protocol 30 "Bell" (CAP-84) · Single Contract CA5J…DKTZ` + live ledger pill.
  - **Left Sidebar (`240px` desktop, drawer on mobile):**
    - Brand & Merchant Selector: **MuxFlow** (`Budi Specialty Coffee · Testnet`)
    - **BUSINESS *(Reference App)***: `Home` (`/`), `Balances & Yield` (`/balances`), `Invoices` (`/invoices`), `POS Terminal` (`/pos`)
    - **DEVELOPERS *(Core SDK & API)***: `Overview` (`/developers`), `Contracts & Keys` (`/developers/contracts`), `Webhooks` (`/developers/webhooks`), `Events & Indexer` (`/developers/events`), `W-Compat Lab` (`/developers/w-compat`), `API Docs` (`/developers/docs`)
    - Footer status pill: `Protocol 30 · CAP-84` + `Open Workbench (~)` shortcut.
  - **Topbar (`56px`):**
    - `⌘K` Search input button opening `CommandSearchModal.tsx`
    - `+ Create` dropdown (`New Invoice (W...)`, `Open Counter POS`, `Send Test Webhook`, `Inspect W... Address`)
    - Quick `API Docs` link + `Freighter Wallet` connect button (`WalletProvider.tsx`).
  - **Persistent Bottom `WorkbenchDrawer.tsx`:**
    - Toggleable via bottom bar OR keyboard shortcut `~` (ignoring inputs/textareas).
    - 5 live tabs: `Overview`, `Events (CAP-84)`, `Webhooks`, `W... Inspector`, `CLI Shell` — fetches live `/api/reconciler` & `/api/webhooks` on open!
- *(Note: `/pos/standee` renders cleanly without sidebar clutter when printed via `@media print`!)*

### 2.2 Business Suite Pages (Owned by `fe-business`)
1. **`/` (`HomeDashboard.tsx`)**: Stripe Home — Today's Settlement & Yield KPI cards (Single Contract `C...`, Total Settled Invoices, Live Blend V2 bXLM, MockVault Principal), Reference App callout strip ("Launch POS Terminal" / "Explore Developer Portal"), Recent Payments table with click-to-inspect drawer, and Yield Adapter Routing summary.
2. **`/balances` (`BalancesView.tsx`)**: Stripe Balances — Available vs Earning Yield breakdown across all 5 assets (`XLM`, `USDC Blend`, `USDC Circle`, `EURC`, `USDT0`), explicit `[LIVE BLEND V2]` vs `[MOCK VAULT — TESTNET FALLBACK]` badges, Blend V2 collateral + supply readout, and **Withdraw Yield / Payout** modal powered by Freighter v6.
3. **`/invoices` (`InvoicesView.tsx`)**: Stripe Invoices — Status filter tabs (`All`, `Paid & Yielding`, `Pending`), `+ Create Invoice` modal/panel minting zero-rent deterministic `W...`, table with **Slide-Over Detail Drawer** (QR code, `W...` breakdown, settlement path, `to_muxed_id`, Stellar Expert link, 1-click Demo Pay, ERP webhook delivery status), and CSV export.
4. **`/pos` & `/pos/standee` (`PosTerminal.tsx`, `StandeeCard.tsx`)**: Stripe Terminal — 3-mode switcher:
   - **Counter Tablet POS:** Quick export coffee presets + custom invoice → live `W...` QR → 1-Click Testnet Demo Buyer OR Freighter Pay → full-panel Emerald Confirmation (`✓ RECONCILED + EARNING BLEND YIELD`) in ~5 seconds!
   - **ESP32 OLED/E-Ink Hardware Preview:** Realistic miniature 2.9" E-Ink / OLED hardware bezel rendering the live invoice QR & green/high-contrast `RECONCILED + BLEND YIELD` screen, alongside the live 120-byte JSON payload polled from `GET /api/pos/status/[id]` + copyable Arduino/ESP32 HTTP poll snippet!
   - **Printable A6 Standee (`/pos/standee`):** Clean print-ready counter card.

### 2.3 Developer Suite & Interactive API Docs Pages (Owned by `fe-developer`)
1. **`/developers` (`DevelopersOverview.tsx`)**: Stripe Developers Home — 3-step Integration Quickstart (`npm i @muxflow/w-compat`, `encodeInvoiceAddress`, `npx muxflow-demo`), live Soroban RPC Protocol 30 health + latency, 24h CAP-84 event count, webhook delivery success rate, and quick links to Contracts, Webhooks, Events, W-Compat Lab, and API Docs.
2. **`/developers/contracts` (`ContractsKeysView.tsx`)**: Stripe API Keys — Single-contract architecture proof card (`MuxFlowTreasury CA5J...`, `MockYieldVault CA7F...`, `Blend V2 CCEB...`, all 5 SAC IDs with copy & Stellar Expert links), **Batch `W...` Mint Simulator** (generate 5 / 100 / 1,000,000 deterministic `W...` addresses locally in <5ms showing `0 stroops` deployment rent!), and Reveal/Copy HMAC Webhook Signing Secret (`whsec_muxflow_demo_...`).
3. **`/developers/webhooks` (`WebhooksManagerView.tsx`)**: Stripe Webhooks — Configured ERP endpoints (`Jurnal Mekari ID`, `Xero Accounting`, `QuickBooks Online`, `Custom Endpoint`), live delivery log (`200 OK`, timestamp, idempotency key), interactive payload + `X-MuxFlow-Signature` inspector, **Send Test Webhook**, **Verify Signature**, and **1-Byte Tamper Simulation**.
4. **`/developers/events` (`EventsIndexerView.tsx`)**: Stripe Events & Logs — Live Soroban RPC `getEvents` feed (`sac.transfer.muxed`, `muxflow.reconcile`, `muxflow.yield_in`) with type/asset filters, expandable Stripe Navy JSON viewer showing decoded `to_muxed_id`, reconstructed `W...`, ledger sequence, and Stellar Expert TX link.
5. **`/developers/w-compat` (`CompatPlayground.tsx`)** *(+ `/compat` redirect to `/developers/w-compat`)*: Stripe Light restyled `@muxflow/w-compat` Lab — StrKey Inspector (`0xb0`/`0x10`/`0x60`/`0x30`, CRC16), `C... + u64 → W...` encoder, live **Probe Soroban Testnet RPC (Protocol 30)** button, and Wallet Compatibility Matrix.
6. **`/developers/docs` (`ApiDocsView.tsx`)**: **3-Column Stripe-Style Interactive API & SDK Docs**:
   - Left sticky TOC grouped by developer persona:
     - *Getting Started* (Dual-Path CAP-84 Architecture, Quickstart CLI)
     - *REST API Reference* (`GET /api/treasury`, `GET/POST /api/invoices`, `GET /api/pos/status/:id`, `GET /api/reconciler`, `POST /api/webhooks`, `GET /api/compat/probe`, `POST /api/demo-pay`)
     - *`@muxflow/w-compat` SDK* (`encodeInvoiceAddress`, `decodeInvoiceAddress`, `parseSacTransferEvent`, `verifyWebhookSignature`)
     - *Soroban Contract ABI* (`pay_invoice`, `reconcile_and_sweep`, `withdraw_yield` — highlighting zero `W...` storage keys!)
     - *Hardware POS / ESP32 Integration* (120-byte polling contract + C++ snippet)
   - Middle column: Method badge (`GET`/`POST`/`FN`), path, parameter table, response schema, CAP-84 notes.
   - Right sticky Stripe Navy (`#0A2540`) code panel: Language tabs (**`cURL`**, **`TypeScript SDK`**, **`Soroban Rust`**, **`ESP32 C++`**) + copy button + **inline `"Run Live Request"`** button that executes real `GET` calls against `/api/treasury`, `/api/invoices`, `/api/reconciler`, `/api/compat/probe`, `/api/pos/status/1001` and prints live JSON responses right inside the docs!

---

## 3. Parallel Subagent Ownership Map (Zero File Conflicts)

| Subagent | Exclusive Write Scope |
| :--- | :--- |
| **`ux-shell` (Wave A)** | `apps/web/src/app/globals.css`, `apps/web/src/app/layout.tsx`, `apps/web/src/components/AppShell.tsx`, `apps/web/src/components/CommandSearchModal.tsx`, `apps/web/src/components/WorkbenchDrawer.tsx`, `apps/web/src/components/YieldBadge.tsx`, `apps/web/src/components/CopyButton.tsx`, `apps/web/src/components/WalletProvider.tsx` |
| **`fe-business` (Wave B, parallel)** | `apps/web/src/app/page.tsx`, `apps/web/src/app/balances/page.tsx`, `apps/web/src/app/invoices/page.tsx`, `apps/web/src/app/pos/page.tsx`, `apps/web/src/app/pos/standee/page.tsx`, `apps/web/src/components/HomeDashboard.tsx`, `apps/web/src/components/BalancesView.tsx`, `apps/web/src/components/InvoicesView.tsx`, `apps/web/src/components/PosTerminal.tsx`, `apps/web/src/components/StandeeCard.tsx` *(removes unused `TreasuryDashboard.tsx` cleanly)* |
| **`fe-developer` (Wave B, parallel)** | `apps/web/src/app/compat/page.tsx` *(redirect to `/developers/w-compat`)*, `apps/web/src/app/developers/**/page.tsx`, `apps/web/src/components/DevelopersOverview.tsx`, `apps/web/src/components/ContractsKeysView.tsx`, `apps/web/src/components/WebhooksManagerView.tsx`, `apps/web/src/components/EventsIndexerView.tsx`, `apps/web/src/components/CompatPlayground.tsx`, `apps/web/src/components/ApiDocsView.tsx` |
| **`qa-auditor` (Wave C)** | Read-only audit across all 11 routes + 7 APIs + `next build` + SSRF/Zod/PII regression checks → `docs/04-execution/qa-audit-report.md` |
| **`devrel-lead` (Wave D)** | `README.md`, `docs/02-product/submission-pack.md`, `docs/README.md`, `docs/04-execution/sprint-board.md` |

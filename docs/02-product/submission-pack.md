# MuxFlow — DoraHacks Submission Pack & SDF Judge Alignment (Stellar Hacks: Full Orbit)

> **Purpose:** Ready-to-paste DoraHacks submission copy, Triad Team Operating Model (`Pitcher + Builder + Visionary`), **6 SDF Judge Cards & Critical Q&A Playbook**, **60–90 Second Demo Video Script** (plus extended 3-minute walkthrough), and zero-PII public deployment runbook.  
> **Compliance:** Zero personal names or personal emails. All Contract IDs and Transaction Hashes are live Horizon-verified Stellar Testnet proofs sourced from [`config/testnet.json`](../../config/testnet.json) and [`docs/04-execution/qa-audit-report.md`](../04-execution/qa-audit-report.md).

---

## 1. Triad Role Split & Full Orbit Community Cadence

To avoid the "four coders without a storyteller" trap, separate storytelling from engineering explicitly:

| Role | Core Ownership | Full Orbit Weekly Rituals |
| :--- | :--- | :--- |
| **Pitcher** *(Storyteller & DevRel)* | 60–90s demo video recording, `README.md` & `AGENTS.md` polish, DoraHacks form, Judge Q&A alignment | Active presence in **Stellar Hacks Telegram Group** & **Stellar Dev Discord**; attend **Stellar Developers Meeting (Thu 11:00 PT)**; share live Testnet TX proofs & collect mentor feedback |
| **Builder** *(Soroban Rust + SDK + Web)* | `contracts/muxflow-treasury` (`soroban-sdk 30.0.0`), `SC-01..SC-10b` deterministic tests, `@muxflow/w-compat`, `muxflow-demo`, live Testnet deployment | Keep `cargo test`, `vitest`, `next build`, and live CLI 100% green; freeze contract ABI before demo recording |
| **Visionary** *(Scope & Product Owner)* | Holds authority to cut non-essential scope before feature freeze so the single core loop (`W...` → Reconcile → Blend v2.1 Yield → ERP Webhook) is airtight | Guards the 2-sided UX clarity (zero-jargon Business app vs deep Developer Portal) and SCF post-hackathon roadmap |

---

## 2. Six SDF Judge Cards & Sharp MuxFlow Answers

| Target SDF Judge | Core Priority | MuxFlow Connection Line (Pitcher) | Most Likely Critical Question & Prepared Sharp Answer |
| :--- | :--- | :--- | :--- |
| **Nicole Adair** *(Head of DevRel, SDF)* | Frictionless DX, honest docs, ecosystem dogfooding | *"We ship root `AGENTS.md` and a single command (`pnpm demo`) so any new Stellar developer can replicate this Protocol 30 CAP-84 flow on Testnet in under 90 seconds."* | **Q:** *"Which parts are genuinely live on Testnet and which parts are mocked?"*<br>**A:** *"100% transparent in our README, UI badges, CLI, and webhooks: `XLM` and Blend Testnet `USDC` route **live** into Blend Testnet V2 (`CCEB...4HGF`) via real `submit(SupplyCollateral)` & `WithdrawCollateral` calls (verified on Horizon). Circle Testnet `USDC`, `EURC`, and Testnet `USDT0` aren't in Blend Testnet's `get_reserve_list`, so they transparently route through our Blend-ABI-identical `MockYieldVault` (`CA7F...2WYFW`)—swappable to live Blend Mainnet via one `set_asset_route` call with zero redeployment."* |
| **Alex Cordeiro** *(VP Engineering, SDF)* | Rust / `soroban-sdk 30.0.0` rigor, security, production reliability | *"Our contracts compile cleanly on `soroban-sdk 30.0.0` (14.55 KB WASM) with 16 deterministic tests—including a `#[should_panic]` Protocol 30 host-trap test proving zero `W...` storage keys and zero replay/XDR leaks."* | **Q:** *"How does your contract handle CAP-88 timing or Soroban TTL/storage limits?"*<br>**A:** *"First, minting 1,000,000 `W...` addresses writes **0 bytes** on-chain; storage is lazily allocated only on settlement under compact `DataKey::Invoice(u64)`. Second, every write bumps `Instance` and `Persistent` TTL (`threshold 17,280`, `bump 518,400` ledgers) in `storage.rs`. Third, all time deltas read ledger timestamps directly without assuming hardcoded 5s integer ledgers, staying CAP-88 ready."* |
| **Justin Rice** *(VP of Ecosystem, SDF)* | Real customer pain, ramp access, APAC momentum, post-hackathon SCF retention | *"We started from a concrete APAC cross-border exporter pain—Budi's Central Java coffee invoices—and built the exact single-contract `W...` routing that ramps, anchors, and exporters need to graduate straight into SCF."* | **Q:** *"Who is your first user next week, and where does ramp liquidity come from?"*<br>**A:** *"Indonesian/SEA B2B exporters and regional payment gateways invoicing EU/US buyers in `EURC`/`USDC`. On Mainnet, settlement exits directly through existing Stellar anchors/ramps (SEP-24/SEP-6) while idle float between invoice receipt and local IDR payout earns Blend v2.1 yield."* |
| **Nick Gilbert** *(VP of Product, SDF)* | Non-USD stablecoins, killing the *stablecoin sandwich*, DeFi & local assets | *"MuxFlow settles `EURC` and `USDT0` directly into a single treasury contract and routes float into Blend yield—eliminating the double-hop `EUR → USD → IDR` stablecoin sandwich."* | **Q:** *"What is the real spread savings compared to `fiat → USD → fiat` in this corridor?"*<br>**A:** *"Traditional SME wire + double-hop USD FX conversion in EU→ID coffee trade costs **1.5%–3.5%** in spreads plus 2–4 settlement days. Direct `EURC`/`USDT0` settlement on Stellar drops rail fees to fractions of a cent in ~5 seconds while earning ~4.8% APY on idle treasury float."* |
| **Kaan Kaçar & Tyler van der Hoeven** *(DevRel & Frontier Lab)* | Autonomous AI agents (`x402`/MPP), modern SDK v30 patterns, zero legacy Soroban habits | *"We built natively on `soroban-sdk 30.0.0`, `@stellar/stellar-sdk 17.5.0`, and `AGENTS.md` so autonomous AI agents can settle and verify machine payments deterministically."* | **Q:** *"Why does an AI agent need this Soroban contract instead of a plain off-chain script?"*<br>**A:** *"Off-chain scripts break on omitted memos and require multi-step hot-wallet sweeps. `MuxFlowTreasury` binds payment identity cryptographically in `W...`, verifies on-chain solvency (`live_balance - accounted_idle >= amount`), and atomically routes funds into Blend v2.1 in one deterministic ledger close."* |
| **Jane Wang & Gemma Dobbs** *(RWA Capital Markets & SCF Lead)* | Regulated RWA → DeFi activation, issuer compliance, SCF readiness | *"We route only admin-allowlisted SAC assets via `set_asset_route` so native issuer controls (`AUTH_REQUIRED` / `CLAWBACK`) are respected end-to-end before touching DeFi, ready for SCF Integration Track audit."* | **Q:** *"How do you respect issuer compliance controls and transition safely to Mainnet?"*<br>**A:** *"Every asset flows through its canonical Stellar Asset Contract (SAC) without wrapping or stripping issuer flags—so `AUTH_REQUIRED`, trustlines, and `CLAWBACK` remain enforced by the Stellar protocol. Transitioning to Mainnet requires an external Soroban audit (SCF track), hardware-multisig admin, and updating `set_asset_route` to Mainnet Blend v2.1 pools."* |

---

## 3. Ready-to-Paste DoraHacks Form Fields

### Project Name
```text
MuxFlow
```

### Tagline (1-Line Pitch, < 140 chars)
```text
Single-contract million-invoice settlement engine via Stellar CAP-84 W... muxed contract addresses with Blend v2.1 auto-yield.
```

### Track / Inspiration Alignment
```text
Stellar Hacks: Full Orbit — "One contract, a million deposit addresses" (Protocol 30 Bell / CAP-84)
```

### Tech Stack Tags
```text
Stellar, Soroban, Protocol 30 Bell, CAP-84, Rust, soroban-sdk 30.0.0, Blend v2.1, TypeScript, @stellar/stellar-sdk 17.5, Next.js 16, Vitest, DeFi, Stablecoins, Payments, ERP Webhooks, AGENTS.md
```

---

## 4. Full DoraHacks Project Description (Markdown — Ready to Paste)

```markdown
## What is MuxFlow?

**MuxFlow** is a single-contract, million-invoice settlement engine built natively for **Stellar Protocol 30 "Bell" (CAP-84)**. Instead of deploying a separate smart contract per customer (paying unbounded state rent) or relying on classic memos (which buyers routinely omit or mistype), a merchant or fintech platform deploys **one `MuxFlowTreasury` contract (`C...`)** and deterministically derives up to 2^64 unique **`W...` muxed contract invoice addresses** (`0xb0`) at zero per-invoice deployment cost.

Every incoming settlement—whether **EURC**, **USDC**, **USDT0**, or **XLM**—is reconciled automatically by its embedded `u64` invoice ID, routed into **Blend v2.1** yield pools so merchant float never sits idle, and emitted as an **HMAC-SHA256 signed, double-entry balanced ERP webhook** (Xero, QuickBooks, Jurnal Mekari).

To help the entire Stellar ecosystem adopt Protocol 30 safely, MuxFlow also ships **`@muxflow/w-compat`** (an open-source TypeScript CAP-84 compatibility toolkit), **`muxflow-demo`** (a 1-command CLI verifying 3 live `W...` settlements on Stellar Testnet in <30s), and root **`AGENTS.md`** (90-second developer & AI agent replication guide).

---

## Key Innovations

1. **Dual-Path CAP-84 Settlement Architecture:**
   - **Path A (External Wallets — Direct `W...` SAC Transfer + RPC Reconciler):** Standard SAC `transfer(from, W..., amount)` emits a native CAP-84 `transfer` event (`data.map["to_muxed_id"]`). MuxFlow's reconciler indexes the event and invokes `reconcile_and_sweep(invoice_id)` with an on-chain solvency delta check (`live_balance - accounted_idle >= amount`), supplying funds into Blend v2.1 (~5s).
   - **Path B (POS & SDK — Single-TX Atomic `pay_invoice`):** Calls `MuxFlowTreasury::pay_invoice(from, to: MuxedAddress, asset, amount)` to pull tokens, reconcile the invoice, and supply into Blend v2.1 in **one atomic transaction**.
2. **Strict CAP-84 Storage-Key Safety & TTL Hygiene:**
   - `MuxFlowTreasury` never uses `MuxedAddress` as a storage key. It asserts `to.address() == current_contract_address()`, extracts `u64` via `to.id()`, keys persistent storage under `DataKey::Invoice(u64)`, bumps TTL on every write, and proves compliance with a `#[should_panic]` Protocol 30 host-trap test (`SC-10b`).
3. **Live Blend Testnet V2 Composability on `soroban-sdk 30.0.0`:**
   - Compiles a lean **14.55 KB** release WASM binary interacting natively with live Blend Testnet V2 (`submit(SupplyCollateral)` / `WithdrawCollateral`) without `blend-contract-sdk` (`v22`) dependency conflicts.
4. **`@muxflow/w-compat` Public-Good Toolkit:**
   - Strict SEP-23 `0xb0` StrKey codec + CRC16-XModem validation, CAP-67/CAP-84 SAC event parser, `WALLET_COMPAT_MATRIX` + live Soroban RPC Protocol 30 probe, and constant-time HMAC-SHA256 double-entry ERP webhooks (`sum(debit) === sum(credit)`).
5. **Editorial Landing Page (`/`) + Two-Sided Blueprint Dashboard (`(app)`):**
   - **Business Reference App (`/dashboard`, `/balances`, `/invoices`, `/pos`, `/pos/standee`):** Clean, zero-jargon merchant suite with interactive payment bar chart, stacked money-flow bar, Freighter payouts, visual QR receipt drawer, Counter POS + **ESP32 Mini Display Simulator** (polling live 120-byte `GET /api/pos/status/[id]` JSON), and printable A6 QR standee.
   - **Developer Infrastructure (`/developers`, `/developers/contracts`, `/developers/webhooks`, `/developers/events`, `/developers/w-compat`, `/developers/docs`):** Single-contract registry + local **Batch `W...` Mint Simulator** (`0 stroops` rent), live CAP-84 `getEvents` RPC indexer, ERP HMAC webhook tester with 1-byte tamper simulation, `@muxflow/w-compat` lab, **3-Column Interactive API Docs** (`cURL / TypeScript / Soroban Rust / ESP32 C++` + live **"Run Live Request"**), and persistent bottom **`Workbench (~)`** drawer.

---

## Verified Stellar Testnet Contracts & Live On-Chain Proofs

- **`MuxFlowTreasury`:** [`CA5JCGEKRS3YGNG4ON6NACXWKUX3HL2AR2ENKOYHNRJ2L7WCTKO3DKTZ`](https://stellar.expert/explorer/testnet/contract/CA5JCGEKRS3YGNG4ON6NACXWKUX3HL2AR2ENKOYHNRJ2L7WCTKO3DKTZ) *(14.55 KB WASM)*
- **`MockYieldVault`:** [`CA7F4IF2MU4FLMD7FCDRVQCQWDEZGWCSGFJAQSLBMR26IDLNACI2WYFW`](https://stellar.expert/explorer/testnet/contract/CA7F4IF2MU4FLMD7FCDRVQCQWDEZGWCSGFJAQSLBMR26IDLNACI2WYFW) *(10.52 KB WASM, 4.80% APY Blend-ABI fallback)*
- **Live Blend Testnet V2 Pool:** [`CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF`](https://stellar.expert/explorer/testnet/contract/CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF)
- **Testnet Mock `USDT0` SAC:** [`CCJG5FUCMS5VCOOT7TJJXZNAMAPGGGZFXLKRKBFJCF3373A47ZVVUYTO`](https://stellar.expert/explorer/testnet/contract/CCJG5FUCMS5VCOOT7TJJXZNAMAPGGGZFXLKRKBFJCF3373A47ZVVUYTO)

### Horizon-Verified Live Transactions (`successful: true`)
- **Deploy `MuxFlowTreasury`:** [`451880bb...436a6e`](https://stellar.expert/explorer/testnet/tx/451880bb1724a830366cb98f2908925bc3a02549e99fe23cd3ce8115eb436a6e) (Ledger `6249604`)
- **Path B Atomic `pay_invoice` → Live Blend V2 Supply (INV #1001, 25 XLM):** [`e97ce68c...674d13`](https://stellar.expert/explorer/testnet/tx/e97ce68cebfbb87d8fd0dacc306c5399f3d96565ad1fd57b7c0126d8cd674d13) (Ledger `6249615`)
- **Path A Direct `W...` SAC Transfer (INV #1002, 15 XLM, emits `to_muxed_id: 1002`):** [`6e94f928...6629a6`](https://stellar.expert/explorer/testnet/tx/6e94f92881874636dfe1101fb1a03548916fd6fd53a87e3a55a430d7a96629a6) (Ledger `6249616`)
- **Path A `reconcile_and_sweep` → Live Blend V2 Supply (INV #1002, 15 XLM):** [`21c75ed3...74f012`](https://stellar.expert/explorer/testnet/tx/21c75ed31bff6d0b40c003ef05f0e8f883d4dd5c56a44ea772a35312c574f012) (Ledger `6249618`)
- **Multi-Asset `USDT0` Atomic `pay_invoice` → `MockYieldVault` (INV #1003, 50 USDT0):** [`1cb81067...5ceeb0`](https://stellar.expert/explorer/testnet/tx/1cb8106723a93bd9769ced236d5f5a3aaebe77606c80dd70eeba9f10195ceeb0) (Ledger `6249619`)
- **Merchant `withdraw_yield` from Live Blend V2 (10 XLM):** [`a60bc149...62a933`](https://stellar.expert/explorer/testnet/tx/a60bc14956df98fee2468a84c8257409e4a579e945be9270e020da917c62a933) (Ledger `6249620`)
- **Web POS `/api/demo-pay` Live E2E → Blend V2 (INV #1042, 5 XLM):** [`45fae98c...f5b395`](https://stellar.expert/explorer/testnet/tx/45fae98c777a91081b79fae35bf653d5078ea323254b049f3e26b97594f5b395) (Ledger `6249856`)
- **`muxflow-demo` CLI Live E2E (3 invoices on 1 contract in 24.3s):**
  - Path A Direct `W...` (5 XLM): [`0e1d4ba5...f9b4e5`](https://stellar.expert/explorer/testnet/tx/0e1d4ba5974e41c7f64b7cc177209b47b9aa6a18707b6fb3b9b99db321f9b4e5) (Ledger `6249905`)
  - Path B Atomic → Blend V2 (7 XLM): [`3cf3ffcd...878026`](https://stellar.expert/explorer/testnet/tx/3cf3ffcd4e19b5739df9ae96dc4f4e5d380e906f352b61c8e260fbf677878026) (Ledger `6249906`)
  - Path B Atomic → Blend V2 (8 XLM): [`0f32fb69...d849dcf`](https://stellar.expert/explorer/testnet/tx/0f32fb69e3bba1209daedafdba93b91c313bc72805228f9ca0699d768d849dcf) (Ledger `6249907`)

---

## Radical Transparency: Live Blend Testnet V2 vs. MockYieldVault Fallback

We verified `get_reserve_list` on live Blend Testnet V2 (`CCEBVDYM...4HGF`): it lists **Native XLM**, **Blend Testnet USDC**, **wETH**, and **wBTC**, and does not list Circle Testnet USDC, Circle Testnet EURC, or Testnet USDT0.
- **`[LIVE BLEND V2]`** (`XLM`, `USDC_BLEND`): Real cross-contract `submit(SupplyCollateral)` / `WithdrawCollateral` calls into live Blend Testnet V2.
- **`[MOCK VAULT — TESTNET FALLBACK]`** (`USDC_CIRCLE`, `EURC`, `USDT0`): Explicitly badged across UI, CLI, and webhooks; routed to our Blend-ABI-identical `MockYieldVault` (`CA7F4IF2...2WYFW`, 4.80% APY).

---

## Replicate in 90 Seconds (See `AGENTS.md`)

```bash
pnpm install && cargo test --workspace && pnpm build:sdk && pnpm test:sdk && pnpm build:cli && pnpm demo
```

Independent QA & Security Audit (`docs/04-execution/qa-audit-report.md`): **Gate G2, G3, G3b & G3c PASS** (`0 Critical · 0 High · 0 Medium · 0 Low`).
```

---

## 5. Primary 75-Second Pitch & Demo Video Script (60–90s Target)

> **Why 60–90 seconds?** Judges review dozens of submissions back-to-back. Lead with the live physical/POS payoff in the first 20 seconds, prove Protocol 30 CAP-84 + Blend V2 on-chain in the middle 35 seconds, and close with the 1-command CLI & `AGENTS.md` in the final 20 seconds.

| Time | Visual on Screen | Spoken Pitch (Pitcher) |
| :---: | :--- | :--- |
| **0:00–0:20** | `/` Editorial Landing → jump to `/pos` (beside printed A6 Standee `/pos/standee`). Click **`Demo Pay (5s)`** → screen turns green **`Payment Received · Earning Yield`**! | *"Meet Budi, a specialty coffee exporter in Central Java. Before Stellar Protocol 30, giving every invoice a smart-contract deposit address meant paying deploy rent per customer—or chasing forgotten memos. With MuxFlow on CAP-84, one single contract mints a unique `W...` address per invoice. Watch: customer pays, and in 5 seconds it settles and starts earning Blend v2.1 yield automatically."* |
| **0:20–0:40** | Switch to `/dashboard` (visual bar chart + stacked money flow) & `/balances` (`Live Pool` vs `Demo Pool` badges). Press **`~`** to slide up **Workbench** showing the live CAP-84 `to_muxed_id` event & `200 OK` ERP webhook. | *"Merchants get a clean, zero-jargon dashboard—no stablecoin sandwich on EURC or USDT0, and full honesty between live Blend Testnet V2 reserves and our Testnet fallback vault. Press tilde, and developers immediately see the raw CAP-84 `to_muxed_id` event and HMAC-signed ERP webhook."* |
| **0:40–1:00** | Quick cut to `/developers/contracts` (Batch `W...` Simulator: 100 addresses, `0 stroops` rent), `/developers/docs` (click **`Run Live Request`**), and 2-second pan on `DataKey::Invoice(u64)` + `SC-10b` test in Rust. | *"For ecosystem builders, we ship `@muxflow/w-compat` to test `W...` across wallets, 3-column interactive API docs, and a 14.5 KB `soroban-sdk 30.0.0` contract that never stores `W...` as a storage key."* |
| **1:00–1:15** | Terminal running `pnpm demo` (3 live `W...` settlements on 1 contract, Blend V2 `bXLM` delta, Stellar Expert links) + closing card (`AGENTS.md`, Repo URL, Live URL). | *"Clone the repo, read `AGENTS.md`, and run `pnpm demo` to verify three live `W...` settlements and Blend yield on Stellar Testnet in under 90 seconds. Thanks—we're MuxFlow."* |

---

## 6. Final Deployment Instructions (Zero-PII Verified)

> **Branding & Privacy Guardrail:** Never include any personal name, personal handle, or personal email in the deployment URL, project slug, git author metadata, OpenGraph tags, or `*.workers.dev` subdomains.

### Option A — Deploy `@muxflow/web` to Vercel (Recommended for Next.js 16 App Router + API Routes)
1. Connect the public GitHub repository in Vercel under project slug **`muxflow`** (`https://muxflow.vercel.app` or custom domain).
2. Settings:
   - **Framework Preset:** `Next.js`
   - **Root Directory:** `apps/web`
   - **Install Command:** `pnpm install --frozen-lockfile`
   - **Build Command:** `pnpm --filter @muxflow/w-compat build && pnpm --filter @muxflow/web build`
   - **Node.js Version:** `22.x`
3. Post-deploy smoke test:
   - Public & Business: `GET /`, `/dashboard`, `/balances`, `/invoices`, `/pos`, `/pos/standee` → HTTP `200`
   - Developers: `GET /developers`, `/developers/contracts`, `/developers/webhooks`, `/developers/events`, `/developers/w-compat`, `/developers/docs` → HTTP `200` (`/compat` → `307`)
   - Live APIs: `GET /api/treasury`, `GET /api/compat/probe?rpcUrl=https://soroban-testnet.stellar.org` → HTTP `200`; `GET /api/compat/probe?rpcUrl=http://127.0.0.1:8080` → HTTP `400`

### Option B — Deploy via Cloudflare Pages (OpenNext / `@opennextjs/cloudflare`)
1. **Do NOT use `*.workers.dev`**. Use Cloudflare Pages with project slug `muxflow` (`https://muxflow.pages.dev`).
2. Deploy with pinned Wrangler from outside `apps/web`:
   ```bash
   npx -y wrangler@4.82.2 pages deploy <build-output-dir> --project-name muxflow --branch main
   ```

---

## 7. Final Pre-Submit DoraHacks Checklist

- [x] Root [`AGENTS.md`](../../AGENTS.md) added for 90-second Protocol 30 developer & AI agent replication
- [x] Root [`README.md`](../../README.md) synced with `/`, `/dashboard`, `/developers/**`, all 6 SDF Judge FAQs, Mermaid diagram, and 13 live Horizon-verified Testnet TX links
- [x] [`packages/w-compat/README.md`](../../packages/w-compat/README.md) documents all exported functions, ERP templates, and Vitest verification
- [x] Internal planning docs PII scrub (`G2-M1`) & reference-comment cleanup (`G3c-L1`) completed (`0` PII, `0` secrets, `core-ide.md` gitignored)
- [x] Independent QA & Security Audit passed across **Gate G2, G3, G3b & G3c** (`0 Critical · 0 High · 0 Medium · 0 Low`)
- [ ] Push clean `main` branch to public GitHub repository (Dec 14–29 commit history, author `MuxFlow Contributors <dev@muxflow.org>`)
- [ ] Deploy `@muxflow/web` publicly under neutral slug `muxflow` and paste live HTTPS URL into DoraHacks
- [ ] Record 60–90s HD demo video (with printed A6 `/pos/standee` + `/pos` green flash + `pnpm demo`) and submit on DoraHacks before **29 December 2026**

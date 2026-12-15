# 08 — Engineering Backlog, Sprint Schedule & Milestones (Dec 14–29, 2026)

> **Owner Role:** Product Manager  
> **Hackathon Window:** 14 Dec 2026 → 29 Dec 2026 (**15 calendar days**, targeting feature-freeze on **26 Dec** with a 3-day audit & polish buffer).

---

## 1. Milestone Timeline

| Milestone | Dates | Exit Gate (Verifiable Proof) | Target Rubric Impact |
| :--- | :--- | :--- | :--- |
| **M0 — Foundation & Toolchain** | Dec 14–15 | Git repo initialized, `stellar-cli 30.0.1` verified, pnpm + Cargo workspaces compiling, Blend Testnet V2 `submit()` verified via CLI | Risk elimination |
| **M1 — Smart Contracts Live on Testnet** | Dec 15–18 | `MuxFlowTreasury` + `MockYieldVault` pass `SC-01..SC-10` unit tests, deployed to Stellar Testnet, live Blend Testnet V2 `SupplyCollateral` tx hash verified on Stellar Expert | Working Product + Innovation |
| **M2 — `@muxflow/w-compat` & ERP Webhooks** | Dec 18–20 | StrKey `W.../C.../M.../G...` encoder/decoder, CAP-84 `to_muxed_id` event parser, RPC/wallet probe, HMAC-signed ERP templates, 100% Vitest pass | Code Quality (20/20) |
| **M3 — `npx muxflow-demo` CLI** | Dec 20–21 | Clean-machine test: 1 command generates 3 `W...` addresses, runs Path A + Path B on Testnet, verifies Blend yield + webhook in <30s | Working Product (Tie-Breaker) |
| **M4 — Web Dashboard, POS & Reconciler** | Dec 21–25 | Next.js App Router dashboard, live RPC Reconciler, `/pos` with printable QR standee + 5s emerald confirmation, `/compat` playground, 1-click Testnet Demo Payer + Freighter signing | Working Product + Market Fit |
| **M5 — QA, Security Audit, Deploy & Pitch** | Dec 26–28 | Security checklist sign-off, clean-clone verification, Cloudflare Pages/live deploy (zero PII), 3-min video recorded, DoraHacks submitted **24h early (Dec 28)** | All 4 criteria locked |

---

## 2. Epic → Story → Task Breakdown

### EPIC-1: Monorepo & Protocol 30 Toolchain Setup (Owner: Principal Architect)
- **T1.1** Initialize clean Git repository (Dec 14+) with `.gitignore`, `LICENSE` (MIT), root `package.json`, `pnpm-workspace.yaml`, and root `Cargo.toml`.
- **T1.2** Upgrade local `stellar-cli` from `26.0.0` → `30.0.1` and verify `wasm32v1-none` build target.
- **T1.3** Confirm Blend Testnet V2 pool (`CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF`) live auth sub-invocation on a 1-XLM smoke deposit *(reserves `[XLM, wETH, wBTC, Blend USDC]` and `submit(from, spender, to, requests) -> Positions` ABI already verified live on Dec 15!)*.
- **T1.4** Create shared `config/testnet.json` registry holding all verified Testnet SACs (Native XLM `CDLZ...`, Blend USDC `CAQC...`, Circle USDC `CBIEL...`, Circle EURC `CCUUD...`, plus Testnet Mock `USDT0` SAC deployed in `deploy-testnet.sh`), Blend Pool ID, and deployed MuxFlow contract IDs. Pin latest verified stack (`next@16.5.1`, `react@19.3.1`, `tailwindcss@4.3.5`, `@stellar/stellar-sdk@17.5.0`, `@blend-capital/blend-sdk@4.0.0`, `@creit.tech/stellar-wallets-kit@2.8.0`, `@stellar/freighter-api@6.0.1`, `vitest@5.1.2`, `zod@4.6.7`, `typescript@7.0.2`).

### EPIC-2: Soroban Smart Contracts (`soroban-sdk 30.0.0`) (Owner: Soroban SC Engineer)
- **T2.1** Scaffold `contracts/mock-yield-vault` implementing Blend-identical `submit(from, spender, to, requests)` + `get_position` + `fund_yield_buffer` + unit tests.
- **T2.2** Implement `contracts/muxflow-treasury` (`storage.rs`, `types.rs`, `error.rs`, `blend.rs`, `lib.rs`) enforcing zero `W...` storage keys, Path B `pay_invoice(MuxedAddress)`, Path A `reconcile_and_sweep` with on-chain unallocated balance check, `withdraw_yield`, and TTL extension.
- **T2.3** Implement full `SC-01..SC-10` Rust test suite (`cargo test`) covering happy paths, negative CAP-84 checks, double-pay prevention, and auth boundaries.
- **T2.4** Write `scripts/deploy-testnet.sh`, deploy both contracts to Stellar Testnet, configure asset routes (XLM & Blend USDC → Live Blend V2; Circle EURC/USDC/USDT0 → MockYieldVault), and record verifiable tx hashes.

### EPIC-3: `@muxflow/w-compat` SDK & ERP Webhooks (Owner: SDK / Backend Engineer)
- **T3.1** Implement `strkey.ts` (`detectAddressKind`, `validateStellarAddress`, `encodeInvoiceAddress`, `decodeInvoiceAddress`, `isValidWAddress`) on `@stellar/stellar-sdk@^17.5.0`.
- **T3.2** Implement `events.ts` (`parseSacTransferEvent`) supporting both legacy scalar `i128` and CAP-84 `Map { amount, to_muxed_id }` XDR events.
- **T3.3** Implement `wallet-probe.ts` (`probeSdkWCompat`, `probeRpcWCompat`) and `webhook.ts` (`buildErpWebhookPayload`, `signWebhookPayload`, `verifyWebhookSignature`).
- **T3.4** Author ERP templates (`xero-invoice-paid.json`, `quickbooks-payment.json`, `jurnal-mekari-id.json`, `express-webhook-receiver.ts`) + complete API `README.md`.
- **T3.5** Write comprehensive Vitest unit test suite (`strkey.test.ts`, `events.test.ts`, `webhook.test.ts`) with edge cases (`0n`, `u64::MAX`, corrupted CRC16, replay timestamps).

### EPIC-4: `npx muxflow-demo` Judge CLI (Owner: SDK / Backend Engineer)
- **T4.1** Build `packages/muxflow-demo` executable CLI with flags (`--asset`, `--path`, `--mock-vault`, `--contract`).
- **T4.2** Implement live 6-step Testnet run (generate 3 `W...` addresses → Friendbot fund → Path A direct SAC transfer + Path B atomic `pay_invoice` → RPC `getEvents` verification → Blend yield check → HMAC webhook verification → printable Stellar Expert links).
- **T4.3** Test clean execution via `pnpm --filter muxflow-demo start` and `npx` tarball dry-run.

### EPIC-5: Web Merchant Dashboard, POS & Reconciler API (Owner: Frontend & POS Engineer)
- **T5.1** Scaffold `apps/web` (Next.js App Router, TypeScript, Tailwind, `next.config.ts` with `cpus: 4, workerThreads: false`, Freighter / Stellar Wallets Kit).
- **T5.2** Build backend API routes: `/api/invoices` (CRUD + deterministic `W...` minting), `/api/reconciler` (Soroban RPC `getEvents` poller + Path A `reconcile_and_sweep` trigger), `/api/webhooks` (HMAC dispatcher + live log), `/api/demo-pay` (1-click Testnet Demo Buyer for judges without funded Freighter).
- **T5.3** Build Merchant Treasury Dashboard (`/`) & Invoice Ledger (`/invoices`) with live Blend APY, `[LIVE BLEND V2]` vs `[MOCK VAULT]` badges, and `Withdraw Yield` action.
- **T5.4** Build Cashier POS (`/pos`) + Printable QR Standee view (`/pos/standee`) with real-time polling/SSE transitioning to full-screen emerald **"Reconciled + Earning Blend Yield"** on settlement.
- **T5.5** Build interactive `@muxflow/w-compat` Playground (`/compat`) for live address inspection & wallet/RPC probing.

### EPIC-6: QA, Security Audit, Deployment & Pitch (Owners: QA/Security Auditor + DevRel Lead)
- **T6.1** Run adversarial smart contract + SDK security review (auth, checked math, CAP-84 key invariants, webhook HMAC timing-safe compare, zero PII grep).
- **T6.2** Execute full E2E verification on Stellar Testnet across Web Dashboard, POS, Reconciler, and `npx muxflow-demo`.
- **T6.3** Deploy `apps/web` publicly (zero personal branding), verify CSP & zero console errors, publish root `README.md` with real tx hashes.
- **T6.4** Print QR Standee, record 3-minute demo video following playbook, and submit on DoraHacks by **28 Dec 2026**.

---

## 3. Dependency DAG (Parallelism Opportunities)

```mermaid
flowchart TD
    E1["EPIC-1: Foundation & Toolchain\n(Principal Architect)"]
    E2["EPIC-2: Soroban Contracts\n(SC Engineer)"]
    E3["EPIC-3: @muxflow/w-compat SDK\n(SDK Engineer)"]
    E4["EPIC-4: npx muxflow-demo CLI\n(SDK Engineer)"]
    E5["EPIC-5: Next.js Dashboard + POS\n(Frontend/POS Engineer)"]
    E6["EPIC-6: QA Audit, Deploy & Pitch\n(QA Auditor + DevRel Lead)"]

    E1 --> E2
    E1 --> E3
    E2 --> E4
    E3 --> E4
    E2 --> E5
    E3 --> E5
    E4 --> E6
    E5 --> E6
```

> **Key Parallelism Insight:** Immediately after **EPIC-1** finishes (Day 1), **EPIC-2 (Rust Contracts)** and **EPIC-3 (`@muxflow/w-compat` TypeScript SDK)** run **100% in parallel** with zero file overlap! Once contracts are deployed to Testnet, **EPIC-4 (CLI)** and **EPIC-5 (Next.js Web/POS)** also run **100% in parallel**!

---

## 4. Risk Register & Mitigations

| Risk | Likelihood | Impact | Mitigation |
| :--- | :---: | :---: | :--- |
| Blend Testnet V2 pool reserve paused / asset cap reached | Medium | High | Probe `CCEB...` on Day 1; keep `MockYieldVault` with identical `submit()` ABI ready as automatic/flag fallback + full transparency. |
| `stellar-cli 26.0.0` fails on Protocol 30 `W...` XDR | High | High | Upgrade to `stellar-cli 30.0.1` in Task T1.2 before writing a single deploy script. |
| Freighter browser extension rejects raw `W...` in some UI flows | Medium | Medium | Detect via `@muxflow/w-compat` probe; support Path B `pay_invoice` + 1-click Testnet Demo Buyer button in POS so judges never get blocked. |
| Laptop 14GB RAM OOM during parallel Next.js + Rust builds | Medium | High | Enforce `experimental: { cpus: 4, workerThreads: false }` in `next.config.ts`; never run `cargo build` and `next build` simultaneously inside the same host without staggered swarm gates. |
| Time crunch before Dec 29 | Low | High | Strict MoSCoW scope + feature freeze on Dec 26 (3 days before deadline). |

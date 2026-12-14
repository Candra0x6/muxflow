# 06 — Product Requirements Document (PRD): MuxFlow

> **Owner Role:** Product Manager  
> **Version:** 1.0 (Full Orbit Hackathon Baseline — 14 Dec 2026)  
> **One-Sentence Pitch:** *MuxFlow gives every merchant invoice and fintech customer a unique CAP-84 `W...` smart-contract deposit address from a single contract with zero per-customer deployment rent, then automatically routes incoming stablecoins into Blend v2.1 yield.*

---

## 1. Problem Statement

Before Stellar Protocol 30 "Bell" (CAP-84, Nov 23, 2026), smart-contract accounts (`C...`) could not carry a multiplexing ID. Merchants, B2B exporters, exchanges, and fiat-to-crypto ramps faced an ugly trilemma:
1. **Deploy 1 smart contract per customer/invoice** → unsustainable ledger rent, key management sprawl, and slow onboarding.
2. **Use classic `G...` accounts + manual Memos** → frequent empty/typo memos causing manual support tickets, stuck deposits, and inability to trigger programmable Soroban treasury/DeFi logic natively.
3. **Leave settled stablecoin float idle** → merchants holding EURC/USDC/USDT0 between export invoice payouts lose 4–8% APY in idle treasury capital.

---

## 2. Target Personas

### Persona 1: Budi — Specialty Coffee Exporter (Primary Demo Persona)
- **Context:** Runs a specialty coffee export business in Central Java, Indonesia, billing European and US roasteries in **EURC** and **USDC** (50–300 invoices/month).
- **Pain:** Previously paid heavy wire fees or chased buyers who forgot Stellar memos; idle stablecoin balances earned 0% until monthly IDR conversion.
- **Goal:** Generate an instant QR/address per invoice on a tablet/phone POS or dashboard, confirm payment in ~5 seconds automatically synced to Jurnal/Xero, and earn Blend yield automatically while funds wait for supplier payout.

### Persona 2: Fintech / Anchor Treasury Ops Engineer
- **Context:** Runs an on/off-ramp or custodial exchange serving 100,000+ users on Stellar.
- **Pain:** Cannot deploy 100,000 individual smart contracts; needs deterministic virtual deposit addresses (`W...`) mapped to internal user/invoice IDs + reliable webhook events for ERP reconciliation.
- **Goal:** Single audited treasury contract, instant CAP-84 `to_muxed_id` event indexing, HMAC-signed webhooks, and liquidity yield routing.

### Persona 3: Stellar Ecosystem Developer / Hackathon Judge
- **Context:** Integrating Protocol 30 Bell `W...` addresses into an existing wallet or dApp—or evaluating MuxFlow remotely.
- **Pain:** Uncertainty around `W...` strkey validation (`0xb0`), CAP-84 host rules, and wallet support gaps.
- **Goal:** Drop-in `@muxflow/w-compat` library with crystal-clear API & tests, plus a 1-command `npx muxflow-demo` that proves every claim on Testnet in <30 seconds.

---

## 3. Functional Requirements (MoSCoW)

### MUST HAVE (P0 — Non-Negotiable for Submission)

| ID | Feature | User Story & Acceptance Criteria |
| :--- | :--- | :--- |
| **FR-01** | **Single-Contract Deterministic `W...` Minting** | Merchant enters invoice amount, currency (`XLM` / `USDC` / `EURC` / `USDT0`), and buyer ref → app immediately generates a unique 69-char `W...` address (`encodeInvoiceAddress(treasuryId, u64)`) with **zero on-chain deployment tx**. Decoding `W...` always returns `(treasuryId, invoiceId)`. |
| **FR-02** | **Dual-Path CAP-84 On-Chain Settlement** | Supports **(A)** direct SAC `transfer(from, W..., amount)` picked up by the Soroban RPC Reconciler (`to_muxed_id`) and swept via `reconcile_and_sweep`, AND **(B)** single-tx `pay_invoice(from, W..., asset, amount)` directly on `MuxFlowTreasury`. |
| **FR-03** | **Automatic Blend v2.1 Yield Routing (+ Transparent Fallback)** | Settled `XLM` & Blend Testnet `USDC` automatically route to **live Blend Testnet V2 Pool** (`CCEB...`); `EURC` / Circle `USDC` / `USDT0` route to our Blend-ABI-identical `MockYieldVault` with an explicit UI/CLI badge. |
| **FR-04** | **Treasury Withdrawal (Principal + Yield)** | Merchant can trigger `withdraw_yield(asset, amount, dest)` from the dashboard to pull funds + accrued yield back to their connected Freighter wallet. |
| **FR-05** | **Cashier POS Mode & Printable QR Standee** | Dedicated `/pos` full-screen mobile/tablet-friendly screen: enter invoice amount & asset → displays large scannable QR code (`W...` + SEP-0007 / Checkout deep link) + printable table standee card → automatically transitions to bright emerald **"Reconciled + Earning Blend Yield"** screen with tx link within **1 ledger (~5s)** of payment. |
| **FR-06** | **`@muxflow/w-compat` Library + Test Suite** | Standalone workspace package with `encodeInvoiceAddress`, `decodeInvoiceAddress`, `validateStellarAddress`, `parseSacTransferEvent`, `probeRpcWCompat`, `buildErpWebhookPayload`, `signWebhookPayload`, `verifyWebhookSignature`, and 100% passing Vitest unit tests. |
| **FR-07** | **ERP / Accounting Webhook Dispatcher & Inspector** | On reconciliation, fires (or previews & tests) an HMAC-SHA256 signed webhook matching Xero/QuickBooks/Jurnal double-entry templates, with live delivery inspector in the dashboard. |
| **FR-08** | **`npx muxflow-demo` Clone-and-Run CLI** | Single command generates 3 `W...` addresses on 1 contract, funds a fresh Testnet buyer via Friendbot, pays all 3 invoices (covering Path A + Path B), verifies CAP-84 `to_muxed_id` + Blend yield, and prints clickable Stellar Expert links. |

### SHOULD HAVE (P1 — High Impact Polish)

| ID | Feature | Acceptance Criteria |
| :--- | :--- | :--- |
| **FR-09** | **Live `@muxflow/w-compat` Playground Page (`/compat`)** | Interactive tester in the web app where judges can paste any `G...`, `C...`, `M...`, `W...` address, inspect raw `0xb0` byte breakdown, round-trip encode/decode `u64` IDs, and probe Freighter / Soroban RPC `W...` compatibility live. |
| **FR-10** | **1-Click Demo Payer Simulator in POS** | For judges without a funded Testnet Freighter wallet on hand, POS includes a clearly labeled **"Pay with Testnet Demo Buyer (Friendbot)"** button alongside real Freighter signing so any judge can trigger the 5-second green POS flash live in 1 click! |
| **FR-11** | **CSV / Jurnal Accounting Export** | One-click download of reconciled invoices + yield ledger entries as CSV / JSON. |

### WON'T HAVE (Explicit Anti-Scope for Hackathon)
- Mainnet real-money custody / KYC / fiat bank off-ramp rails.
- Custom ESP32 firmware in P0 (documented only as an optional hardware extension note).
- Multi-tenant organization RBAC / OAuth login (single merchant admin wallet via Freighter + Demo Testnet Mode is cleaner for judges).

---

## 4. Non-Functional Requirements

| Category | Target |
| :--- | :--- |
| **Settlement Latency** | UI reflects `PAID + YIELDING` within **≤ 7 seconds** (1 Stellar ledger close ~5s + ≤2s RPC poll). |
| **CAP-84 Correctness** | Zero `MuxedAddress` storage keys; 100% of contract & SDK unit tests passing in CI. |
| **Visual Craft** | Crisp, institutional fintech aesthetic (clean typography, high-contrast emerald settlement state, zero generic AI-purple slop, responsive on both desktop & mobile POS). |
| **Build Safety** | Next.js `cpus: 4, workerThreads: false`; clean `pnpm build` & `cargo test` with zero errors. |
| **Transparency & Privacy** | Explicit `[LIVE BLEND V2]` vs `[MOCK VAULT]` badges everywhere; zero personal names/emails in deployed UI/metadata. |

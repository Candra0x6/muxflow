# 01 — Hackathon Brief & Winning Strategy: Stellar Hacks: Full Orbit

> **Source Verified:** `devgrantsdaily.com/items/2026-12-11-stellar-hacks-full-orbit/` & DoraHacks `stellar-hacks-full-orbit` (checked 14 Dec 2026)

---

## 1. Event Snapshot & Official Rules

| Field | Verified Detail |
| :--- | :--- |
| **Hackathon Name** | **Stellar Hacks: Full Orbit** (2026 Season Finale) |
| **Organizer** | Stellar Development Foundation (SDF) — hosted on DoraHacks |
| **Theme** | Open — any project running on Stellar Testnet or Mainnet |
| **Inspiration Track Aligned** | Official *Spicy Idea*: **"One contract, a million deposit addresses"** (CAP-84 Muxed Contract Addresses) |
| **Submission Window** | **14 December 2026 → 29 December 2026** (15 days total) |
| **Prize Pool** | **$10,000 USD** paid in XLM across 10 places: **1st $3,000**, 2nd $2,000, 3rd $1,250, 4th $1,000, 5th $750, 6th–10th $400 each |
| **Eligibility & Verification** | 18+, worldwide (excl. sanctioned jurisdictions). Winning payees complete Didit ID/selfie + W-8BEN/W-9 within 14 days. |
| **Ownership** | Entrants retain full IP & choose their own open-source license (MIT recommended). |

### Hard Compliance Rules (Zero-Disqualification Guardrails)
1. **Fresh Git History:** Only work completed during **Dec 14–29, 2026** counts. Initialize clean git commits starting Dec 14, 2026.
2. **Verifiable On-Chain Evidence:** Must include live **Stellar Testnet contract IDs** and **real transaction hashes** (never mocked or borrowed tx hashes).
3. **Radical Transparency:** Any mocked/fallback component (specifically our optional `MockYieldVault` for Circle Testnet EURC/USDT0 when Blend's Testnet pool only lists Blend Testnet USDC/XLM) must be **explicitly documented in `README.md`** and visually badged in the UI.
4. **Independent Verifiability:** "Anything judges cannot independently confirm counts as not done." Therefore, `npx muxflow-demo` + live hosted URL + Stellar Expert links are **P0 mandatory deliverables**.

---

## 2. Judging Rubric & Target Score Breakdown (100 Points)

| Criterion | Weight | Tie-Breaker? | What Judges Check | MuxFlow Target | How We Earn Near-Max Score |
| :--- | :---: | :---: | :--- | :---: | :--- |
| **Working Product** | **30 pts** | **YES (Primary)** | Builds, runs, matches README claims end-to-end on Testnet | **29/30** | Live Testnet `MuxFlowTreasury` + live Blend Testnet V2 supply + live Web/POS Dashboard + 1-command `npx muxflow-demo` that executes 3 real `W...` deposits & verifies reconciliation in <20s. |
| **Innovation** | **25 pts** | No | New to Stellar or genuine creative twist on latest protocol features | **24/25** | First composable **Protocol 30 Bell (CAP-84)** product combining `W...` single-contract invoice routing + **Blend v2.1** auto-yield + **EURC/USDC/USDT0** multi-asset settlement + **`@muxflow/w-compat`** ecosystem compatibility toolkit. |
| **Market Fit** | **25 pts** | No | Clear target user with urgent pain & realistic adoption path | **24/25** | Solves a concrete, painful enterprise & exporter problem (B2B cross-border invoices, exchanges, on/off-ramps paying contract rent per user or losing funds to missing memos), plus gives idle merchant float automatic DeFi yield. |
| **Code Quality** | **20 pts** | No | Structured, tested, documented so another developer trusts & builds on it | **19/20** | Clean pnpm + Cargo monorepo, `@muxflow/w-compat` with full TypeScript types, strict CAP-84 strkey (`W...`/`C...`/`M...`) unit tests, Rust Soroban unit & integration tests (incl. negative tests for CAP-84 storage key rejection), OpenAPI/Webhook docs, CI workflow. |
| **TOTAL** | **100 pts** | — | — | **96/100** | Raises `Code Quality` (the weakest link in initial self-audit: 18→19/20) by making `@muxflow/w-compat`, test suites, and ERP webhook templates first-class citizens. |

---

## 3. Target Judge Profiles & Connection Cards

Tailor the README, architecture diagram, and 60-second demo so each judge archetype sees immediate technical & ecosystem value:

| Judge / Archetype | Primary Lens | What MuxFlow Shows Them |
| :--- | :--- | :--- |
| **Justin Rice** *(VP of Ecosystem, SDF)* | Builder pathways, merchant/anchor onboarding, ecosystem-wide reuse | `@muxflow/w-compat` isn't just an app—it's a **public-good developer library** helping every wallet, anchor, and dApp safely adopt Protocol 30 `W...` addresses. |
| **Nick Gilbert** *(Stablecoins & Institutional Settlement)* | EURC / USDC / USDT0 multi-currency settlement, capital efficiency | Merchant accepts multi-currency invoices (EURC for EU buyers, USDC/USDT0 for global) into one treasury contract, immediately turning idle settlement float into Blend v2.1 yield. |
| **Tori Samples** *(Payments Ops & Enterprise Reconciliation)* | Bulk payment operations, zero-memo errors, ERP/accounting reconciliation | Deterministic `invoice_id -> W...` eliminates empty/typo memos completely; CAP-84 `to_muxed_id` transfer events trigger instant HMAC-signed ERP webhooks (Xero/QuickBooks/Jurnal-compatible JSON payload). |
| **Alex Cordeiro** *(Developer Experience & SDK Adoption)* | `@stellar/stellar-sdk 17.4+`, `soroban-sdk 30.0.0`, CAP-84 correctness | Textbook-clean usage of `StrKey.encodeMuxedContract`, `Address.muxedContract()`, `MuxedAddress` in Soroban Rust, strict compliance with CAP-84 storage-key & plain-`Address` rules, plus `npx muxflow-demo` DX. |

---

## 4. High-Risk Judge Questions & Sharp Technical Answers

| Critical Judge Question | Verified Technical Answer (Backed by CAP-84 Spec & Our Code) |
| :--- | :--- |
| **"Do you store `W...` muxed addresses as contract storage keys?"** | **No.** Per CAP-84 (`SC_ADDRESS_TYPE_MUXED_CONTRACT`), muxed addresses are strictly rejected by the Soroban host as storage keys and by functions taking plain `Address`. Our contract accepts `MuxedAddress` in `pay_invoice`, asserts `to.address() == current_contract_address()`, extracts `u64` via `to.id()`, and keys persistent storage strictly by `DataKey::Invoice(u64)`. |
| **"Soroban SAC `transfer` has no receiver callback hook—how does a plain `W...` transfer trigger auto-yield?"** | We implement a **Dual-Path Settlement Architecture**: **(1) Direct `W...` Path** for any external wallet/exchange sending a standard SAC `transfer(from, W..., amount)`: our Soroban RPC Reconciler indexes the native CAP-84 `transfer` event (`data.map.to_muxed_id`), verifies the contract's unallocated SAC balance delta on-chain, and invokes `reconcile_and_sweep(invoice_id)` in the next ledger (~5s) to mark `PAID` and supply into Blend. **(2) Atomic Checkout Path** (`pay_invoice(from, to: MuxedAddress, ...)`): our POS/SDK executes transfer, reconciliation, and Blend supply atomically in a single transaction! |
| **"What if a user's wallet doesn't support `W...` yet?"** | That's why we built **`@muxflow/w-compat`**. It detects wallet/SDK `W...` support, validates `W...` vs `C...` vs `M...` strkeys, and provides a graceful fallback: if a legacy wallet rejects `W...`, MuxFlow Checkout automatically falls back to invoking `pay_invoice` with the base `C...` + explicit `u64` invoice ID or surfaces a clear compatibility badge. |
| **"Does Blend Testnet support Circle's Testnet EURC & USDT0?"** | We verified `blend-utils/testnet.contracts.json`: Blend's live Testnet V2 pool (`CCEB...`) lists Blend Testnet USDC (`CAQC...`) and XLM (`CDLZ...`). MuxFlow routes those assets **directly to the live Blend Testnet V2 pool**, and transparently switches to our Blend-interface-compatible `MockYieldVault` for Circle Testnet EURC / USDT0—clearly badged in UI, CLI, and README. |

---

## 5. Strategic Priorities (Non-Negotiable Build Order)

1. **Prove CAP-84 & Blend v2.1 on Testnet FIRST (Days 1–4):** Deploy `MuxFlowTreasury` (`soroban-sdk 30.0.0`), execute real `W...` transfers on Stellar Testnet, confirm `to_muxed_id` event indexing, and execute a real cross-contract `submit(SupplyCollateral)` to Blend Testnet V2.
2. **Ship `@muxflow/w-compat` + Test Suite + ERP Webhooks SECOND (Days 4–6):** Lock in 19–20/20 on Code Quality before polishing UI.
3. **Ship `npx muxflow-demo` THIRD (Days 6–8):** Guarantee a flawless zero-setup verification path for remote judges.
4. **Ship Merchant Dashboard + Mobile/Web POS + Printable QR Standee FOURTH (Days 8–11):** Make the visual demo unmistakable, crisp, and fast (<5s green confirmation).
5. **Security Audit, E2E Verification, Video Pitch & DoraHacks Submission (Days 12–15):** Leave 3 full buffer days before the Dec 29 deadline.

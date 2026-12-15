# MuxFlow

> **Single-Contract Million-Invoice Settlement Engine via CAP-84 `W...` Muxed Contract Addresses with Blend v2.1 Auto-Yield.**

[![Stellar Protocol 30 Bell](https://img.shields.io/badge/Stellar-Protocol%2030%20Bell%20(CAP--84)-14b8a6?style=flat-square)](https://stellar.org)
[![Blend v2.1 Live Testnet](https://img.shields.io/badge/Blend%20v2.1-Live%20Testnet%20Pool-6366f1?style=flat-square)](https://stellar.expert/explorer/testnet/contract/CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF)
[![QA & Security Audit](https://img.shields.io/badge/QA%20%26%20Security%20Audit-G2%20%7C%20G3%20%7C%20G3b%20%7C%20G3c%20PASS-10b981?style=flat-square)](docs/04-execution/qa-audit-report.md)
[![90s Replication: AGENTS.md](https://img.shields.io/badge/AI%20%26%20Dev%20Onboarding-AGENTS.md%20(90s)-0700ff?style=flat-square)](AGENTS.md)
[![License: MIT](https://img.shields.io/badge/License-MIT-slate?style=flat-square)](#license)

Built for **Stellar Hacks: Full Orbit** (*"One contract, a million deposit addresses"*), **MuxFlow** lets merchants, cross-border exporters, payment ramps, and AI agents deploy **one single Soroban treasury contract** (`C...`) and deterministically mint up to $2^{64}$ unique invoice deposit addresses (`W...`, SEP-23 version byte `0xb0`) at **zero per-invoice deployment cost** and **zero per-invoice contract rent**. Every incoming settlement—whether **EURC**, **USDC**, **USDT0**, or **XLM**—is reconciled automatically by its native CAP-84 `u64` invoice ID (eliminating missing memos and double-hop USD *stablecoin sandwich* spreads), routed into **Blend v2.1** yield pools, and emitted as an **HMAC-SHA256 signed, double-entry balanced ERP webhook** (Xero, QuickBooks, Jurnal Mekari).

To accelerate ecosystem-wide adoption of Protocol 30, MuxFlow ships **`@muxflow/w-compat`** (a standalone TypeScript CAP-84 `W...` compatibility toolkit), **`muxflow-demo`** (a zero-config CLI that executes and verifies 3 live `W...` settlements on Stellar Testnet in under 30 seconds), and **[`AGENTS.md`](AGENTS.md)** so any Stellar developer or AI coding agent can replicate the entire Protocol 30 workflow in **under 90 seconds**.

---

## Why MuxFlow?

| Legacy Approach | Pain Point | How MuxFlow Solves It (Protocol 30 CAP-84) |
| :--- | :--- | :--- |
| **1 Contract per Customer / Invoice** | High deployment gas + unbounded Soroban state rent for millions of invoices | **1 single `MuxFlowTreasury` contract (`C...`)** serves up to $2^{64}$ unique `W...` addresses with zero deployment overhead |
| **Classic Account + Memo Routing** | Buyers & exchanges routinely omit or mistype memos, causing manual reconciliation backlogs | Invoice ID is cryptographically embedded in the 69-char **`W...` StrKey** (`0xb0` + CRC16-XModem) and emitted on-chain as `to_muxed_id` |
| **Idle Merchant Stablecoin Float** | Settled funds sit idle in hot wallets earning 0% while waiting for treasury sweeps | Automatically routes eligible deposits directly into **Blend v2.1** (`SupplyCollateral`) and tracks live yield balances |
| **Wallet & Ecosystem Fragmentation** | Not all wallets/exchanges accept `W...` send addresses yet | **`@muxflow/w-compat`** detects SDK/RPC/wallet `W...` readiness and cleanly selects Direct `W...`, Atomic `pay_invoice`, or `C...` fallback |

---

## Dual-Path Settlement Architecture

Soroban Stellar Asset Contract (SAC) `transfer` does not invoke a receiver callback hook. MuxFlow handles **both** external wallet transfers and one-click checkout atomically via a **Dual-Path Settlement Architecture**:

```mermaid
flowchart LR
    subgraph Merchant["Merchant / Counter POS / ERP"]
        GEN["Generate Deterministic W... Address (C... + u64 Invoice ID)"]
        POS["Counter POS (/pos) & Printable QR Standee (/pos/standee)"]
        ERP["ERP Accounting Receiver (Xero / QuickBooks / Jurnal)"]
    end

    subgraph PathA["Path A: External Wallets & Exchanges (Direct W... Transfer)"]
        WALLET_A["Any CAP-84 Wallet (Freighter v6+ / CLI)"]
        SAC_A["Stellar Asset Contract transfer(from, W..., amount)"]
        IDX["Soroban RPC Reconciler (Indexes CAP-84 data.map.to_muxed_id)"]
    end

    subgraph PathB["Path B: MuxFlow POS & SDK (Single-TX Atomic Settlement)"]
        WALLET_B["POS / Checkout / muxflow-demo"]
        PAY_B["MuxFlowTreasury::pay_invoice(from, to: MuxedAddress, asset, amount)"]
    end

    subgraph OnChain["Single Soroban Contract (Protocol 30 Bell)"]
        TREASURY["MuxFlowTreasury (CA5JCGEK...DKTZ) — Storage: DataKey::Invoice(u64)"]
        ROUTER{"Asset Yield Route"}
        BLEND["Live Blend Testnet V2 Pool (XLM & Blend USDC)"]
        MOCK["MockYieldVault Fallback (Circle USDC, EURC, Testnet USDT0)"]
    end

    GEN --> POS
    GEN --> WALLET_A
    GEN --> WALLET_B

    WALLET_A --> SAC_A
    SAC_A -->|"Emits transfer + to_muxed_id"| IDX
    SAC_A -->|"Credits SAC Balance"| TREASURY
    IDX -->|"reconcile_and_sweep(invoice_id) (~5s)"| TREASURY

    WALLET_B --> PAY_B
    PAY_B -->|"1 TX: assert to.address()==self, pull SAC, mark PAID"| TREASURY

    TREASURY --> ROUTER
    ROUTER -->|"LIVE BLEND V2"| BLEND
    ROUTER -->|"MOCK VAULT FALLBACK"| MOCK

    TREASURY -->|"HMAC-SHA256 Signed Double-Entry Webhook"| ERP
    TREASURY -->|"~5s Green Confirmation"| POS
```

1. **Path A — Direct `W...` Transfer + RPC Reconciler (`~5s` next-ledger sweep):** Any external CAP-84 wallet sends a standard SAC `transfer(from, W..., amount)`. The Soroban RPC Reconciler filters native CAP-84 `transfer` events (`data.map.to_muxed_id`), verifies on-chain solvency (`live_balance - accounted_idle >= amount`), and invokes `reconcile_and_sweep(invoice_id)` to mark the invoice `PaidAndYielding` and sweep funds into yield.
2. **Path B — Atomic `pay_invoice` (Single Transaction):** The MuxFlow POS, Web Checkout, and CLI call `MuxFlowTreasury::pay_invoice(from, to: MuxedAddress, asset, amount)`. In **one atomic transaction**, the contract verifies `to.address() == current_contract_address()`, extracts `invoice_id = to.id()`, pulls tokens via SAC `transfer`, records `DataKey::Invoice(u64)`, and supplies directly into Blend v2.1 (or `MockYieldVault` for Testnet fallback assets).

---

## Editorial Landing Page & Two-Sided Blueprint Dashboard (`@muxflow/web`)

Built as a Swiss-architectural **Editorial Landing Page (`/`)** paired with a **Two-Sided Blueprint Dashboard** under `(app)`, the Next.js 16 web application unifies **Developer Infrastructure** (core SDK, single-contract registry, CAP-84 event indexer, ERP webhooks, and 3-column interactive API docs) with a real-world **Business Reference Application** (Merchant Home Overview, Balances & Yield, Invoices, Counter POS, and ESP32 Hardware Simulator) sharing the exact same live Stellar Testnet ledger state.

### Public Entry
| Route | Surface | Key Capabilities |
| :--- | :--- | :--- |
| **`/`** | **Editorial Landing Page** | Architectural product narrative with **live Stellar Testnet Protocol 30 & Blend v2.1 telemetry**, Dual-Path CAP-84 settlement breakdown, transparent yield routing overview, and direct entry into `/dashboard`, `/pos`, and `/developers/docs` |

### Side A — Business Reference App *(Zero-Jargon Merchant Operations · `(app)`)*
| Route | Surface | Key Capabilities |
| :--- | :--- | :--- |
| **`/dashboard`** | **Visual Business Home** | Clean, zero-jargon merchant overview: 3 big KPIs (`Total Received`, `Earning Yield ~4.8% APY`, `Paid Invoices`), interactive **Recent Payments Bar Chart**, **Stacked Money Flow Bar**, and 4-column recent invoices table |
| **`/balances`** | **Balances & Payouts** | Visual split bar (`Earning Now` vs `Withdrawn`), 5-currency table (`XLM`, `USDC`, `EURC`, `USDT0`) with clear `Live Pool` vs `Demo Pool` transparency badges, and Freighter **Withdraw Funds** modal |
| **`/invoices`** | **Simple Billing & QR Receipts** | Clean filterable invoice list (`All`, `Paid`, `Waiting`), `+ New Invoice` 3-field modal, visual **Slide-Over QR Receipt Drawer** (1-click Demo Pay, Copy Address, Stellar Expert receipt), and CSV export |
| **`/pos`** | **Counter POS + Mini Display** | Tap-friendly **Cashier** checkout (presets + live QR + 1-click Demo Pay / Wallet → ~5s green `Payment Received · Earning Yield`) and **Mini Display (ESP32)** hardware preview with collapsible 120-byte JSON & C++ snippet |
| **`/pos/standee`** | **Printable A6 QR Standee** | Clean print-ready (`@media print`) counter acrylic/card standee with scannable `W...` QR, base `C...` contract, and yield badge |

### Side B — Developer Infrastructure *(Core SDK, Indexer & Interactive Docs · `(app)`)*
| Route | Surface | Key Capabilities |
| :--- | :--- | :--- |
| **`/developers`** | **Developers Overview** | 3-step quickstart (`@muxflow/w-compat`, `encodeInvoiceAddress`, `npx muxflow-demo`), live Soroban RPC Protocol 30 health & latency, 24h CAP-84 event volume, and webhook delivery rate |
| **`/developers/contracts`** | **Contracts & API Keys** | Single-contract registry (`MuxFlowTreasury`, `MockYieldVault`, Blend V2, all 5 SACs), **Batch `W...` Mint Simulator** (generate 5 to 1,000,000 deterministic `W...` addresses locally in `<5ms` at `0 stroops` rent), and masked HMAC webhook signing secret |
| **`/developers/webhooks`** | **ERP Webhooks** | Configured accounting endpoints (`Jurnal Mekari`, `Xero`, `QuickBooks`, custom), live `200 OK` delivery log, `X-MuxFlow-Signature` inspector, **Send Test Webhook**, **Verify Signature**, and **1-Byte Tamper Simulation** |
| **`/developers/events`** | **CAP-84 Events & Indexer** | Live Soroban RPC `getEvents` feed (`sac.transfer.muxed`, `muxflow.reconcile`, `muxflow.yield_in`) with expandable JSON payloads showing decoded `to_muxed_id`, reconstructed `W...`, and Stellar Expert links |
| **`/developers/w-compat`** | **`@muxflow/w-compat` Lab** | StrKey `0xb0`/`0x10`/`0x60`/`0x30` byte & CRC16 inspector, `C... + u64 → W...` encoder, live **Probe Soroban Testnet RPC (Protocol 30)**, and `WALLET_COMPAT_MATRIX` *(legacy `/compat` redirects here via `307`)* |
| **`/developers/docs`** | **3-Column Interactive API Docs** | Stripe-style 3-column reference (persona-grouped outline · parameter/ABI tables · sticky dark code panel with **`cURL`**, **`TypeScript SDK`**, **`Soroban Rust`**, **`ESP32 C++`** tabs + inline **"Run Live Request"** execution against live Testnet APIs) |

### Persistent `(app)` Blueprint Shell (Stripe Sidebar Layout × Arche Style)
- **Fixed Left Sidebar (`244px`) & Slim Topbar (`⌘K`, `+ Create`, `LedgerPill`, Freighter):** Clean Stripe-inspired two-sided sidebar separating **Business** (everyday zero-jargon merchant tools) from **Developers** (full Protocol 30 SDK, Contracts, Webhooks, Events, W-Compat Lab, and 3-Col API Docs) inside the Swiss-architectural Arche Blueprint aesthetic (`#f5f5f5`, `#0700ff`, `Instrument Serif` + `Geist Mono`).
- **Context-Aware Bottom `Workbench (~)` Drawer:** Stays hidden by default on Business pages for an uncluttered cashier/merchant canvas, appears automatically across `/developers/**`, and can be toggled from *any* `(app)` page with `~` (or `` ` ``) to inspect live CAP-84 `to_muxed_id` RPC events, HMAC-SHA256 webhooks, a `W...` StrKey Inspector, and CLI snippets.
- **Command Palette (`⌘K`):** Instant jump across `/` and all 11 `(app)` routes, invoice lookup, and live `W.../C.../M.../G...` address inspection.

---

## Live Stellar Testnet Deployments & Verifiable On-Chain Proofs

All contracts and transactions below are deployed on **Stellar Testnet (Protocol 30 "Bell")**, sourced directly from [`config/testnet.json`](config/testnet.json), and independently verified via Horizon Testnet (`successful: true`) in [`docs/04-execution/qa-audit-report.md`](docs/04-execution/qa-audit-report.md).

### Deployed Contracts

| Component | Contract ID | WASM Size | Explorer |
| :--- | :--- | :---: | :--- |
| **`MuxFlowTreasury`** *(Core CAP-84 Treasury)* | `CA5JCGEKRS3YGNG4ON6NACXWKUX3HL2AR2ENKOYHNRJ2L7WCTKO3DKTZ` | 14.55 KB | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CA5JCGEKRS3YGNG4ON6NACXWKUX3HL2AR2ENKOYHNRJ2L7WCTKO3DKTZ) |
| **`MockYieldVault`** *(Blend-ABI Fallback Vault, 4.80% APY)* | `CA7F4IF2MU4FLMD7FCDRVQCQWDEZGWCSGFJAQSLBMR26IDLNACI2WYFW` | 10.52 KB | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CA7F4IF2MU4FLMD7FCDRVQCQWDEZGWCSGFJAQSLBMR26IDLNACI2WYFW) |
| **Blend Testnet V2 Pool** *(Live Third-Party Protocol)* | `CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF` | External | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF) |
| **Testnet Mock `USDT0` SAC** *(Multi-Asset Proof)* | `CCJG5FUCMS5VCOOT7TJJXZNAMAPGGGZFXLKRKBFJCF3373A47ZVVUYTO` | Native SAC | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CCJG5FUCMS5VCOOT7TJJXZNAMAPGGGZFXLKRKBFJCF3373A47ZVVUYTO) |
| **Native `XLM` SAC** | `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` | Native SAC | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC) |
| **Blend Testnet `USDC` SAC** | `CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU` | Native SAC | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU) |

> **Example CAP-84 `W...` Invoice Address** (Invoice `#1042` on `MuxFlowTreasury`):  
> `WA5JCGEKRS3YGNG4ON6NACXWKUX3HL2AR2ENKOYHNRJ2L7WCTKO3CAAAAAAAAAAECJOLI` (69 chars · version byte `0xb0` · base contract `CA5JCGEK...DKTZ` · `u64` ID `1042`).

### Verified On-Chain Testnet Transactions (Horizon `successful: true`)

| Proof Scenario | Ledger | Transaction Hash | Explorer |
| :--- | :---: | :--- | :--- |
| **Deploy `MuxFlowTreasury`** | `6249604` | `451880bb1724a830366cb98f2908925bc3a02549e99fe23cd3ce8115eb436a6e` | [View TX](https://stellar.expert/explorer/testnet/tx/451880bb1724a830366cb98f2908925bc3a02549e99fe23cd3ce8115eb436a6e) |
| **Deploy `MockYieldVault`** | `6249599` | `faf968dd3b21452e102cc63f7287d6d0efafc29457d6624e91c65113eff110c5` | [View TX](https://stellar.expert/explorer/testnet/tx/faf968dd3b21452e102cc63f7287d6d0efafc29457d6624e91c65113eff110c5) |
| **Deploy Testnet `USDT0` SAC** | `6249593` | `82a4c8738a555cf4990b13121fab736ed706c4e2c0ec46754d2ba6fe34af9624` | [View TX](https://stellar.expert/explorer/testnet/tx/82a4c8738a555cf4990b13121fab736ed706c4e2c0ec46754d2ba6fe34af9624) |
| **Configure Asset Routes** *(Blend V2 + MockVault)* | `6249607` | `de11b47d26f199261fab9fe4a83dae7d13c6443da5a7cf7f736c20a5809d1c76` | [View TX](https://stellar.expert/explorer/testnet/tx/de11b47d26f199261fab9fe4a83dae7d13c6443da5a7cf7f736c20a5809d1c76) |
| **Path B Atomic `pay_invoice` → Live Blend V2 Supply** *(INV #1001, 25 XLM)* | `6249615` | `e97ce68cebfbb87d8fd0dacc306c5399f3d96565ad1fd57b7c0126d8cd674d13` | [View TX](https://stellar.expert/explorer/testnet/tx/e97ce68cebfbb87d8fd0dacc306c5399f3d96565ad1fd57b7c0126d8cd674d13) |
| **Path A Direct `W...` SAC Transfer** *(INV #1002, 15 XLM, emits `to_muxed_id: 1002`)* | `6249616` | `6e94f92881874636dfe1101fb1a03548916fd6fd53a87e3a55a430d7a96629a6` | [View TX](https://stellar.expert/explorer/testnet/tx/6e94f92881874636dfe1101fb1a03548916fd6fd53a87e3a55a430d7a96629a6) |
| **Path A `reconcile_and_sweep` → Live Blend V2 Supply** *(INV #1002, 15 XLM)* | `6249618` | `21c75ed31bff6d0b40c003ef05f0e8f883d4dd5c56a44ea772a35312c574f012` | [View TX](https://stellar.expert/explorer/testnet/tx/21c75ed31bff6d0b40c003ef05f0e8f883d4dd5c56a44ea772a35312c574f012) |
| **Multi-Asset `USDT0` Atomic `pay_invoice` → `MockYieldVault`** *(INV #1003, 50 USDT0)* | `6249619` | `1cb8106723a93bd9769ced236d5f5a3aaebe77606c80dd70eeba9f10195ceeb0` | [View TX](https://stellar.expert/explorer/testnet/tx/1cb8106723a93bd9769ced236d5f5a3aaebe77606c80dd70eeba9f10195ceeb0) |
| **Merchant `withdraw_yield` from Live Blend V2** *(10 XLM)* | `6249620` | `a60bc14956df98fee2468a84c8257409e4a579e945be9270e020da917c62a933` | [View TX](https://stellar.expert/explorer/testnet/tx/a60bc14956df98fee2468a84c8257409e4a579e945be9270e020da917c62a933) |
| **Web POS `/api/demo-pay` Live E2E → Blend V2** *(INV #1042, 5 XLM)* | `6249856` | `45fae98c777a91081b79fae35bf653d5078ea323254b049f3e26b97594f5b395` | [View TX](https://stellar.expert/explorer/testnet/tx/45fae98c777a91081b79fae35bf653d5078ea323254b049f3e26b97594f5b395) |
| **`muxflow-demo` CLI Live E2E — Path A Direct `W...`** *(INV #17972731671, 5 XLM)* | `6249905` | `0e1d4ba5974e41c7f64b7cc177209b47b9aa6a18707b6fb3b9b99db321f9b4e5` | [View TX](https://stellar.expert/explorer/testnet/tx/0e1d4ba5974e41c7f64b7cc177209b47b9aa6a18707b6fb3b9b99db321f9b4e5) |
| **`muxflow-demo` CLI Live E2E — Path B Atomic → Blend V2** *(INV #17972731672, 7 XLM)* | `6249906` | `3cf3ffcd4e19b5739df9ae96dc4f4e5d380e906f352b61c8e260fbf677878026` | [View TX](https://stellar.expert/explorer/testnet/tx/3cf3ffcd4e19b5739df9ae96dc4f4e5d380e906f352b61c8e260fbf677878026) |
| **`muxflow-demo` CLI Live E2E — Path B Atomic → Blend V2** *(INV #17972731673, 8 XLM)* | `6249907` | `0f32fb69e3bba1209daedafdba93b91c313bc72805228f9ca0699d768d849dcf` | [View TX](https://stellar.expert/explorer/testnet/tx/0f32fb69e3bba1209daedafdba93b91c313bc72805228f9ca0699d768d849dcf) |

---

## Radical Transparency: Live Blend Testnet V2 vs. `MockYieldVault` Fallback

We verified the live reserve list (`get_reserve_list`) of the official **Blend Testnet V2 Pool** (`CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF`) directly on Stellar Testnet. Its four active reserves are **Native XLM**, **Blend Testnet USDC**, **wETH**, and **wBTC**—it does **not** list Circle's Testnet `USDC`, Circle's Testnet `EURC`, or a Testnet `USDT0` asset.

Rather than hiding this limitation, MuxFlow routes each asset transparently and badges every UI screen, POS receipt, CLI output, and ERP webhook payload accordingly:

| Asset | SAC Contract ID (Testnet) | Yield Destination | UI & Webhook Badge | Why |
| :--- | :--- | :--- | :--- | :--- |
| **`XLM`** *(Native)* | `CDLZFC3S...GCYSC` | **Live Blend Testnet V2 Pool** (`CCEBVDYM...4HGF`) | **`[LIVE BLEND V2]`** | Verified live reserve in Blend Testnet V2; real `submit(SupplyCollateral)` & `WithdrawCollateral` calls executed on-chain |
| **`USDC`** *(Blend Testnet)* | `CAQCFVLO...SRCJU` | **Live Blend Testnet V2 Pool** (`CCEBVDYM...4HGF`) | **`[LIVE BLEND V2]`** | Verified live reserve in Blend Testnet V2; real Blend cross-contract calls |
| **`USDC`** *(Circle Testnet)* | `CBIELTK6...QDAMA` | **`MockYieldVault`** (`CA7F4IF2...2WYFW`) | **`[MOCK VAULT — TESTNET FALLBACK]`** | Not listed in Blend Testnet V2 `get_reserve_list`; routed through our Blend-ABI-identical fallback vault (4.80% APY) |
| **`EURC`** *(Circle Testnet)* | `CCUUDM43...4MCGZ` | **`MockYieldVault`** (`CA7F4IF2...2WYFW`) | **`[MOCK VAULT — TESTNET FALLBACK]`** | Not listed in Blend Testnet V2 `get_reserve_list`; demonstrates EU exporter multi-currency invoicing with full transparency |
| **`USDT0`** *(Testnet Mock)* | `CCJG5FUC...UYTO` | **`MockYieldVault`** (`CA7F4IF2...2WYFW`) | **`[MOCK VAULT — TESTNET FALLBACK]`** | Testnet SAC mirrors Mainnet USDT0 (`CBSJZEIO...R26YF`); demonstrates multi-asset `W...` settlement on Testnet |

On Stellar Mainnet, switching any asset from `MockYieldVault` to a live Blend v2.1 pool requires **zero contract redeployment**—just a single admin call to `set_asset_route(asset, blend_pool_address, YieldAdapterKind::BlendV2, true)`.

---

## 1-Command Judge Verification (`muxflow-demo`)

Verify MuxFlow end-to-end against live Stellar Testnet in **~25 seconds** with zero local key setup. The CLI automatically funds an ephemeral buyer via Friendbot, derives 3 deterministic `W...` addresses from the single deployed `MuxFlowTreasury` contract, executes **both Path A (Direct `W...` SAC transfer)** and **Path B (Atomic `pay_invoice` → Live Blend V2)**, parses native CAP-84 `to_muxed_id` events via topic-filtered Soroban RPC `getEvents`, verifies live Blend V2 `bToken` balance growth, and validates an HMAC-SHA256 signed ERP webhook payload:

```bash
# If published to npm:
npx muxflow-demo

# Or directly from this cloned repository (zero npm publish required):
pnpm install && pnpm build:sdk && pnpm build:cli && pnpm --filter muxflow-demo start
```

### Supported CLI Flags

```bash
pnpm --filter muxflow-demo start -- --help
# Options:
#   --asset <asset>         Asset to inspect/settle (xlm | usdc | eurc | usdt0) [default: xlm]
#   --path <mode>           Settlement path mode (both | direct | atomic)       [default: both]
#   --contract <contractId> MuxFlowTreasury contract ID (C...)                  [default: CA5J...DKTZ]
#   --rpc <url>             Soroban RPC URL                                     [default: https://soroban-testnet.stellar.org]
#   --mock-vault            Display transparent MockYieldVault fallback notice
```

---

## Local Development & Full Verification Commands

### Prerequisites
- **Node.js** `>= 20.9.0` and **pnpm** `>= 10.0.0`
- **Rust** toolchain (`wasm32v1-none` target) + **Stellar CLI** (`stellar`) for building/testing Soroban contracts

### Run Everything Locally

```bash
# 1. Install workspace dependencies
pnpm install

# 2. Run Rust Soroban smart contract unit & CAP-84 negative host-trap tests (16/16 passing)
cargo test --workspace

# 3. Build & test the @muxflow/w-compat TypeScript SDK (22/22 Vitest tests passing)
pnpm --filter @muxflow/w-compat build
pnpm --filter @muxflow/w-compat test

# 4. Run the live Testnet 3-invoice CAP-84 + Blend V2 verification CLI (<30s)
pnpm --filter muxflow-demo build
pnpm --filter muxflow-demo start

# 5. Launch the Next.js 16 Editorial Landing Page + Two-Sided Blueprint Dashboard
pnpm --filter @muxflow/web dev
# Open http://localhost:3000  (Press `~` on any `(app)` page to open the persistent Bottom Workbench Drawer)
#
#   Public Entry:
#     /                       — Editorial Landing Page (Live Protocol 30 Testnet & Blend v2.1 telemetry)
#
#   Business Reference App (`(app)`):
#     /dashboard              — Business Home Overview (Single-contract KPIs, live Blend V2 + MockVault summary)
#     /balances               — Balances & Treasury (5 assets, transparent yield badges, Freighter v6 Withdraw Yield)
#     /invoices               — Multi-Asset W... Invoices (+ Create Invoice, Slide-Over Detail Drawer, CSV export)
#     /pos                    — Counter Tablet POS + ESP32 OLED/E-Ink Simulator (live 120-byte /api/pos/status/[id])
#     /pos/standee            — Printable A6 Acrylic/Card Counter QR Standee
#
#   Developer Infrastructure (`(app)`):
#     /developers             — Developers Overview (3-step quickstart, live Soroban RPC Protocol 30 health)
#     /developers/contracts   — Contracts & Keys (Single C... registry, Batch W... Mint Simulator at 0 stroops rent)
#     /developers/webhooks    — ERP Webhooks (Jurnal Mekari / Xero / QuickBooks, HMAC verify & 1-byte tamper test)
#     /developers/events      — CAP-84 Events & RPC Indexer (Live decoded to_muxed_id stream + Stellar Expert links)
#     /developers/w-compat    — @muxflow/w-compat Lab (StrKey 0xb0 inspector, live RPC probe; /compat redirects here)
#     /developers/docs        — 3-Column Interactive API Docs (cURL / TS SDK / Rust / ESP32 C++ + live "Run Request")
```

---

## CAP-84 Technical FAQ

### 1. Do you store `W...` muxed addresses as contract storage keys?
**No.** Per CAP-84 (`SC_ADDRESS_TYPE_MUXED_CONTRACT`), the Soroban Protocol 30 host strictly traps if a `MuxedAddress` is used as a storage key or passed to functions expecting a plain `Address`.

`MuxFlowTreasury` enforces this invariant by construction:
- `pay_invoice` accepts `to: MuxedAddress`, asserts `to.address() == env.current_contract_address()`, extracts the `u64` invoice ID via `to.id().ok_or(MuxFlowError::MissingMuxedId)?`, and keys persistent storage strictly under `DataKey::Invoice(u64)` (`contracts/muxflow-treasury/src/storage.rs`).
- Verified by both a positive high-bit `u64::MAX - 7` test (`sc10_cap84_storage_uses_u64_key_not_muxed_address`) and a **`#[should_panic]` negative host-trap test** (`sc10_negative_host_traps_on_muxed_address_storage_key` — `SC-10b` in `contracts/muxflow-treasury/src/test.rs`) proving Protocol 30 traps on `MuxedAddress` keys.

### 2. Soroban SAC `transfer` has no receiver hook—how does a direct `W...` transfer enter Blend yield?
MuxFlow's **Dual-Path Settlement Architecture** covers both worlds:
- **Path A (External Wallets / Exchanges):** A plain SAC `transfer(from, W..., amount)` emits a CAP-67/CAP-84 `transfer` event with `data.map["to_muxed_id"] = u64`. Our RPC reconciler indexes the event and invokes `reconcile_and_sweep(invoice_id)`, which verifies on-chain solvency (`live_balance - accounted_idle >= amount`) before marking the invoice paid and supplying into Blend v2.1.
- **Path B (POS / Checkout / SDK):** Calls `pay_invoice(from, to: MuxedAddress, asset, amount)` to execute token pull, invoice reconciliation, and Blend `SupplyCollateral` atomically in a single transaction.

### 3. Why didn't you depend on `blend-contract-sdk` in Cargo?
`blend-contract-sdk` pins an older `soroban-sdk` (`v22`), which conflicts with **Protocol 30 `soroban-sdk 30.0.0`** required for `MuxedAddress`. Instead, `contracts/muxflow-treasury/src/blend.rs` defines the minimal Blend v2 / v2.1 `BlendRequest` / `BlendPositions` ABI structs directly on `soroban-sdk 30.0.0` with scoped `authorize_as_current_contract` sub-invocation auth—producing a lean **14.55 KB** release WASM binary that interacts natively with the live Blend Testnet V2 pool.

### 4. What happens if a payer's wallet does not yet support `W...` addresses?
[`@muxflow/w-compat`](packages/w-compat/README.md) validates `W...` / `C...` / `M...` / `G...` addresses, probes SDK and Soroban RPC CAP-84 readiness, and exposes `WALLET_COMPAT_MATRIX` + `recommendSettlementMode()` so dApps automatically choose `direct_w_transfer` (e.g., Freighter v6+), `atomic_pay_invoice` (LOBSTR / xBull / MetaMask Stellar Snap via Soroban XDR signing), or `legacy_c_fallback` for legacy exchanges.

### 5. How does `MuxFlowTreasury` handle Soroban TTL, storage limits, and CAP-88 timing?
- **Bounded State & Lazy Creation:** Generating 1,000,000 `W...` addresses writes **zero bytes on-chain**—storage is allocated lazily only when an invoice actually settles, keyed strictly by compact `DataKey::Invoice(u64)`.
- **Explicit TTL Extensions:** Every state mutation bumps `Instance` and `Persistent` TTL (`INSTANCE_LIFETIME_THRESHOLD = 17_280` ledgers, `BUMP = 518_400` ledgers / ~30 days) in `contracts/muxflow-treasury/src/storage.rs` so active treasury config and settled receipts never archive unexpectedly.
- **CAP-88 Readiness & Replay Safety:** Timestamp recording and yield math rely strictly on ledger timestamps rather than assuming fixed 5-second integer ledger intervals, and `InvoiceAlreadyPaid` + on-chain solvency deltas block duplicate or spoofed settlement replays.

### 6. Why direct EURC / USDT0 settlement instead of a USD stablecoin sandwich?
For non-US exporters (such as an Indonesian specialty coffee exporter billing European roasters in **EURC**), routing through legacy wires or a double-hop `EUR → USD → IDR` *stablecoin sandwich* costs **~1.5%–3.5%** in compounded FX spreads and correspondent fees. MuxFlow settles **EURC**, **USDT0**, or **USDC** directly into a single treasury contract and immediately earns DeFi yield on idle float until local ramp payout.

### 7. Why do autonomous AI agents & regulated RWA/SCF institutions need this Soroban contract?
- **Deterministic Machine & AI Agent Payments (`x402` / MPP):** Off-chain scripts relying on memos break on empty/mismatched memo strings and cannot atomically deploy capital. With MuxFlow, an AI agent deterministically derives a `W...` payment target, verifies settlement on-chain via `to_muxed_id`, and routes treasury proceeds directly into yield in one transaction—with full agent onboarding documented in [`AGENTS.md`](AGENTS.md).
- **Issuer Compliance & Mainnet/SCF Readiness:** `MuxFlowTreasury` routes only admin-allowlisted assets via `set_asset_route` and operates strictly through native Stellar Asset Contracts (SACs), preserving issuer-level `AUTH_REQUIRED` / `CLAWBACK` compliance controls cleanly for institutional RWA and Stellar Community Fund (SCF) audit progression.

---

## Repository Layout

```text
.
├── AGENTS.md                       # 90-second Protocol 30 replication guide & engineering invariants for developers and AI agents
├── apps/
│   └── web/                        # Next.js 16 Editorial Landing Page (/) + Stripe-Layout Arche Blueprint Dashboard ((app) + 3-Col API Docs)
├── config/
│   └── testnet.json                # Single source of truth for verified Testnet Contract IDs, Asset SACs, & Horizon TX hashes
├── contracts/
│   ├── muxflow-treasury/           # Soroban Protocol 30 (soroban-sdk 30.0.0) CAP-84 single-contract treasury + Blend v2.1 router
│   └── mock-yield-vault/           # Blend-ABI-compatible fallback vault (4.80% APY) for non-Blend Testnet assets (EURC/Circle USDC/USDT0)
├── packages/
│   ├── w-compat/                   # Public-good TypeScript SDK: CAP-84 StrKey, SAC event parser, wallet/RPC probe, HMAC ERP webhooks
│   └── muxflow-demo/               # Zero-config Testnet verification CLI (3 live W... invoices + Blend V2 delta + signed ERP webhook)
├── scripts/
│   ├── deploy-testnet.sh           # Reproducible Stellar Testnet deployment & route configuration script
│   └── seed-demo.ts                # Optional Testnet demo seeding helper
└── docs/
    ├── 01-research/                # Hackathon brief, strategy, and CAP-84 / Blend v2.1 technical research
    ├── 02-product/                 # PRD, Stripe dual-flow UX research, POS & pitch playbook, and DoraHacks submission pack (with 6 SDF Judge Cards)
    ├── 03-architecture/            # System architecture, Arche style plan, smart contract spec, and SDK/CLI/webhook spec
    └── 04-execution/               # Independent QA & Security Audit Report (Gate G2, G3, G3b & G3c PASS)
```

---

## Security & Audit Status

MuxFlow underwent four independent QA & security audit gates documented in [`docs/04-execution/qa-audit-report.md`](docs/04-execution/qa-audit-report.md):
- **Gate G2 (Core Contracts + SDK + Live Testnet):** **PASS** — `16/16` Rust tests passing, `22/22` `@muxflow/w-compat` tests passing, strict `u64` storage key & solvency delta invariants verified, `0 Critical` / `0 High`.
- **Gate G3 (Full-Stack Web + POS + Live CLI):** **PASS** — Topic-filtered Soroban RPC `getEvents` verified in live 24.3s CLI run, strict HTTPS allowlist on `/api/compat/probe`, strict `u64` & amount validation across all API routes, `0 Critical` / `0 High`.
- **Gate G3b & G3c (Two-Sided Arche Editorial Landing + Blueprint Dashboard + 3-Col API Docs):** **PASS** — `15/15` static pages, HTTP `200` verified across `/` + all 11 `(app)` routes + 6 GET APIs, `307` `/compat` redirect, `0` source maps, `0` XSS sinks, `0` PII/secrets (`0 Critical · 0 High · 0 Medium · 0 Low`).

---

## License

Released under the **MIT License**. Built by **MuxFlow Contributors** (`dev@muxflow.org`).

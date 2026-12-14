# 03 — System Architecture: MuxFlow Dual-Path Settlement & Auto-Yield Engine

> **Owner Role:** Principal Systems Architect  
> **Target Network:** Stellar Testnet (Protocol 30 "Bell", CAP-84 active)  
> **Runtime Constraints:** 14 GB RAM laptop / 4-core safe builds (`experimental: { cpus: 4, workerThreads: false }` in Next.js)

---

## 1. Architectural Thesis

MuxFlow solves two hard problems simultaneously with **one deployed treasury contract (`C...`)**:

1. **Zero-Rent Million-Invoice Routing (CAP-84):** Instead of deploying a smart contract per customer or relying on error-prone classic memos, MuxFlow deterministically encodes every `(treasury_contract_id, u64 invoice_id)` into a unique **69-character `W...` muxed contract address**.
2. **Instant Capital Efficiency (Blend v2.1 Auto-Yield):** Idle settlement balances do not sit dormant in the treasury contract. Upon reconciliation, MuxFlow automatically supplies settled assets into **Blend v2.1** (or its interface-identical `MockYieldVault` for non-Blend Testnet assets) so merchant float accrues yield from the exact ledger of payment.

---

## 2. Dual-Path Settlement Design (Solving Soroban's No-Callback SAC Model)

Because Soroban Stellar Asset Contracts (SAC) do **not** trigger receiver hooks on `transfer(from, W..., amount)`, MuxFlow implements a clean **Dual-Path Settlement Architecture**:

```mermaid
sequenceDiagram
    autonumber
    participant Payer as Payer Wallet / Exchange / CLI
    participant SAC as Stellar Asset Contract (USDC/EURC/XLM)
    participant RPC as Soroban RPC + Reconciler
    participant Treasury as MuxFlowTreasury (Single C... Contract)
    participant Yield as Blend Testnet V2 Pool / MockYieldVault
    participant ERP as Merchant POS / ERP Webhook

    rect rgb(235, 245, 255)
        Note over Payer,ERP: PATH A — Direct W... Transfer (Any CAP-84 Wallet / Exchange)
        Payer->>SAC: transfer(from, W... [C... + invoice_id], amount)
        SAC-->>Treasury: Credits C... balance
        SAC-->>RPC: Emits transfer event { topics: [transfer, from, C...], data: { amount, to_muxed_id } }
        RPC->>Treasury: reconcile_and_sweep(invoice_id, asset, amount, tx_hash)
        Treasury->>Treasury: Verifies unallocated SAC delta >= amount & marks Invoice(invoice_id) = PAID
        Treasury->>Yield: submit(this, this, this, [SupplyCollateral(asset, amount)])
        Treasury-->>RPC: Emits MuxFlow Reconciled + YieldSupplied events
        RPC->>ERP: HMAC-SHA256 Webhook + WebSocket/SSE POS Green Flash (~5s)
    end

    rect rgb(236, 253, 245)
        Note over Payer,ERP: PATH B — Atomic Single-Tx Checkout (MuxFlow POS / Web / SDK)
        Payer->>Treasury: pay_invoice(from, to: MuxedAddress(W...), asset, amount)
        Treasury->>Treasury: Assert to.address() == this; extract u64 invoice_id = to.id()
        Treasury->>SAC: transfer(from, to [W...], amount)
        SAC-->>RPC: Emits canonical CAP-84 transfer event (with to_muxed_id)
        Treasury->>Treasury: Marks Invoice(invoice_id) = PAID (keyed by u64, NEVER W...)
        Treasury->>Yield: submit(this, this, this, [SupplyCollateral(asset, amount)])
        Treasury-->>RPC: Emits Reconciled + YieldSupplied in SAME ledger!
        RPC->>ERP: Instant POS Green Screen ("Reconciled + Earning Blend Yield")
    end
```

### Why Both Paths Matter
- **Path A (Direct `W...` + Reconciler Sweep)** proves **true zero-integration interoperability**: any exchange, ramp, or CAP-84 wallet simply sends tokens to the `W...` string like any normal address. No custom contract ABI needed on the sender side.
- **Path B (Atomic `pay_invoice`)** proves **single-ledger atomic composability**: transfer, CAP-84 `MuxedAddress` extraction, invoice settlement, and Blend yield supply happen in **one atomic Soroban transaction** (~5 seconds, zero intermediate idle window).
- **Security Guarantee on Path A:** `reconcile_and_sweep` does **not** blindly trust the relayer! It verifies on-chain that `sac.balance(this) - tracked_unreconciled_reserve >= amount` (so a compromised relayer can never mark an unpaid invoice as paid without real tokens having arrived in the contract) AND requires relayer/merchant authorization.

---

## 3. Monorepo Architecture (`pnpm` + `Cargo` Workspace)

```text
Floian/ (Git Repo Root — Brand: MuxFlow)
├── Cargo.toml                          # Rust workspace for Soroban contracts
├── package.json                        # Root pnpm workspace scripts
├── pnpm-workspace.yaml                 # apps/* and packages/*
├── contracts/
│   ├── muxflow-treasury/               # Main Soroban contract (soroban-sdk 30.0.0)
│   │   ├── Cargo.toml
│   │   └── src/
│   │       ├── lib.rs                  # Contract entrypoints & CAP-84 logic
│   │       ├── storage.rs              # DataKey (u64/Address only — NO W... keys), TTL helpers
│   │       ├── types.rs                # Invoice, AssetRoute, YieldMode, Events
│   │       ├── blend.rs                # Blend v2.1 Pool submit() cross-contract client
│   │       ├── error.rs                # Typed ContractError enum
│   │       └── test.rs                 # Unit & integration tests (incl. negative CAP-84 checks)
│   └── mock-yield-vault/               # Blend-interface-identical fallback vault for Testnet EURC/USDT0
│       ├── Cargo.toml
│       └── src/lib.rs
├── packages/
│   ├── w-compat/                       # @muxflow/w-compat (publishable TypeScript library)
│   │   ├── src/
│   │   │   ├── strkey.ts               # W... / C... / M... / G... encode/decode/validate
│   │   │   ├── events.ts               # CAP-67 / CAP-84 SAC transfer event parser
│   │   │   ├── wallet-probe.ts         # Wallet & RPC W... compatibility checker
│   │   │   ├── webhook.ts              # ERP/Accounting webhook payload builder + HMAC-SHA256
│   │   │   └── index.ts
│   │   └── tests/                      # Vitest suite covering strkey vectors, bounds, fuzzing
│   └── muxflow-demo/                   # npx muxflow-demo (zero-setup CLI for judges)
│       ├── bin/muxflow-demo.mjs
│       └── src/index.ts
├── apps/
│   └── web/                            # Next.js App Router (Merchant Dashboard + Mobile/Web POS + Reconciler API)
│       ├── next.config.ts              # cpus: 4, workerThreads: false
│       └── src/
│           ├── app/
│           │   ├── page.tsx            # Merchant Treasury Overview & Yield Analytics
│           │   ├── invoices/           # Invoice generator, live W... reconciliation table
│           │   ├── pos/                # Cashier POS + Printable QR Standee + Green Flash Confirmation
│           │   ├── compat/             # Live @muxflow/w-compat Wallet & StrKey Playground
│           │   └── api/
│           │       ├── reconciler/     # Soroban RPC getEvents poller + Path A sweep trigger
│           │       ├── webhooks/       # Signed ERP webhook dispatcher + delivery log
│           │       └── invoices/       # Lightweight metadata store (SQLite/JSON) synced to chain
│           └── lib/
│               ├── stellar.ts          # Singleton RPC + Horizon + Contract IDs
│               └── blend.ts            # Live Blend Testnet APY / position reader
├── scripts/
│   ├── deploy-testnet.sh               # Builds, deploys MockYieldVault + MuxFlowTreasury, configures assets
│   └── seed-demo.ts                    # Creates sample invoices & prints verifiable Testnet URLs
└── docs/                               # All research, PRD, specs, backlog & swarm workflow docs
```

---

## 4. Data Ownership & State Synchronization

| State Domain | Source of Truth | Storage Location | Notes |
| :--- | :--- | :--- | :--- |
| **Invoice Settlement & Principal** | On-Chain (`MuxFlowTreasury`) | Soroban `Persistent` Storage (`DataKey::Invoice(u64)`) | Extended TTL on every write; immutable once `PAID`. |
| **Asset → Yield Adapter Routing** | On-Chain (`MuxFlowTreasury`) | Soroban `Instance` Storage (`DataKey::AssetRoute(Address)`) | Maps Blend USDC/XLM → `BlendV2(CCEB...)`; EURC/USDT0 → `MockVault(C...)`. |
| **Yield Principal & bToken Position** | On-Chain (`Blend Pool` / `MockVault`) | Blend Pool contract state | Read via Blend SDK / contract view for live APY & accrued yield. |
| **Human Invoice Metadata** *(buyer name, coffee export PO#, ERP webhook URL)* | Off-Chain (Next.js API / local SQLite or JSON) | `apps/web/data/` | Keeps on-chain storage minimal & cheap; keyed by `u64 invoice_id`. |
| **CAP-84 `to_muxed_id` Event Stream** | On-Chain (Soroban RPC `getEvents`) | Indexed by Reconciler + cached in UI | Parses both direct SAC `transfer` events and `MuxFlowTreasury` events. |

---

## 5. Yield Adapter Abstraction (Live Blend v2.1 + Transparent Fallback)

To prevent Testnet asset mismatches from breaking the demo while keeping **real Blend v2.1 composability front and center**:

```mermaid
flowchart LR
    T["MuxFlowTreasury (Single C...)"] --> R{"AssetRoute Lookup"}
    R -->|"XLM SAC / Blend USDC"| B["Live Blend Testnet V2 Pool\n(CCEBVDYM...HPQ44HGF)\nsubmit(SupplyCollateral)"]
    R -->|"Circle EURC / Circle USDC / USDT0"| M["MockYieldVault (Testnet)\nIdentical submit() ABI\nSimulated 4.8% APY"]
    B --> W["Merchant Withdraw\nsubmit(WithdrawCollateral)"]
    M --> W
```

- **Identical ABI:** `MockYieldVault` implements the **exact same `submit(from, spender, to, requests)` signature** as Blend v2.1. Switching an asset from `MockYieldVault` to a live Blend pool on Mainnet is a **single admin config transaction (`set_asset_route`)**—zero contract redeployment!
- **Explicit UI/CLI Honesty:** Every invoice row and CLI line prints `[LIVE BLEND V2]` vs `[MOCK VAULT — TESTNET ASSET FALLBACK]` so judges immediately verify both honesty and technical depth.

---

## 6. Security & Reliability Guardrails

1. **Zero `MuxedAddress` Storage Keys:** Enforced by Rust type system—`DataKey::Invoice(u64)` accepts only `u64`.
2. **Contract Address Validation:** `pay_invoice` explicitly checks `to.address() == env.current_contract_address()` before doing anything, preventing cross-contract muxed address confusion.
3. **Double-Settlement Prevention:** Once `InvoiceStatus::Paid`, any duplicate settlement attempt returns `ContractError::InvoiceAlreadyPaid` (while excess/late direct transfers remain safely accounted in `unallocated_balance` for merchant sweep).
4. **Checked Arithmetic:** `checked_add` / `checked_sub` everywhere + `overflow-checks = true` in release profile.
5. **Re-Authorization Hygiene:** `env.authorize_as_current_contract(...)` scopes sub-invocations strictly to the exact `(asset, blend_pool, amount)` transfer needed for Blend `submit()`.
6. **HMAC-SHA256 Webhooks:** ERP webhooks include `X-MuxFlow-Signature`, `X-MuxFlow-Timestamp`, and idempotency key `invoice_id + tx_hash`.
7. **Zero Personal Info in Public Deployments:** All URLs, packages, and metadata use `muxflow` only (strict adherence to public branding rules).

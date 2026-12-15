# MuxFlow Independent QA & Security Audit Report

> **Auditor:** `qa-auditor` (Independent QA & Security Auditor — Strict Separation Enforced)
> **Scope:** Gate G2 (Core Engine: Soroban Smart Contracts, `@muxflow/w-compat` SDK, Live Testnet Evidence, Security Hygiene)
> **Policy:** Zero edits made to `contracts/`, `packages/`, `scripts/`, or `config/`. All verification executed independently against workspace artifacts and live Stellar Protocol 30 Testnet endpoints.

---

## Gate G2 — Independent Core Engine QA & Security Audit

- **Audit Date (UTC):** 2026-12-14
- **Target Workspace:** `/home/cn/Storage/Projects/Competition/Web3/Stellar/Floian`
- **Handoffs Audited:** `docs/04-execution/handoffs/w2-sc-engineer.md`, `docs/04-execution/handoffs/w2-sdk-engineer.md`
- **Findings Summary:** `0 Critical` · `0 High` · `1 Medium (Pre-G4 Docs Hygiene)` · `5 Low / Informational`
- **GATE G2 VERDICT:** **`PASS`**

---

### 1. Automated Build & Test Verification Log

| Check | Command | Exit Code | Result |
| :--- | :--- | :---: | :--- |
| Rust Smart Contracts Test Suite | `cargo test --workspace` | `0` | **16/16 passed** (`mock-yield-vault`: 3/3, `muxflow-treasury`: 13/13 covering `SC-01..SC-10b` + idle route) |
| Release WASM Binary Size (`muxflow_treasury.wasm`) | `ls -la target/wasm32v1-none/release/*.wasm` | `0` | **14,904 bytes (14.55 KB)** — PASS (`< 64 KB` / 65,536 B limit) |
| Release WASM Binary Size (`mock_yield_vault.wasm`) | `ls -la target/wasm32v1-none/release/*.wasm` | `0` | **10,768 bytes (10.52 KB)** — PASS (`< 64 KB` / 65,536 B limit) |
| `@muxflow/w-compat` Build | `pnpm --filter @muxflow/w-compat build` | `0` | Clean `tsc -p tsconfig.json` build to `dist/` |
| `@muxflow/w-compat` Typecheck | `pnpm --filter @muxflow/w-compat typecheck` | `0` | Zero TypeScript errors |
| `@muxflow/w-compat` Unit Tests | `pnpm --filter @muxflow/w-compat test` | `0` | **22/22 passed** across 4 Vitest suites (`strkey`: 6, `events`: 6, `wallet-probe`: 4, `webhook`: 6) |
| Live `@muxflow/w-compat` RPC Probe | `probeRpcWCompat("https://soroban-testnet.stellar.org", W...)` | `0` | Protocol `30` (ledger `6249656`), `supportsWStrkey: true`, `supportsWSimulation: true`, `recommendedMode: "direct_w_transfer"` |
| `blend-contract-sdk` Conflict Check | `grep -rn "blend-contract-sdk" Cargo.toml Cargo.lock contracts/` | `0` | **0 dependencies** (comment-only reference in `blend.rs:6`) |

---

### 2. Rust Smart Contracts Security & CAP-84 Audit

Audited files:
- `Cargo.toml`
- `contracts/muxflow-treasury/Cargo.toml`
- `contracts/muxflow-treasury/src/{lib.rs,storage.rs,types.rs,blend.rs,error.rs,test.rs}`
- `contracts/mock-yield-vault/Cargo.toml`
- `contracts/mock-yield-vault/src/{lib.rs,test.rs}`

#### CAP-84 & Security Invariant Checklist

| Invariant | Status | File:Line Evidence |
| :--- | :---: | :--- |
| **ZERO `MuxedAddress` storage keys** | **PASS** | `contracts/muxflow-treasury/src/storage.rs:15-27` (`DataKey` uses only unit variants, base `Address`, and `Invoice(u64)`). `contracts/muxflow-treasury/src/lib.rs:224` extracts `u64` via `to.id().ok_or(MuxFlowError::MissingMuxedId)?`. `contracts/mock-yield-vault/src/lib.rs:54-62` has zero `MuxedAddress` references. Confirmed by both positive (`test.rs:379-401`) and negative Protocol 30 host-trap (`test.rs:407-417`) tests. |
| **Strict `to.address() == env.current_contract_address()` in `pay_invoice`** | **PASS** | `contracts/muxflow-treasury/src/lib.rs:218-221` rejects mismatched target contracts with `MuxFlowError::WrongTargetContract`. Verified by `sc03_pay_invoice_wrong_target_contract_fails` (`test.rs:146-162`). |
| **Strict on-chain solvency delta check (`live_balance - accounted_idle >= amount`) in `reconcile_and_sweep`** | **PASS** | `contracts/muxflow-treasury/src/lib.rs:90-98` (inside `reconcile_inner`, invoked by both `reconcile_and_sweep` and `reconcile_as_admin`) reads live SAC balance via `TokenClient::balance(&this)`, computes `live_balance.checked_sub(accounted_idle)`, and rejects `unallocated < amount` with `MuxFlowError::InsufficientUnallocated`. Verified by `sc04` and `sc05` (`test.rs:166-213`). |
| **Checked arithmetic (no unchecked overflow/underflow)** | **PASS** | `Cargo.toml:19` sets `overflow-checks = true` in `[profile.release]`. `contracts/muxflow-treasury/src/lib.rs` uses `.checked_add` (`L57, L72, L131, L260, L333, L376`), `.checked_sub` (`L94, L324`), and `.saturating_sub` (`L371, L396`). `contracts/mock-yield-vault/src/lib.rs` uses `.checked_*` / `.saturating_add` on principal, yield, payout, and buffer math (`L124-126, L194, L198, L229, L236, L255, L258, L271, L335, L366`). *(See Low finding `G2-L4` for two guarded raw ops in `mock-yield-vault`.)* |
| **Proper `require_auth()` authorization boundaries** | **PASS** | `set_asset_route` (`lib.rs:154-155` -> `admin`), `set_relayer` (`lib.rs:162-163` -> `admin`), `register_invoice` (`lib.rs:175-176` -> `admin`), `pay_invoice` (`lib.rs:211` -> `from`), `reconcile_and_sweep` (`lib.rs:278-279` -> `relayer`), `reconcile_as_admin` (`lib.rs:291-292` -> `admin`), `withdraw_yield` (`lib.rs:303-304` -> `admin`, negatively tested in `sc09_withdraw_yield_by_non_admin_traps`), `withdraw_idle` (`lib.rs:356-357` -> `admin`). `blend::supply_to_pool` (`blend.rs:35-45`) scopes `authorize_as_current_contract` strictly to a single `transfer(this, pool, amount)` sub-invocation. `MockYieldVault::submit` (`mock-yield-vault/src/lib.rs:154-157`) authenticates both `from` and `spender` (when `spender != from`). |
| **Zero `blend-contract-sdk` dependency conflict** | **PASS** | Zero references in `Cargo.toml`, `contracts/*/Cargo.toml`, and `Cargo.lock`. Minimal Blend v2 / v2.1 `BlendRequest` / `BlendPositions` ABI structs compiled natively on `soroban-sdk 30.0.0` (`blend.rs:9-22`). |
| **Duplicate payment / underpayment protection** | **PASS** | Both `reconcile_inner` (`lib.rs:100-111`) and `pay_invoice` (`lib.rs:226-237`) reject non-`Pending` invoices with `InvoiceAlreadyPaid` and reject wrong asset or `amount < expected_amount` with `InvoiceAmountMismatch`. |

---

### 3. `@muxflow/w-compat` SDK Security & Spec Compliance Audit

Audited files:
- `packages/w-compat/package.json`
- `packages/w-compat/src/{index.ts,strkey.ts,events.ts,webhook.ts,wallet-probe.ts}`
- `packages/w-compat/tests/{strkey.test.ts,events.test.ts,webhook.test.ts,wallet-probe.test.ts}`
- `packages/w-compat/templates/{express-webhook-receiver.ts,xero-invoice-paid.json,quickbooks-payment.json,jurnal-mekari-id.json}`

| Criterion | Status | File:Line Evidence |
| :--- | :---: | :--- |
| **Strict `u64` bounds (`0n..2^64-1`)** | **PASS** | `packages/w-compat/src/strkey.ts:4, 136-169` enforces `U64_MAX = 18446744073709551615n`, rejects negative values, `> U64_MAX`, floats, non-safe JS numbers (`> Number.MAX_SAFE_INTEGER`), and non-`/^\d+$/` strings. |
| **SEP-23 `0xb0` version byte & CRC16-XModem validation** | **PASS** | `packages/w-compat/src/strkey.ts:7-12` defines `muxed_contract: 0xb0` (`22 << 3`). `decodeBase32Raw` (`L51-86`) validates canonical RFC 4648 unpadded Base32 including zero trailing bits (`L78-83`). `crc16XModem` (`L91-105`) computes polynomial `0x1021` / init `0x0000` little-endian checksum and verifies length (`69` chars for `W...`/`M...`, `56` for `C...`/`G...`) plus `@stellar/stellar-sdk` `StrKey` parity (`L250-284`). |
| **CAP-67 / CAP-84 SAC event parsing (`to_muxed_id`)** | **PASS** | `packages/w-compat/src/events.ts:175-259` parses `xdr.ScVal`, base64 XDR, Soroban JSON ScVal, and native objects; supports both legacy scalar `i128` and CAP-84 `Map { amount, to_muxed_id }`; validates `to_muxed_id` via `normalizeInvoiceId`; reconstructs `derivedWAddress` only when `toBaseAddress` is a valid `C...` contract (`L236-239`). |
| **Timing-safe HMAC-SHA256 verification + replay window** | **PASS** | `packages/w-compat/src/webhook.ts:375-443` computes HMAC-SHA256 over `${ts}.${payload}`, enforces 64-hex-char regex (`L433`), checks equal buffer lengths, compares via `crypto.timingSafeEqual(expectedBuf, providedBuf)` (`L437`), rejects duplicate `t=` headers (`L404-406`), supports secret-rotation multi-`v1` headers, and enforces symmetric replay tolerance `Math.abs(now - ts) > toleranceSec` (default `300s`, `L423-425`). |
| **Double-entry `sum(debit) === sum(credit)` enforcement** | **PASS** | `packages/w-compat/src/webhook.ts:101-113, 186-257` scales decimal strings to exact 18-decimal-place `BigInt` (`parseExactDecimal`) to avoid IEEE-754 float drift, forbids non-zero debit & credit on the same line (`L227-233`), enforces `totals.debit === totals.credit && totals.debit > 0n` per currency (`L241-256`), and cross-validates `wAddress` against `treasuryContractId` + `invoiceId` (`L188-206`). |
| **Wallet/RPC compatibility probe** | **PASS** | `packages/w-compat/src/wallet-probe.ts:57-324` provides curated profiles (`freighter`, `lobstr`, `xbull`, `metamask_stellar_snap`, `legacy_wallet`), zero-network `probeSdkWCompat()`, and live `probeRpcWCompat()` verified against `https://soroban-testnet.stellar.org`. |

---

### 4. Live Testnet Evidence Verification (`config/testnet.json`)

#### 4.1 Horizon Testnet Transaction Verification (`https://horizon-testnet.stellar.org/transactions/<hash>`)

All 10 entries in `config/testnet.json` (`9` unique hashes; `blendSupplySmokeTest` and `pathBAtomicPayInvoice` intentionally reference the same Path B XLM → Blend V2 transaction) were queried directly on Horizon Testnet and confirmed **HTTP 200, `successful: true`**:

| Config Key | TX Hash | Ledger | Status | Timestamp (UTC) |
| :--- | :--- | :---: | :---: | :--- |
| `deployTestnetUsdt0Sac` | `82a4c8738a555cf4990b13121fab736ed706c4e2c0ec46754d2ba6fe34af9624` | `6249593` | `successful: true` | `2026-12-14T18:06:58Z` |
| `deployMockYieldVault` | `faf968dd3b21452e102cc63f7287d6d0efafc29457d6624e91c65113eff110c5` | `6249599` | `successful: true` | `2026-12-14T18:07:28Z` |
| `deployMuxflowTreasury` | `451880bb1724a830366cb98f2908925bc3a02549e99fe23cd3ce8115eb436a6e` | `6249604` | `successful: true` | `2026-12-14T18:07:53Z` |
| `configureAssetRoutes` | `de11b47d26f199261fab9fe4a83dae7d13c6443da5a7cf7f736c20a5809d1c76` | `6249607` | `successful: true` | `2026-12-14T18:08:08Z` |
| `blendSupplySmokeTest` / `pathBAtomicPayInvoice` | `e97ce68cebfbb87d8fd0dacc306c5399f3d96565ad1fd57b7c0126d8cd674d13` | `6249615` | `successful: true` | `2026-12-14T18:08:48Z` |
| `pathADirectTransfer` | `6e94f92881874636dfe1101fb1a03548916fd6fd53a87e3a55a430d7a96629a6` | `6249616` | `successful: true` | `2026-12-14T18:08:53Z` |
| `pathAReconcileSweep` | `21c75ed31bff6d0b40c003ef05f0e8f883d4dd5c56a44ea772a35312c574f012` | `6249618` | `successful: true` | `2026-12-14T18:09:03Z` |
| `usdt0MockVaultPayInvoice` | `1cb8106723a93bd9769ced236d5f5a3aaebe77606c80dd70eeba9f10195ceeb0` | `6249619` | `successful: true` | `2026-12-14T18:09:08Z` |
| `withdrawYieldBlendV2` | `a60bc14956df98fee2468a84c8257409e4a579e945be9270e020da917c62a933` | `6249620` | `successful: true` | `2026-12-14T18:09:13Z` |

#### 4.2 Live On-Chain Contract State Readout (Soroban RPC Protocol 30 — `--send=no`)

- **`MuxFlowTreasury`** (`CA5JCGEKRS3YGNG4ON6NACXWKUX3HL2AR2ENKOYHNRJ2L7WCTKO3DKTZ`):
  - `get_treasury_summary`: `admin = GDET4M4I5JDX5LHACSGXCNGQHF4B7KB37GA72DXD2BUU2HT4NTQFPKMD`, `relayer = GCUTFNWTONKYGWVD43FYIKVPFGTFJ3IYRIQTB656XYGC57GDH2DIWH2Y`, `invoice_count = 3`.
  - `get_invoice(1001)`: `250000000` XLM, `settlement_path = 2` (Path B Atomic), `status = 2` (`PaidAndYielding`), `yield_kind = 1` (`BlendV2`), `settled_ledger = 6249615`.
  - `get_invoice(1002)`: `150000000` XLM, `settlement_path = 1` (Path A Direct `W...` + Reconcile), `status = 2` (`PaidAndYielding`), `yield_kind = 1` (`BlendV2`), `settled_ledger = 6249618`.
  - `get_invoice(1003)`: `500000000` USDT0, `settlement_path = 2` (Path B Atomic), `status = 2` (`PaidAndYielding`), `yield_kind = 2` (`MockVault`), `settled_ledger = 6249619`.
  - `get_asset_stats(XLM)`: `total_deposited = 400000000`, `total_withdrawn = 100000000`, `live_balance = 0`, `accounted_idle = 0`, `unallocated_balance = 0`, `pool_address = CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF`.
  - `get_asset_stats(USDT0)`: `total_deposited = 500000000`, `total_withdrawn = 0`, `live_balance = 0`, `pool_address = CA7F4IF2MU4FLMD7FCDRVQCQWDEZGWCSGFJAQSLBMR26IDLNACI2WYFW`.
- **`MockYieldVault`** (`CA7F4IF2MU4FLMD7FCDRVQCQWDEZGWCSGFJAQSLBMR26IDLNACI2WYFW`):
  - `get_apy_bps`: `480` (4.80% APY).

---

### 5. Secret & PII Hygiene Scan

- **Stellar Secret Keys (`\bS[A-Z2-7]{55}\b`):** **0 matches** across the entire workspace.
- **Git Commit Author Hygiene:** Verified `MuxFlow Contributors <dev@muxflow.org>` (no personal email or personal handle).
- **Shipped Code & Config (`contracts/`, `packages/`, `scripts/`, `config/`):** **0 personal names, 0 personal emails, 0 credentials**.
- **Internal Planning Docs (`docs/`) & Root Scratch File:** See Finding `G2-M1` below (must be scrubbed prior to Gate G4 / public repository release).

---

### 6. Audit Findings (Severity-Ranked)

#### Critical Findings
*None.*

#### High Findings
*None.*

#### Medium Findings (Non-Blocking for Gate G2 — Required Before Gate G4 Public Submission)
- **`G2-M1` [MEDIUM — Hygiene / Pre-G4 Blocker] Personal First Name in Internal Planning Docs & Untracked Scratch File:**
  - **Locations:**
    - `docs/README.md:43`
    - `docs/02-product/demo-pos-and-pitch-playbook.md:29`
    - `docs/04-execution/agent-swarm-workflow.md:11, 46, 115, 125, 135, 147`
    - `docs/04-execution/sprint-board.md:28, 89`
    - `docs/04-execution/handoffs/README.md:20`
    - Untracked scratch file at repo root: `core-ide.md`
  - **Impact:** Zero impact on smart contract security or SDK integrity (no PII exists in `contracts/`, `packages/`, `scripts/`, or `config/`), so this does not fail Gate G2. However, publishing these markdown files verbatim to a public hackathon repository would violate zero-PII branding hygiene.
  - **Recommendation:** During Wave 4 (before Gate G4), replace personal name references in `docs/` with `Founder` / `Project Lead` and remove or `.gitignore` `core-ide.md`.

#### Low / Informational Findings (Hardening Recommendations)
- **`G2-L1` [LOW] `withdraw_idle` permits withdrawing above `accounted_idle` up to `live_balance`:**
  - **Location:** `contracts/muxflow-treasury/src/lib.rs:365-371`
  - **Detail:** `withdraw_idle` checks `live_balance < amount` and updates `accounted_idle.saturating_sub(amount)`. If `admin` invokes `withdraw_idle` with `amount > accounted_idle` while an unreconciled Path A direct deposit is sitting in the contract, `live_balance` could drop below the pending deposit amount. Solvency is never broken because `admin` is trusted and `reconcile_inner` re-checks `live_balance - accounted_idle >= amount`; this also intentionally acts as an admin rescue path for stray deposits.
  - **Recommendation:** Document this rescue behavior explicitly or add a separate `rescue_unallocated` entrypoint before Mainnet.
- **`G2-L2` [LOW] `pay_invoice` writes invoice storage after external calls (CEI ordering on arbitrary `asset`):**
  - **Location:** `contracts/muxflow-treasury/src/lib.rs:240-263`
  - **Detail:** `storage::save_invoice` executes after `TokenClient::transfer` and `route_or_hold_idle`. Native Stellar Asset Contracts (SACs) cannot reenter, and arbitrary unconfigured tokens never trigger external yield pool calls (only per-asset `AccountedIdle`), so real treasury assets cannot be drained. However, a malicious custom token contract passed to permissionless `pay_invoice` could reenter to double-increment `InvoiceCount` or claim an unregistered `invoice_id`.
  - **Recommendation:** Before Mainnet, require `asset` to have a configured route (asset allowlist) or persist a lock/effect before calling external token transfers.
- **`G2-L3` [LOW] `register_invoice` reuses `InvoiceAlreadyPaid` error for already-pending invoices:**
  - **Location:** `contracts/muxflow-treasury/src/lib.rs:180-182`
  - **Detail:** Re-registering an existing `Pending` invoice is correctly blocked, returning `MuxFlowError::InvoiceAlreadyPaid`. Adding a dedicated `InvoiceAlreadyExists` error code would improve API clarity.
- **`G2-L4` [LOW] Two raw arithmetic operators in `mock-yield-vault`:**
  - **Location:** `contracts/mock-yield-vault/src/lib.rs:97` (`&(next_idx + 1)`) and `contracts/mock-yield-vault/src/lib.rs:250` (`&(buffer - paid_yield)`).
  - **Detail:** Mitigated by `overflow-checks = true` in `[profile.release]` (`Cargo.toml:19`) and the explicit `paid_yield <= buffer` guard at `L243-247`. Prefer `.checked_add(1)` / `.checked_sub(paid_yield)` for consistency.
- **`G2-L5` [INFO] Minor defensive hardening in `@muxflow/w-compat` webhook helper & template:**
  - **Locations:** `packages/w-compat/src/webhook.ts:423` (negative `toleranceSec` silently disables replay window checks); `packages/w-compat/templates/express-webhook-receiver.ts:20-27, 51` (example receiver lacks a body size limit and `try/catch` around `JSON.parse`, though HMAC verification runs first at `L46`); `packages/w-compat/src/events.ts:219` (`parseSacTransferEvent` does not reject `amount <= 0n`, which is enforced on-chain by SAC and `MuxFlowTreasury`).

---

### 7. Gate G2 Verdict

> **GATE G2 VERDICT: `PASS`**
>
> All Core Engine contracts (`MuxFlowTreasury`, `MockYieldVault`), CAP-84 `W...` security invariants, `@muxflow/w-compat` SDK modules, and live Stellar Protocol 30 Testnet deployments & transactions pass independent QA and security verification with **0 Critical** and **0 High** findings. Downstream Wave 3 (`apps/web`, `packages/muxflow-demo`) is cleared to proceed. (`G2-M1` must be resolved before Gate G4 public submission.)

---

## Gate G3 — Independent Full-Stack E2E & Security Audit (Run #1)

- **Audit Date (UTC):** 2026-12-14
- **Scope Audited:** `contracts/**`, `packages/w-compat/**`, `packages/muxflow-demo/**`, `apps/web/**`, `config/testnet.json`, `.next/` production build outputs
- **Findings Summary:** `0 Critical` · **`2 High (Blocking)`** · `2 Medium` · `3 Low` · `1 Carried Over (G2-M1 -> Wave 4)`
- **GATE G3 VERDICT:** **`FAIL`** *(Blocked by `G3-H1` live CLI `getEvents` truncation crash and `G3-H2` `/api/compat/probe` SSRF vulnerability — both trivial <15-line fixes; re-audit immediately upon remediation)*

---

### 1. Regression & Monorepo Build Verification Log

| Check | Command | Exit Code | Result |
| :--- | :--- | :---: | :--- |
| Rust Smart Contracts Regression | `cargo test --workspace` | `0` | **16/16 passed** (`mock-yield-vault`: 3/3, `muxflow-treasury`: 13/13) |
| `@muxflow/w-compat` Regression & G2-L5 Verification | `pnpm --filter @muxflow/w-compat test` | `0` | **22/22 passed**; verified G2-L5 guards implemented in `webhook.ts:388-390` (`toleranceSec < 0` → `false`) and `events.ts:231` (`amount <= 0n` → `null`) |
| `muxflow-demo` CLI Build | `pnpm --filter muxflow-demo build` | `0` | Clean `tsc -p tsconfig.json` build to `dist/` |
| `@muxflow/web` Typecheck | `pnpm --filter @muxflow/web typecheck` | `0` | Clean `next typegen && tsc --noEmit` (0 errors) |
| `@muxflow/web` Production Build | `pnpm --filter @muxflow/web build` | `0` | Clean Next.js `16.5.1` (Turbopack) build; confirmed `apps/web/next.config.ts:4-8` sets `experimental: { cpus: 4, workerThreads: false }` and `productionBrowserSourceMaps: false` (`0` `.map` files in `apps/web/.next/static`) |
| Live `muxflow-demo` CLI Testnet Run | `node packages/muxflow-demo/bin/muxflow-demo.mjs` | **`1` (FAIL)** | **CRASHED at `[5/6]` (22.9s):** `Fatal error: Expected CAP-84 SAC transfer event in ledger 6249839 for tx 1d397e0e...` *(See `G3-H1`)* |
| Live `@muxflow/web` Full E2E Smoke Run | `pnpm --filter @muxflow/web exec next start -p 3198 -H 127.0.0.1` + curl E2E | `0` | **ALL 5 pages HTTP 200**, **ALL 5 GET APIs HTTP 200 valid JSON**, **Live POS E2E (`POST /api/invoices` → `POST /api/demo-pay` → `GET /api/pos/status/1042`) PASS** |

---

### 2. Live End-to-End Testnet Verification Evidence

#### 2.1 `@muxflow/web` Live Smoke & E2E POS Flow (`PASS`)

- **Pages Verified (`HTTP 200`):** `/`, `/invoices`, `/pos`, `/pos/standee`, `/compat`
- **API GET Endpoints Verified (`HTTP 200`, Valid JSON):**
  - `/api/treasury` (`fetchedAt,network,contracts,summary,mockVaultApyPct,blendPositions,assets,totals,verifiedTxHashes`)
  - `/api/invoices` (`treasuryContractId,nextInvoiceId,count,invoices`)
  - `/api/reconciler` (`treasuryContractId,latestLedger,startLedger,liveEventsCount,events`)
  - `/api/webhooks` (`defaultSecret,count,deliveries`)
  - `/api/compat/probe` (`probedAt,sampleWAddress,rpcUrl,sdk,rpc`)
- **Live Testnet POS E2E Flow (`POST /api/invoices` → `POST /api/demo-pay` → `GET /api/pos/status/1042`):**
  1. `POST /api/invoices` (`XLM`, `5`) → Created `invoiceId: "1042"`, `wAddress: "WA5JCGEKRS3YGNG4ON6NACXWKUX3HL2AR2ENKOYHNRJ2L7WCTKO3CAAAAAAAAAAECJOLI"`, `yieldBadge: "LIVE BLEND V2"`, `hasQr: true`.
  2. `POST /api/demo-pay` (`invoiceId: "1042"`, `amountXlm: "5"`) → Funded ephemeral Testnet buyer `GD4JNMKZ54KABZXLAAIYIVVMRIOICQC6RLK43P7DVR6O35XTB37Z6OB3` via Friendbot and executed live `MuxFlowTreasury::pay_invoice` →
     - **Verified Live TX Hash:** `45fae98c777a91081b79fae35bf653d5078ea323254b049f3e26b97594f5b395`
     - **Horizon Confirmation:** `https://horizon-testnet.stellar.org/transactions/45fae98c777a91081b79fae35bf653d5078ea323254b049f3e26b97594f5b395` → `ledger: 6249856`, `successful: true`, `created_at: 2026-12-14T18:28:53Z`.
  3. `GET /api/pos/status/1042` → Confirmed `status: "PAID_AND_YIELDING"`, `st: "PAID_YIELD"`, `toMuxedId: "1042"`, `yieldAdapter: "blend_v2_live"`, `yieldBadge: "LIVE BLEND V2"`, `webhookDelivered: true`, `webhookVerified: true`.
  4. Temporary server on port `3198` terminated and port release verified.

#### 2.2 `muxflow-demo` CLI Live Testnet Run (`FAIL` — See `G3-H1`)

- All 3 live payments succeeded on-chain:
  - INV `#17972728291` (Path A Direct SAC transfer, 5 XLM): `0f4b64c656acc335f6c74c4f3face9bfc21fd297f50aea36d9898932dcd9d391` (Ledger `6249837`)
  - INV `#17972728292` (Path B Atomic `pay_invoice`, 7 XLM): `80d994dd4fd3527a25cdd215107db6262bca0adf43215fe72aca0f620f304ccc` (Ledger `6249838`)
  - INV `#17972728293` (Path B Atomic `pay_invoice`, 8 XLM): `1d397e0e2e94c5dda71474ce7daab806a68bc9ed05d84feecb812996282fae90` (Ledger `6249839`)
- However, step `[5/6]` crashed with **Exit Code 1** on INV `#17972728293` because `fetchCap84TransferEvent` missed the event due to unfiltered `getEvents` truncation (`G3-H1`). Step `[6/6]` (Blend V2 bToken delta & ERP webhook output) was never reached.

---

### 3. Security, Privacy & Transparency Audit

- **XSS / Code-Injection Scan (`apps/web/src`, `packages/`):** `0` occurrences of `dangerouslySetInnerHTML`, `innerHTML`, `eval(`, `new Function`, or `document.write`.
- **Transparent Yield Badging (`[LIVE BLEND V2]` vs `[MOCK VAULT — TESTNET FALLBACK]`):** Confirmed cleanly rendered in `YieldBadge.tsx:11-36`, `TreasuryDashboard.tsx`, `PosTerminal.tsx`, `InvoicesView.tsx`, `config.ts`, and `packages/muxflow-demo/src/config.ts`.
- **Secret & PII Scan (`apps/`, `packages/`, `contracts/`, `scripts/`, `config/`, and `.next/`):**
  - Stellar Secret Keys (`\bS[A-Z2-7]{55}\b`): **0 found**.
  - Personal names / personal emails: **0 found** in all code, config, and `.next/static` bundles. *(Only benign open-source third-party library header in `.next/server` SSR `.js.map` from npm `bignumber.js`.)*
  - `.data/` local JSON state is properly gitignored (`apps/web/.gitignore:3`).
  - **`G2-M1` Status:** Still open in internal planning markdown docs (`docs/**`) + untracked root `core-ide.md` — tracked for Wave 4 scrub prior to Gate G4.

---

### 4. Gate G3 Audit Findings (Severity-Ranked)

#### Critical Findings
*None.*

#### High Findings (BLOCKING GATE G3)

- **`G3-H1` [HIGH — Functional Blocker] `muxflow-demo` CLI crashes live on Testnet due to unfiltered `getEvents` 100-event truncation:**
  - **Location:** `packages/muxflow-demo/src/soroban.ts:375-404` (`fetchCap84TransferEvent`) and `packages/muxflow-demo/src/cli.ts:225-235`
  - **Evidence:** Live run exited with code `1` on ledger `6249839` (`tx=1d397e0e2e94c5dda71474ce7daab806a68bc9ed05d84feecb812996282fae90`). Direct RPC diagnosis confirmed:
    - Unfiltered query (`startLedger: 6249838, endLedger: 6249841, contractIds: [XLM], limit: 100`) → returned `100` events, `contains txHash = false` (truncated by global Testnet XLM traffic in ledger `6249838` + early `6249839`).
    - Topic-filtered query (`startLedger: 6249839, endLedger: 6249840, topics: [[scvSymbol("transfer"), "*", Address(TREASURY), "**"]]`) → returned `1` exact event, `contains txHash = true`.
  - **Required Fix:** Update `fetchCap84TransferEvent` to accept `treasuryContractId`, set `startLedger: ledger, endLedger: ledger + 1`, apply the Soroban `topics` filter `[[xdr.ScVal.scvSymbol("transfer").toXDR("base64"), "*", Address.fromString(treasuryContractId).toScVal().toXDR("base64"), "**"]]`, and require `parsed.isMuxed` when selecting the matching event.

- **`G3-H2` [HIGH — Security Blocker] Unvalidated SSRF in `GET /api/compat/probe?rpcUrl=...`:**
  - **Location:** `apps/web/src/app/api/compat/probe/route.ts:10-19` (invoking `packages/w-compat/src/wallet-probe.ts:265-268`)
  - **Vulnerability:** The route passes an unvalidated `rpcUrl` query parameter directly to `probeRpcWCompat`, which enables `allowHttp: rpcUrl.startsWith("http://")` and executes server-side HTTP POST requests to arbitrary user-controlled hosts, ports, loopback (`127.0.0.1`/`localhost`), private RFC1918 networks, and cloud metadata IPs (`169.254.169.254`).
  - **Required Fix:** Validate `rpcUrl` in `apps/web/src/app/api/compat/probe/route.ts` against a strict HTTPS allowlist of known Stellar RPC endpoints (e.g., `https://soroban-testnet.stellar.org`, `https://mainnet.sorobanrpc.com`, `https://rpc-futurenet.stellar.org`, or strictly validated `https://` public hostnames rejecting `http://`, IP literals, loopback, `.local`/`.internal`, and private ranges), returning HTTP `400` on disallowed URLs.

#### Medium Findings (Recommended Fix Before Gate G3 Re-Run)

- **`G3-M1` [MEDIUM] `POST /api/demo-pay` returns HTTP `500` instead of `400` for out-of-range string `amountXlm`:**
  - **Location:** `apps/web/src/app/api/demo-pay/route.ts:20-25`
  - **Detail:** Numeric `amountXlm` enforces `.max(500)`, but string `amountXlm` only checks `/^\d+(?:\.\d{1,7})?$/`. Passing `"amountXlm": "999999"` bypasses Zod and throws `RangeError` inside `executeLiveDemoPayInvoice`, returning HTTP `500` instead of `400` (verified live). Add a Zod `.refine()` checking `> 0 && <= 500`.
- **`G3-M2` [MEDIUM] Missing `u64` upper-bound (`<= 18446744073709551615n`) check in API route schemas:**
  - **Locations:** `apps/web/src/app/api/invoices/route.ts:27`, `apps/web/src/app/api/demo-pay/route.ts:18`, `apps/web/src/app/api/pos/status/[id]/route.ts:21, 102`
  - **Detail:** Regex `/^\d+$/` allows values `> u64::MAX`, causing `encodeInvoiceAddress` to throw `RangeError` (HTTP `500` instead of `400`). Additionally, `id: Number(id)` at `pos/status/[id]/route.ts:102` loses precision for `invoiceId > Number.MAX_SAFE_INTEGER`.

#### Low Findings

- **`G3-L1` [LOW] `POST /api/webhooks` Zod schema permits `toleranceSec: -1`:** `apps/web/src/app/api/webhooks/route.ts:26` uses `.min(-1)` while `@muxflow/w-compat`'s `verifyWebhookSignature` now safely rejects `< 0` (`valid: false`, verified live). Tighten schema to `.min(0)`.
- **`G3-L2` [LOW] Malformed JSON request bodies return HTTP `500` instead of `400`:** `await request.json()` in `POST /api/invoices`, `POST /api/demo-pay`, and `POST /api/webhooks` lacks a dedicated `400` catch for `SyntaxError`.
- **`G3-L3` [LOW] Hardcoded `--port 3000` in `apps/web/package.json:8` `"start"` script:** Causes `pnpm --filter @muxflow/web start -- -p <port>` to fail with `Invalid project directory provided: -p`. Prefer `"start": "next start"` (Next.js defaults to port 3000 while supporting `-p` / `PORT`).

---

### 5. Gate G3 Verdict (Run #1)

> **GATE G3 VERDICT (Run #1): `FAIL`**
>
> Remediate **`G3-H1`** (`packages/muxflow-demo/src/soroban.ts` topic-filtered `getEvents`) and **`G3-H2`** (`apps/web/src/app/api/compat/probe/route.ts` SSRF allowlist), plus recommended Medium input-validation fixes (`G3-M1`, `G3-M2`), then request Gate G3 Re-Audit.

---

## Gate G3 Re-Audit (Run #2) — Remediation Verification

- **Re-Audit Date (UTC):** 2026-12-14
- **Remediated Findings Verified:** `G3-H1`, `G3-H2`, `G3-M1`, `G3-M2`, `G3-L1`, `G3-L2`, `G3-L3` (All **CLOSED**)
- **Open Blockers:** `0 Critical` · `0 High` · `0 Medium (Code)` · *(Carried Over to Wave 4 / Pre-G4: `G2-M1` internal planning docs PII scrub)*
- **GATE G3 VERDICT (FINAL):** **`PASS`**

### 1. Remediation Verification Matrix

| Finding ID | Fix Location | Live Verification Result | Status |
| :--- | :--- | :--- | :---: |
| **`G3-H1`** | `packages/muxflow-demo/src/soroban.ts:376-420` | `pnpm --filter muxflow-demo build && node packages/muxflow-demo/bin/muxflow-demo.mjs` → **Exit 0 in 24.3s** (`< 30s`). All 3 CAP-84 `to_muxed_id` events parsed via topic-filtered `getEvents` + retry backoff; Blend Testnet V2 bTokens increased `28.8568016 → 33.4128473 (+4.5560457 bXLM) [LIVE BLEND V2]`; invoice count `12 → 14`; HMAC-SHA256 ERP webhook verified. | **CLOSED** |
| **`G3-H2`** | `apps/web/src/app/api/compat/probe/route.ts:12-90` | `http://127.0.0.1:8080` → **HTTP 400**; `http://169.254.169.254` → **HTTP 400**; `https://evil.example.com` → **HTTP 400**; `https://soroban-testnet.stellar.org` → **HTTP 200** (Protocol 30, ledger `6249905`, `supportsWSimulation: true`). Also rejects embedded URL credentials and non-443 ports. | **CLOSED** |
| **`G3-M1`** | `apps/web/src/app/api/demo-pay/route.ts:33-55` | `POST /api/demo-pay` with `amountXlm: "999999"` → **HTTP 400** (`amountXlm must be > 0 and <= 500 XLM`). | **CLOSED** |
| **`G3-M2`** | `apps/web/src/app/api/{invoices,demo-pay,pos/status/[id]}/route.ts` | Oversized `invoiceId: "18446744073709551616"` rejected with **HTTP 400** across all 3 endpoints. | **CLOSED** |
| **`G3-L1`** | `apps/web/src/app/api/webhooks/route.ts` | `POST /api/webhooks` with `toleranceSec: -1` → **HTTP 400** (`expected number to be >=0`). | **CLOSED** |
| **`G3-L2`** | `apps/web/src/app/api/{invoices,demo-pay,webhooks}/route.ts` | Malformed JSON body `{bad` → **HTTP 400** (`{"ok":false,"error":"Invalid JSON body"}`) across all 3 POST routes. | **CLOSED** |
| **`G3-L3`** | `apps/web/package.json` | `pnpm --filter @muxflow/web start -p 3198 -H 127.0.0.1` booted cleanly and port `3198` cleanly released on shutdown. | **CLOSED** |

### 2. Live Verified Testnet TX Hashes (Gate G3 Run #2 CLI Run)

| Invoice ID | Settlement Path | TX Hash | Ledger |
| :--- | :--- | :--- | :---: |
| `#17972731671` | Path A Direct CAP-84 SAC Transfer (`5 XLM`) | `0e1d4ba5974e41c7f64b7cc177209b47b9aa6a18707b6fb3b9b99db321f9b4e5` | `6249905` |
| `#17972731672` | Path B Atomic `pay_invoice` → Blend V2 (`7 XLM`) | `3cf3ffcd4e19b5739df9ae96dc4f4e5d380e906f352b61c8e260fbf677878026` | `6249906` |
| `#17972731673` | Path B Atomic `pay_invoice` → Blend V2 (`8 XLM`) | `0f32fb69e3bba1209daedafdba93b91c313bc72805228f9ca0699d768d849dcf` | `6249907` |

### 3. Gate G3 Final Verdict

> **GATE G3 VERDICT: `PASS`**
>
> All Gate G3 High, Medium, and Low findings (`G3-H1`, `G3-H2`, `G3-M1`, `G3-M2`, `G3-L1`, `G3-L2`, `G3-L3`) are independently verified closed on live Stellar Testnet and local production build. Zero Critical or High security issues remain. **Wave 4 (`devrel-lead` + public deploy & `G2-M1` docs scrub) is cleared to proceed.**

---

## Gate G3b — Stripe Dual-Flow UI & API Docs Audit

- **Audit Date (UTC):** 2026-12-15
- **Auditor:** `qa-auditor` (Independent QA & Security Auditor — Zero edits to `apps/`, `packages/`, `contracts/`, `scripts/`, or `config/`)
- **Scope Audited:** `@muxflow/web` Stripe Two-Sided Dashboard Upgrade (Business routes, Developer routes, API Docs, legacy `/compat` redirect, API/security regression suite, PII/secret scan across all non-ignored workspace files + `.next/static`)
- **Findings Summary:** `0 Critical` · `0 High` · `0 Medium` · `0 Low` *(Note: `G2-M1` verified **CLOSED** — 0 personal names/emails remain across all 132 non-ignored files)*
- **GATE G3b VERDICT:** **`PASS`**

---

### 1. Build, Typecheck & Memory-Safety Configuration Verification

| Check | Command / File | Exit Code | Verified Result |
| :--- | :--- | :---: | :--- |
| Typecheck & Production Build | `pnpm --filter @muxflow/web typecheck && pnpm --filter @muxflow/web build` | `0` | Clean `next typegen && tsc --noEmit` + Next.js `16.5.1` (Turbopack) build; **`14/14` static pages** generated cleanly (`4` workers) |
| Build Concurrency & Memory Guard | `apps/web/next.config.ts:4-8` | `—` | Confirmed `experimental: { cpus: 4, workerThreads: false }` and `productionBrowserSourceMaps: false` |
| Static Bundle Source-Map Check | `find apps/web/.next/static -name '*.map' \| wc -l` | `0` | **`0`** `.map` files in `apps/web/.next/static` (`49` static bundle files inspected) |
| XSS / Code-Injection Sink Scan | `grep -rnE "dangerouslySetInnerHTML\|innerHTML\|eval\(\|new Function\|document\.write" apps/web/src packages/` | `0` | **`0` matches** across all web and SDK source files |

---

### 2. Live Production Server HTTP & Security Regression Audit

Server booted temporarily via `pnpm --filter @muxflow/web start -p 3197 -H 127.0.0.1`, queried live over HTTP, then cleanly stopped with port `3197` confirmed released (`PORT_3197_CONFIRMED_FREE`).

#### 2.1 Business Routes (`5/5 PASS`)

| Route | HTTP Status | Result |
| :--- | :---: | :---: |
| `GET /` | `200` | **PASS** |
| `GET /balances` | `200` | **PASS** |
| `GET /invoices` | `200` | **PASS** |
| `GET /pos` | `200` | **PASS** |
| `GET /pos/standee` | `200` | **PASS** |

#### 2.2 Developer Routes (`6/6 PASS`)

| Route | HTTP Status | Result |
| :--- | :---: | :---: |
| `GET /developers` | `200` | **PASS** |
| `GET /developers/contracts` | `200` | **PASS** |
| `GET /developers/webhooks` | `200` | **PASS** |
| `GET /developers/events` | `200` | **PASS** |
| `GET /developers/w-compat` | `200` | **PASS** |
| `GET /developers/docs` | `200` | **PASS** |

#### 2.3 Legacy Route Redirect (`PASS`)

| Route | HTTP Status | `Location` Header | File:Line Evidence |
| :--- | :---: | :--- | :--- |
| `GET /compat` | `307 Temporary Redirect` | `/developers/w-compat` | `apps/web/src/app/compat/page.tsx:3-5` |

#### 2.4 Live GET API Endpoints (`6/6 PASS` — Valid JSON)

| Endpoint | HTTP Status | Valid JSON Top-Level Keys | Result |
| :--- | :---: | :--- | :---: |
| `GET /api/treasury` | `200` | `fetchedAt, network, contracts, summary, mockVaultApyPct, blendPositions, assets, totals, verifiedTxHashes` | **PASS** |
| `GET /api/invoices` | `200` | `treasuryContractId, nextInvoiceId, count, invoices` | **PASS** |
| `GET /api/pos/status/1001` | `200` | `id, invoiceId, status, st, w, wAddress, toMuxedId, assetCode, amountFormatted, payer, ...` | **PASS** |
| `GET /api/reconciler` | `200` | `treasuryContractId, latestLedger, startLedger, liveEventsCount, events` | **PASS** |
| `GET /api/webhooks` | `200` | `defaultSecret, count, deliveries` | **PASS** |
| `GET /api/compat/probe` | `200` | `ok, probedAt, sampleWAddress, rpcUrl, sdk, rpc` | **PASS** |

#### 2.5 Security Regression Probes (`3/3 PASS`)

| Probe | HTTP Status | Observed Response | Result |
| :--- | :---: | :--- | :---: |
| `GET /api/compat/probe?rpcUrl=http%3A%2F%2F127.0.0.1%3A8080` | `400` | `{"ok":false,"error":"Disallowed or non-HTTPS RPC URL: only https:// endpoints are permitted.",...}` | **PASS** |
| `GET /api/compat/probe?rpcUrl=http%3A%2F%2F169.254.169.254` | `400` | `{"ok":false,"error":"Disallowed or non-HTTPS RPC URL: only https:// endpoints are permitted.",...}` | **PASS** |
| `POST /api/invoices` (malformed JSON `{malformed`) | `400` | `{"ok":false,"error":"Invalid JSON body"}` | **PASS** |

---

### 3. Workspace-Wide PII & Secret Hygiene Audit

- **Scope:** All `132` non-ignored files from `git ls-files -co --exclude-standard` + all `49` built files in `apps/web/.next/static`.
- **Personal Names / Handles:** **`0` matches** (`G2-M1` confirmed **CLOSED**).
- **Personal Emails:** **`0` matches** (only `5` benign occurrences of project contact `dev@muxflow.org` in public docs/READMEs; `0` emails in `.next/static`).
- **Stellar Secret Keys (`\bS[A-Z2-7]{55}\b`):** **`0` matches** across source, docs, config, and `.next/static`.

---

### 4. Gate G3b Verdict

> **GATE G3b VERDICT: `PASS`**
>
> All Gate G3b build, memory-safety, dual-flow Business & Developer routing (`14/14` static pages, `11/11` HTTP `200` pages, `/compat` → `307 /developers/w-compat`), live API JSON (`6/6` HTTP `200`), SSRF/JSON security regressions (`3/3` HTTP `400`), and workspace-wide PII/secret hygiene checks pass with **0 Critical, 0 High, 0 Medium, and 0 Low** findings. Cleared for final delivery and public deployment.


---

## Gate G3c — Rollover Arche Style & Dual-Flow Audit

- **Audit Date (UTC):** 2026-12-15
- **Auditor:** `qa-auditor` (Independent QA & Security Auditor — Zero edits to `apps/`, `packages/`, `contracts/`, `scripts/`, or `config/`)
- **Scope Audited:** `@muxflow/web` 100% Arche Style Replication + Two-Sided Business & Developer Flow (build/typecheck, `15/15` static pages, memory-safety & source-map guards, live production HTTP probe across landing + `5/5` Business routes + `6/6` Developer routes + `/compat` redirect + halftone asset + `6/6` GET APIs + `3/3` security regressions, plus PII/secret/reference-leftover scan across `apps/web/src/` and all `216` non-ignored workspace files)
- **Findings Summary:** `0 Critical` · `0 High` · `0 Medium` · `0 Low` *(Note: `G3c-L1` verified **CLOSED** after re-audit — `0` `Rollover/Sepolia/rCAP/Uniswap` strings remain in `apps/web/src/`)*
- **GATE G3c VERDICT:** **`PASS`**

---

### 1. Build, Typecheck & Memory-Safety Configuration Verification

| Check | Command / File | Exit Code | Verified Result |
| :--- | :--- | :---: | :--- |
| Typecheck & Production Build | `pnpm --filter @muxflow/web typecheck && pnpm --filter @muxflow/web build` | `0` | Clean `next typegen && tsc --noEmit` + Next.js `16.5.1` (Turbopack) build; **`15/15` static pages** generated using `4` workers |
| Build Concurrency & Memory Guard | `apps/web/next.config.ts:4-8` | `—` | Confirmed `experimental: { cpus: 4, workerThreads: false }` and `productionBrowserSourceMaps: false` |
| Static Bundle Source-Map Check | `find apps/web/.next/static -name "*.map" \| wc -l` | `0` | **`0`** `.map` files in `apps/web/.next/static` (`56` static bundle files inspected) |
| XSS / Code-Injection Sink Scan | `rg -n "(dangerouslySetInnerHTML\|innerHTML\|eval\(\|new Function\|document\.write)" apps/web/src/` | `0` | **`0` matches** across `apps/web/src/` |

---

### 2. Live Production Server HTTP & Security Regression Audit

Temporary production server booted via `pnpm --filter @muxflow/web start -p 3196 -H 127.0.0.1`, queried live over HTTP, then cleanly terminated with port `3196` verified released (`ss -tlnp "sport = :3196"` returned `0` listeners).

#### 2.1 Landing Page (`PASS`)

| Route | HTTP Status | Verified Content Checks | Result |
| :--- | :---: | :--- | :---: |
| `GET /` | `200` | Contains `MUXFLOW` (`1` match), contains `One contract` (`1` match), **`0`** occurrences of `Rollover` / `Sepolia` / `rCAP` / `Uniswap` (case-insensitive) in rendered HTML | **PASS** |

#### 2.2 Business Routes (`5/5 PASS`)

| Route | HTTP Status | Result |
| :--- | :---: | :---: |
| `GET /dashboard` | `200` | **PASS** |
| `GET /balances` | `200` | **PASS** |
| `GET /invoices` | `200` | **PASS** |
| `GET /pos` | `200` | **PASS** |
| `GET /pos/standee` | `200` | **PASS** |

#### 2.3 Developer Routes (`6/6 PASS`)

| Route | HTTP Status | Result |
| :--- | :---: | :---: |
| `GET /developers` | `200` | **PASS** |
| `GET /developers/contracts` | `200` | **PASS** |
| `GET /developers/webhooks` | `200` | **PASS** |
| `GET /developers/events` | `200` | **PASS** |
| `GET /developers/w-compat` | `200` | **PASS** |
| `GET /developers/docs` | `200` | **PASS** |

#### 2.4 Legacy Route Redirect & Static Halftone Asset (`2/2 PASS`)

| Route | HTTP Status | Verified Headers / Evidence | Result |
| :--- | :---: | :--- | :---: |
| `GET /compat` | `307 Temporary Redirect` | `location: /developers/w-compat` (`apps/web/src/app/compat/page.tsx:3-5`) | **PASS** |
| `GET /ref-assets/5AfgoreYcZ3FeuirOmYM6tK4A.png` | `200 OK` | `Content-Type: image/png`, `Content-Length: 14771` (`27` assets in `apps/web/public/ref-assets/`) | **PASS** |

#### 2.5 Live GET API Endpoints (`6/6 PASS` — Valid JSON)

| Endpoint | HTTP Status | Valid JSON Top-Level Keys | Result |
| :--- | :---: | :--- | :---: |
| `GET /api/treasury` | `200` | `fetchedAt, network, contracts, summary, mockVaultApyPct, blendPositions` | **PASS** |
| `GET /api/invoices` | `200` | `treasuryContractId, nextInvoiceId, count, invoices` | **PASS** |
| `GET /api/pos/status/1001` | `200` | `id, invoiceId, status, st, w, wAddress` | **PASS** |
| `GET /api/reconciler` | `200` | `treasuryContractId, latestLedger, startLedger, liveEventsCount, events` | **PASS** |
| `GET /api/webhooks` | `200` | `defaultSecret, count, deliveries` | **PASS** |
| `GET /api/compat/probe` | `200` | `ok, probedAt, sampleWAddress, rpcUrl, sdk, rpc` | **PASS** |

#### 2.6 Security Regression Probes (`3/3 PASS`)

| Probe | HTTP Status | Observed Response | Result |
| :--- | :---: | :--- | :---: |
| `GET /api/compat/probe?rpcUrl=http%3A%2F%2F127.0.0.1%3A8080` | `400` | `{"ok":false,"error":"Disallowed or non-HTTPS RPC URL: only https:// endpoints are permitted.",...}` | **PASS** |
| `GET /api/compat/probe?rpcUrl=http%3A%2F%2F169.254.169.254` | `400` | `{"ok":false,"error":"Disallowed or non-HTTPS RPC URL: only https:// endpoints are permitted.",...}` | **PASS** |
| `POST /api/invoices` (malformed JSON `{malformed json`) | `400` | `{"ok":false,"error":"Invalid JSON body"}` | **PASS** |

---

### 3. PII, Secret & Reference-Leftover Hygiene Audit

- **Scope:** All `216` non-ignored files (`git ls-files -co --exclude-standard`), `apps/web/src/`, `apps/web/.next/static` (`56` files), and prerendered server output (`apps/web/.next/server/app`).
- **Personal Names / Handles / NIM:** **`0` matches** across all `216` non-ignored files and `.next/static`.
- **Personal Emails:** **`0` matches** across all `216` non-ignored files (`0` emails in `apps/web/src/` and `.next/static`; only benign project contact `dev@muxflow.org` in docs/READMEs).
- **Stellar Secret Keys (`\bS[A-Z2-7]{55}\b`):** **`0` matches** across all `216` non-ignored files and `.next/static`.
- **Reference-Brand Leaks (`Rollover` / `Sepolia` / `rCAP` / `Uniswap`):**
  - Rendered HTML (`GET /`), prerendered `.next/server/app`, and compiled `.next/static`: **`0` matches**.
  - `Sepolia`, `rCAP`, `Uniswap`, `framer.com`, `framerusercontent`: **`0` matches** in `apps/web/src/`.
  - **`Rollover` in `apps/web/src/`:** **`0` matches** after `G3c-L1` remediation & re-verification (`rg -n -i "(rollover|sepolia|\brcap\b|uniswap)" apps/web/src/` → `0 matches`).

#### Finding `G3c-L1` (Low — **CLOSED / VERIFIED**)

| File:Line | Remediated Source Line | Status |
| :--- | :--- | :---: |
| `apps/web/src/components/ApiDocsView.tsx:1375` | `{/* 3-Column Arche Blueprint Documentation Layout */}` | **CLOSED** |
| `apps/web/src/components/PosTerminal.tsx:504` | `{/* Arche Blueprint Segmented Switcher */}` | **CLOSED** |
| `apps/web/src/components/StandeeCard.tsx:67` | `{/* Crisp Arche Blueprint Printable A6 Counter Standee Card */}` | **CLOSED** |

**Re-Verification:** Re-ran `rg -n -i "(rollover|sepolia|\brcap\b|uniswap)" apps/web/src/` (`0` matches), `pnpm --filter @muxflow/web typecheck && pnpm --filter @muxflow/web build` (`exit 0`, `15/15` static pages, `4` workers), `find apps/web/.next/static -name "*.map" | wc -l` (`0` `.map` files), and build-output scan across `.next/static` + `.next/server/app` (`0` matches).

---

### 4. Gate G3c Verdict

> **GATE G3c VERDICT: `PASS`**
>
> All Gate G3c criteria pass with **`0 Critical, 0 High, 0 Medium, and 0 Low`** open findings (`G3c-L1` verified **CLOSED**): clean typecheck & production build (`15/15` static pages, `cpus: 4, workerThreads: false`, `0` `.map` files), live HTTP verification across landing (`GET /` → `200`, `MUXFLOW` + `One contract`, `0` reference leftovers), Business routes (`5/5` → `200`), Developer routes (`6/6` → `200`), legacy redirect (`GET /compat` → `307 /developers/w-compat`), halftone asset (`200`), live GET APIs (`6/6` → `200` valid JSON), security regressions (`3/3` → `400`), port `3196` cleanly released, and **`0`** PII / personal emails / Stellar secrets / `Rollover|Sepolia|rCAP|Uniswap` leaks across `apps/web/src/` and all `216` non-ignored workspace files. Cleared for final delivery.

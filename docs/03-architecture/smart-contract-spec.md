# 04 — Smart Contract Specification (`MuxFlowTreasury` & `MockYieldVault`)

> **Owner Role:** Soroban Smart Contract Engineer  
> **SDK Target:** `soroban-sdk = "30.0.0"`, Rust `edition = "2021"`, target `wasm32v1-none`, `stellar-cli = "30.0.1"`  
> **Protocol Compliance:** Stellar Protocol 30 "Bell" / CAP-84 (`MuxedAddress` with `W...` support)

---

## 1. Contract 1: `MuxFlowTreasury`

### 1.1 Responsibilities
- Acts as the **single omnibus treasury contract** (`C...`) behind millions of deterministic `W...` invoice deposit addresses (`C... + u64 invoice_id`).
- Registers invoices (optional pre-registration for exact-amount checks) OR accepts **permissionless / on-the-fly invoice IDs** (so merchants can mint 1,000,000 `W...` addresses completely off-chain with **zero on-chain creation cost**!).
- Supports **Path B** (`pay_invoice` taking `MuxedAddress` directly) and **Path A** (`reconcile_and_sweep` settling direct CAP-84 SAC transfers).
- Automatically routes settled funds to the configured **Yield Adapter** (Live Blend Testnet V2 Pool or Blend-compatible `MockYieldVault`).
- Lets the merchant withdraw principal + accrued yield back to their settlement wallet at any time.

> **Crucial CAP-84 Cost Insight ("One Contract, Zero Rent Per Invoice"):**  
> Pre-registering invoices on-chain is **optional**! A merchant can generate `W...` addresses off-chain deterministically (`encodeInvoiceAddress(treasuryId, invoiceId)`), hand out 1,000,000 QR codes with **0 stroops of rent**, and only write a `Persistent` entry `DataKey::Invoice(invoice_id)` **when payment actually settles**. We support both `create_invoice` (for strict expected-amount enforcement) and `lazy settlement` (zero upfront state!).

---

### 1.2 Storage Schema (Strict CAP-84 Compliant)

> **INVARIANT:** `MuxedAddress` is **NEVER** used as a storage key. Only primitive `u64` and base `Address` are permitted inside `DataKey`.

```rust
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum DataKey {
    // Instance storage (small config, shared TTL with contract)
    Admin,
    Relayer,
    AssetRoute(Address),      // asset SAC -> YieldRoute
    AccountedIdle(Address),   // asset SAC -> i128 (idle funds already credited to invoices)
    TotalDeposited(Address),  // asset SAC -> i128 (lifetime principal routed to yield)
    TotalWithdrawn(Address),  // asset SAC -> i128 (lifetime principal withdrawn)
    InvoiceCount,             // u64 counter of settled invoices

    // Persistent storage (per settled/registered invoice, keyed strictly by u64!)
    Invoice(u64),             // invoice_id -> InvoiceRecord
}
```

### 1.3 Core Types

```rust
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum YieldAdapterKind {
    None = 0,          // Keep idle in treasury
    BlendV2 = 1,       // Live Blend v2 / v2.1 Pool (submit SupplyCollateral)
    MockVault = 2,     // Blend-ABI-identical Testnet fallback vault
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct YieldRoute {
    pub adapter_kind: YieldAdapterKind,
    pub pool_address: Address,      // Blend pool or MockYieldVault address
    pub auto_supply: bool,          // If true, route to yield immediately on settlement
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum InvoiceStatus {
    Pending = 0,
    Paid = 1,
    PaidAndYielding = 2,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct InvoiceRecord {
    pub invoice_id: u64,
    pub asset: Address,
    pub expected_amount: i128,      // 0 if lazy/open-amount invoice
    pub paid_amount: i128,
    pub payer: Address,             // Base Address of payer (or relayer for direct sweeps if unknown)
    pub status: InvoiceStatus,
    pub yield_routed: bool,
    pub yield_kind: YieldAdapterKind,
    pub settled_ledger: u32,
    pub settled_timestamp: u64,
    pub settlement_path: u32,       // 1 = Direct W... + Reconciler, 2 = Atomic pay_invoice
}
```

### 1.4 Typed Error Codes

```rust
#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum MuxFlowError {
    Unauthorized = 1,
    InvalidAmount = 2,
    MissingMuxedId = 3,             // MuxedAddress had no u64 id
    WrongTargetContract = 4,        // MuxedAddress.address() != current_contract_address()
    InvoiceAlreadyPaid = 5,
    InvoiceAmountMismatch = 6,      // Paid amount < expected_amount for registered invoice
    InsufficientUnallocated = 7,    // Path A sweep requested more than actual SAC balance delta
    AssetRouteNotConfigured = 8,
    YieldSupplyFailed = 9,
    YieldWithdrawFailed = 10,
    ArithmeticOverflow = 11,
    InvoiceNotFound = 12,
}
```

---

### 1.5 Public Contract Interface (`#[contractimpl]`)

| Method | Auth | Parameters | Behavior & CAP-84 Guarantees |
| :--- | :--- | :--- | :--- |
| `__constructor` | Deploy-time | `(env, admin: Address, relayer: Address)` | Atomic Protocol 22+ constructor; stores `Admin`, `Relayer`, initializes `InvoiceCount = 0`, extends instance TTL. |
| `set_asset_route` | `admin.require_auth()` | `(env, asset: Address, route: YieldRoute)` | Configures Blend v2 / MockVault / None routing per SAC asset. |
| `set_relayer` | `admin.require_auth()` | `(env, relayer: Address)` | Rotates authorized Path A reconciler address. |
| `register_invoice` | `admin.require_auth()` | `(env, invoice_id: u64, asset: Address, expected_amount: i128)` | Optional pre-registration when merchant wants strict amount enforcement. Fails if `invoice_id` already exists. |
| **`pay_invoice`** *(Path B — Atomic)* | `from.require_auth()` | `(env, from: Address, to: MuxedAddress, asset: Address, amount: i128) -> Result<InvoiceRecord, MuxFlowError>` | **Core CAP-84 entrypoint:**<br>1. Rejects `amount <= 0`.<br>2. Extracts `base = to.address()`; asserts `base == env.current_contract_address()` else `WrongTargetContract`.<br>3. Extracts `invoice_id = to.id().ok_or(MissingMuxedId)?`.<br>4. Checks `DataKey::Invoice(invoice_id)` is not already `Paid`. If pre-registered, verifies `amount >= expected_amount` and matching `asset`.<br>5. Executes `token::Client::new(&env, &asset).transfer(&from, &to, &amount)` — emits native CAP-84 SAC transfer event with `to_muxed_id`!<br>6. If `AssetRoute.auto_supply`, invokes Blend/MockVault `submit(SupplyCollateral)` via `authorize_as_current_contract`.<br>7. Writes `InvoiceRecord` to `Persistent` storage, extends TTL, emits `Reconciled` + `YieldSupplied` events. |
| **`reconcile_and_sweep`** *(Path A — Direct `W...`)* | `relayer` or `admin` `require_auth()` | `(env, invoice_id: u64, asset: Address, amount: i128, payer: Address) -> Result<InvoiceRecord, MuxFlowError>` | **Core Direct-Deposit Reconciler:**<br>1. Computes `live_balance = token.balance(&this)`.<br>2. Computes `unallocated = live_balance.checked_sub(accounted_idle)`.<br>3. Asserts `unallocated >= amount` else `InsufficientUnallocated` (**on-chain solvency proof**!).<br>4. Checks `invoice_id` not already paid; verifies expected amount if registered.<br>5. Routes `amount` to Blend/MockVault if `auto_supply` is enabled (otherwise increments `AccountedIdle`).<br>6. Writes `InvoiceRecord` (`settlement_path = 1`), extends TTL, emits `Reconciled` + `YieldSupplied`. |
| `withdraw_yield` | `admin.require_auth()` | `(env, asset: Address, amount: i128, destination: Address) -> Result<i128, MuxFlowError>` | Calls Blend/MockVault `submit(WithdrawCollateral)` to pull principal + yield back to `this`, then transfers to `destination`. Updates `TotalWithdrawn`. |
| `withdraw_idle` | `admin.require_auth()` | `(env, asset: Address, amount: i128, destination: Address)` | Withdraws non-supplied idle balance cleanly. |
| `get_invoice` | Read-only | `(env, invoice_id: u64) -> Option<InvoiceRecord>` | Fetches settled/pending invoice by `u64`. |
| `get_asset_stats` | Read-only | `(env, asset: Address) -> AssetStats` | Returns live SAC balance, accounted idle, total deposited to yield, total withdrawn, active `YieldRoute`. |
| `get_treasury_summary` | Read-only | `(env) -> TreasurySummary` | Returns admin, relayer, total settled invoice count. |

---

### 1.6 Blend v2.1 Cross-Contract Call Pattern (`blend.rs`)

> **Live-Verified ABI (15 Dec 2026):** Probed directly from live Testnet Pool `CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF` via `stellar contract info interface`. Do **NOT** import `blend-contract-sdk` (`2.25.0`, pre-Protocol-30) in `Cargo.toml` to avoid `soroban-sdk 30.0.0` version conflicts.

```rust
use soroban_sdk::{
    auth::{ContractContext, InvokerContractAuthEntry, SubContractInvocation},
    contracttype, vec, Address, Env, IntoVal, Map, Symbol, Vec,
};

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct BlendRequest {
    pub address: Address,  // Reserve asset SAC address (exact field name match)
    pub amount: i128,      // Amount in stroops / smallest unit
    pub request_type: u32, // 0 = Supply, 1 = Withdraw, 2 = SupplyCollateral, 3 = WithdrawCollateral
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct BlendPositions {
    pub collateral: Map<u32, i128>,
    pub liabilities: Map<u32, i128>,
    pub supply: Map<u32, i128>,
}

pub const REQ_SUPPLY_COLLATERAL: u32 = 2;
pub const REQ_WITHDRAW_COLLATERAL: u32 = 3;

pub fn supply_to_pool(env: &Env, pool: &Address, asset: &Address, amount: i128) -> BlendPositions {
    let this = env.current_contract_address();

    // Authorize the Blend Pool to pull `amount` of `asset` from `MuxFlowTreasury`
    env.authorize_as_current_contract(vec![
        env,
        InvokerContractAuthEntry::Contract(SubContractInvocation {
            context: ContractContext {
                contract: asset.clone(),
                fn_name: Symbol::new(env, "transfer"),
                args: (this.clone(), pool.clone(), amount).into_val(env),
            },
            sub_invocations: vec![env],
        }),
    ]);

    let requests: Vec<BlendRequest> = vec![
        env,
        BlendRequest {
            address: asset.clone(),
            amount,
            request_type: REQ_SUPPLY_COLLATERAL,
        },
    ];

    // Exact verified live positional signature:
    // submit(from: Address, spender: Address, to: Address, requests: Vec<Request>) -> Positions
    env.invoke_contract(
        pool,
        &Symbol::new(env, "submit"),
        vec![
            env,
            this.clone().into_val(env), // from
            this.clone().into_val(env), // spender
            this.into_val(env),         // to
            requests.into_val(env),     // requests
        ],
    )
}
```
> **Implementation Verification Note for Sprint 1:** Confirm via a 1-XLM Testnet smoke deposit whether Blend Testnet V2 calls `token.transfer(spender, pool, amount)` or `token.transfer_from` during `submit(SupplyCollateral)` so `InvokerContractAuthEntry` matches the exact sub-invocation tree.

---

### 1.7 Events Emitted by `MuxFlowTreasury`

| Topic | Payload | Consumer |
| :--- | :--- | :--- |
| `(symbol!("muxflow"), symbol!("reconcile"), invoice_id: u64)` | `(asset: Address, amount: i128, payer: Address, path: u32, yield_routed: bool)` | POS real-time UI, ERP Webhook Dispatcher, CLI |
| `(symbol!("muxflow"), symbol!("yield_in"), asset: Address)` | `(pool: Address, amount: i128, adapter_kind: u32)` | Yield Analytics panel, Judge verification |
| `(symbol!("muxflow"), symbol!("yield_out"), asset: Address)` | `(pool: Address, amount: i128, destination: Address)` | Treasury cash-out log |

---

### 1.8 TTL Management Strategy
- `INSTANCE_LIFETIME_THRESHOLD = 17_280` ledgers (~1 day), `INSTANCE_BUMP_AMOUNT = 518_400` (~30 days).
- `PERSISTENT_LIFETIME_THRESHOLD = 17_280`, `PERSISTENT_BUMP_AMOUNT = 518_400` extended on every `Invoice(u64)` write.

---

## 2. Contract 2: `MockYieldVault` (Blend-Compatible Testnet Fallback)

### Purpose
Allows testing **Circle Testnet EURC**, **Circle Testnet USDC**, and **USDT0** through the **exact same `submit(from, spender, to, requests)` ABI** as Blend v2.1 when those assets are not listed in Blend's Testnet pool.

### Interface
- `__constructor(env, admin: Address, apy_bps: u32)` (default `480` bps = `4.80%` APY).
- `submit(env, from: Address, spender: Address, to: Address, requests: Vec<BlendRequest>) -> BlendPositions`:
  - Returns the **exact same `BlendPositions` struct** (`collateral`, `liabilities`, `supply` maps) as live Blend v2/v2.1 Pool so callers share a single zero-branch ABI!
  - `request_type == 0 || 2` (`Supply` / `SupplyCollateral`): calls `token.transfer(&spender, &this, &req.amount)`, tracks `(to, asset) -> Position { principal, deposited_at }`.
  - `request_type == 1 || 3` (`Withdraw` / `WithdrawCollateral`): calculates time-elapsed linear yield `yield = principal * apy_bps * elapsed_secs / (10_000 * 31_536_000)`, transfers `principal + min(yield, vault_yield_buffer)` back to `to`.
- `get_positions(env, address: Address) -> BlendPositions`: Blend-compatible position getter.
- `get_position(env, user: Address, asset: Address) -> VaultPosition`: detailed principal + accrued simulated yield for dashboard display.
- `fund_yield_buffer(env, asset: Address, amount: i128)`: lets demo setup pre-fund a tiny yield buffer so withdrawals genuinely return `principal + earned_yield` on-chain!

---

## 3. Mandatory Smart Contract Test Matrix (Target: 100% Pass Before Deploy)

| Test Case ID | Scenario | Expected Result |
| :--- | :--- | :--- |
| `SC-01` | Atomic `pay_invoice` with valid `W...` (`MuxedAddress` of `C...` + `u64`) | Transfers token via SAC with `to_muxed_id`, marks `PaidAndYielding`, supplies to MockVault/Blend |
| `SC-02` | Atomic `pay_invoice` with plain `C...` (no muxed ID) | Fails with `MuxFlowError::MissingMuxedId` |
| `SC-03` | Atomic `pay_invoice` with `W...` targeting a **different** contract ID | Fails with `MuxFlowError::WrongTargetContract` |
| `SC-04` | Direct SAC `transfer(payer, W..., amount)` followed by `reconcile_and_sweep` | Solvency delta passes, invoice marked `PaidAndYielding`, funds swept to yield pool |
| `SC-05` | `reconcile_and_sweep` called WITHOUT prior token transfer | Fails with `MuxFlowError::InsufficientUnallocated` (anti-spoofing proof) |
| `SC-06` | Duplicate payment / duplicate reconcile for same `invoice_id` | Fails with `MuxFlowError::InvoiceAlreadyPaid` |
| `SC-07` | Pre-registered invoice paid with underpayment (`amount < expected`) | Fails with `MuxFlowError::InvoiceAmountMismatch` |
| `SC-08` | Multi-invoice stress test (10 distinct `u64` invoice IDs on 1 contract) | All 10 settle cleanly on the single contract with independent records |
| `SC-09` | `withdraw_yield` by admin vs non-admin | Admin receives principal + yield; non-admin traps with auth failure |
| `SC-10` | **CAP-84 Negative Verification Test:** Documented unit test proving storage uses `u64` keys and never `MuxedAddress` | Passes cleanly with zero host traps |

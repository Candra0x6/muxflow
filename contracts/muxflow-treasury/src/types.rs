use soroban_sdk::{contracttype, Address};

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum YieldAdapterKind {
    None = 0,
    BlendV2 = 1,
    MockVault = 2,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct YieldRoute {
    pub adapter_kind: YieldAdapterKind,
    pub pool_address: Address,
    pub auto_supply: bool,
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
    pub expected_amount: i128,
    pub paid_amount: i128,
    pub payer: Address,
    pub status: InvoiceStatus,
    pub yield_routed: bool,
    pub yield_kind: YieldAdapterKind,
    pub settled_ledger: u32,
    pub settled_timestamp: u64,
    /// 0 = pending/registered, 1 = Direct W... + Reconciler, 2 = Atomic pay_invoice
    pub settlement_path: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AssetStats {
    pub asset: Address,
    pub live_balance: i128,
    pub accounted_idle: i128,
    pub unallocated_balance: i128,
    pub total_deposited: i128,
    pub total_withdrawn: i128,
    pub route_configured: bool,
    pub adapter_kind: YieldAdapterKind,
    pub pool_address: Address,
    pub auto_supply: bool,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct TreasurySummary {
    pub admin: Address,
    pub relayer: Address,
    pub invoice_count: u64,
}

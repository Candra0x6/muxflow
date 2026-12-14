use soroban_sdk::{contracttype, Address, Env};

use crate::types::{InvoiceRecord, YieldRoute};

pub const INSTANCE_LIFETIME_THRESHOLD: u32 = 17_280;
pub const INSTANCE_BUMP_AMOUNT: u32 = 518_400;
pub const PERSISTENT_LIFETIME_THRESHOLD: u32 = 17_280;
pub const PERSISTENT_BUMP_AMOUNT: u32 = 518_400;

/// Strict CAP-84 compliant storage schema.
/// INVARIANT: `MuxedAddress` is NEVER used as a storage key.
/// Only primitive `u64` and base `Address` are permitted in `DataKey`.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum DataKey {
    // Instance storage
    Admin,
    Relayer,
    AssetRoute(Address),
    AccountedIdle(Address),
    TotalDeposited(Address),
    TotalWithdrawn(Address),
    InvoiceCount,

    // Persistent storage — keyed strictly by u64 invoice_id
    Invoice(u64),
}

pub fn bump_instance(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(INSTANCE_LIFETIME_THRESHOLD, INSTANCE_BUMP_AMOUNT);
}

pub fn get_admin(env: &Env) -> Address {
    env.storage().instance().get(&DataKey::Admin).unwrap()
}

pub fn set_admin(env: &Env, admin: &Address) {
    env.storage().instance().set(&DataKey::Admin, admin);
}

pub fn get_relayer(env: &Env) -> Address {
    env.storage().instance().get(&DataKey::Relayer).unwrap()
}

pub fn set_relayer(env: &Env, relayer: &Address) {
    env.storage().instance().set(&DataKey::Relayer, relayer);
}

pub fn get_asset_route(env: &Env, asset: &Address) -> Option<YieldRoute> {
    env.storage()
        .instance()
        .get(&DataKey::AssetRoute(asset.clone()))
}

pub fn set_asset_route(env: &Env, asset: &Address, route: &YieldRoute) {
    env.storage()
        .instance()
        .set(&DataKey::AssetRoute(asset.clone()), route);
}

pub fn get_accounted_idle(env: &Env, asset: &Address) -> i128 {
    env.storage()
        .instance()
        .get(&DataKey::AccountedIdle(asset.clone()))
        .unwrap_or(0)
}

pub fn set_accounted_idle(env: &Env, asset: &Address, amount: i128) {
    env.storage()
        .instance()
        .set(&DataKey::AccountedIdle(asset.clone()), &amount);
}

pub fn get_total_deposited(env: &Env, asset: &Address) -> i128 {
    env.storage()
        .instance()
        .get(&DataKey::TotalDeposited(asset.clone()))
        .unwrap_or(0)
}

pub fn set_total_deposited(env: &Env, asset: &Address, amount: i128) {
    env.storage()
        .instance()
        .set(&DataKey::TotalDeposited(asset.clone()), &amount);
}

pub fn get_total_withdrawn(env: &Env, asset: &Address) -> i128 {
    env.storage()
        .instance()
        .get(&DataKey::TotalWithdrawn(asset.clone()))
        .unwrap_or(0)
}

pub fn set_total_withdrawn(env: &Env, asset: &Address, amount: i128) {
    env.storage()
        .instance()
        .set(&DataKey::TotalWithdrawn(asset.clone()), &amount);
}

pub fn get_invoice_count(env: &Env) -> u64 {
    env.storage()
        .instance()
        .get(&DataKey::InvoiceCount)
        .unwrap_or(0)
}

pub fn set_invoice_count(env: &Env, count: u64) {
    env.storage().instance().set(&DataKey::InvoiceCount, &count);
}

pub fn get_invoice(env: &Env, invoice_id: u64) -> Option<InvoiceRecord> {
    env.storage()
        .persistent()
        .get(&DataKey::Invoice(invoice_id))
}

pub fn save_invoice(env: &Env, invoice_id: u64, record: &InvoiceRecord) {
    let key = DataKey::Invoice(invoice_id);
    env.storage().persistent().set(&key, record);
    env.storage()
        .persistent()
        .extend_ttl(&key, PERSISTENT_LIFETIME_THRESHOLD, PERSISTENT_BUMP_AMOUNT);
}

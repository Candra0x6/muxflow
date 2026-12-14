#![no_std]

pub mod blend;
pub mod error;
pub mod storage;
pub mod types;

use soroban_sdk::{contract, contractimpl, symbol_short, token, Address, Env, MuxedAddress};

use crate::error::MuxFlowError;
use crate::types::{AssetStats, InvoiceRecord, InvoiceStatus, TreasurySummary, YieldAdapterKind, YieldRoute};

#[contract]
pub struct MuxFlowTreasury;

fn emit_reconcile(
    env: &Env,
    invoice_id: u64,
    asset: &Address,
    amount: i128,
    payer: &Address,
    path: u32,
    yield_routed: bool,
) {
    #[allow(deprecated)]
    env.events().publish(
        (symbol_short!("muxflow"), symbol_short!("reconcile"), invoice_id),
        (asset.clone(), amount, payer.clone(), path, yield_routed),
    );
}

fn emit_yield_in(env: &Env, asset: &Address, pool: &Address, amount: i128, adapter_kind: u32) {
    #[allow(deprecated)]
    env.events().publish(
        (symbol_short!("muxflow"), symbol_short!("yield_in"), asset.clone()),
        (pool.clone(), amount, adapter_kind),
    );
}

fn emit_yield_out(env: &Env, asset: &Address, pool: &Address, amount: i128, destination: &Address) {
    #[allow(deprecated)]
    env.events().publish(
        (symbol_short!("muxflow"), symbol_short!("yield_out"), asset.clone()),
        (pool.clone(), amount, destination.clone()),
    );
}

fn route_or_hold_idle(
    env: &Env,
    asset: &Address,
    amount: i128,
) -> Result<(bool, YieldAdapterKind, InvoiceStatus), MuxFlowError> {
    if let Some(route) = storage::get_asset_route(env, asset) {
        if route.auto_supply && route.adapter_kind != YieldAdapterKind::None {
            blend::supply_to_pool(env, &route.pool_address, asset, amount);
            let total_dep = storage::get_total_deposited(env, asset)
                .checked_add(amount)
                .ok_or(MuxFlowError::ArithmeticOverflow)?;
            storage::set_total_deposited(env, asset, total_dep);
            emit_yield_in(
                env,
                asset,
                &route.pool_address,
                amount,
                route.adapter_kind.clone() as u32,
            );
            return Ok((true, route.adapter_kind, InvoiceStatus::PaidAndYielding));
        }
    }

    let idle = storage::get_accounted_idle(env, asset)
        .checked_add(amount)
        .ok_or(MuxFlowError::ArithmeticOverflow)?;
    storage::set_accounted_idle(env, asset, idle);
    Ok((false, YieldAdapterKind::None, InvoiceStatus::Paid))
}

fn reconcile_inner(
    env: &Env,
    invoice_id: u64,
    asset: Address,
    amount: i128,
    payer: Address,
) -> Result<InvoiceRecord, MuxFlowError> {
    if amount <= 0 {
        return Err(MuxFlowError::InvalidAmount);
    }

    // On-chain solvency proof: verify unallocated SAC balance >= amount
    let this = env.current_contract_address();
    let live_balance = token::TokenClient::new(env, &asset).balance(&this);
    let accounted_idle = storage::get_accounted_idle(env, &asset);
    let unallocated = live_balance
        .checked_sub(accounted_idle)
        .ok_or(MuxFlowError::InsufficientUnallocated)?;
    if unallocated < amount {
        return Err(MuxFlowError::InsufficientUnallocated);
    }

    let expected_amount = match storage::get_invoice(env, invoice_id) {
        Some(existing) => {
            if existing.status != InvoiceStatus::Pending {
                return Err(MuxFlowError::InvoiceAlreadyPaid);
            }
            if existing.asset != asset || amount < existing.expected_amount {
                return Err(MuxFlowError::InvoiceAmountMismatch);
            }
            existing.expected_amount
        }
        None => 0,
    };

    let (yield_routed, yield_kind, status) = route_or_hold_idle(env, &asset, amount)?;

    let record = InvoiceRecord {
        invoice_id,
        asset: asset.clone(),
        expected_amount,
        paid_amount: amount,
        payer: payer.clone(),
        status,
        yield_routed,
        yield_kind,
        settled_ledger: env.ledger().sequence(),
        settled_timestamp: env.ledger().timestamp(),
        settlement_path: 1,
    };

    storage::save_invoice(env, invoice_id, &record);
    let count = storage::get_invoice_count(env)
        .checked_add(1)
        .ok_or(MuxFlowError::ArithmeticOverflow)?;
    storage::set_invoice_count(env, count);
    storage::bump_instance(env);

    emit_reconcile(env, invoice_id, &asset, amount, &payer, 1, yield_routed);
    Ok(record)
}

#[contractimpl]
impl MuxFlowTreasury {
    pub fn __constructor(env: Env, admin: Address, relayer: Address) {
        storage::set_admin(&env, &admin);
        storage::set_relayer(&env, &relayer);
        storage::set_invoice_count(&env, 0);
        storage::bump_instance(&env);
    }

    pub fn set_asset_route(
        env: Env,
        asset: Address,
        route: YieldRoute,
    ) -> Result<(), MuxFlowError> {
        let admin = storage::get_admin(&env);
        admin.require_auth();
        storage::set_asset_route(&env, &asset, &route);
        storage::bump_instance(&env);
        Ok(())
    }

    pub fn set_relayer(env: Env, relayer: Address) -> Result<(), MuxFlowError> {
        let admin = storage::get_admin(&env);
        admin.require_auth();
        storage::set_relayer(&env, &relayer);
        storage::bump_instance(&env);
        Ok(())
    }

    pub fn register_invoice(
        env: Env,
        invoice_id: u64,
        asset: Address,
        expected_amount: i128,
    ) -> Result<InvoiceRecord, MuxFlowError> {
        let admin = storage::get_admin(&env);
        admin.require_auth();
        if expected_amount <= 0 {
            return Err(MuxFlowError::InvalidAmount);
        }
        if storage::get_invoice(&env, invoice_id).is_some() {
            return Err(MuxFlowError::InvoiceAlreadyPaid);
        }

        let record = InvoiceRecord {
            invoice_id,
            asset,
            expected_amount,
            paid_amount: 0,
            payer: admin,
            status: InvoiceStatus::Pending,
            yield_routed: false,
            yield_kind: YieldAdapterKind::None,
            settled_ledger: 0,
            settled_timestamp: 0,
            settlement_path: 0,
        };

        storage::save_invoice(&env, invoice_id, &record);
        storage::bump_instance(&env);
        Ok(record)
    }

    /// Path B — Atomic CAP-84 invoice payment accepting a `W...` MuxedAddress directly.
    pub fn pay_invoice(
        env: Env,
        from: Address,
        to: MuxedAddress,
        asset: Address,
        amount: i128,
    ) -> Result<InvoiceRecord, MuxFlowError> {
        from.require_auth();

        if amount <= 0 {
            return Err(MuxFlowError::InvalidAmount);
        }

        // CAP-84 invariant: verify base contract address equals this treasury
        let this = env.current_contract_address();
        if to.address() != this {
            return Err(MuxFlowError::WrongTargetContract);
        }

        // CAP-84 invariant: extract u64 invoice_id (never store MuxedAddress as key!)
        let invoice_id = to.id().ok_or(MuxFlowError::MissingMuxedId)?;

        let expected_amount = match storage::get_invoice(&env, invoice_id) {
            Some(existing) => {
                if existing.status != InvoiceStatus::Pending {
                    return Err(MuxFlowError::InvoiceAlreadyPaid);
                }
                if existing.asset != asset || amount < existing.expected_amount {
                    return Err(MuxFlowError::InvoiceAmountMismatch);
                }
                existing.expected_amount
            }
            None => 0,
        };

        // Native CAP-84 SAC transfer — emits canonical event with `to_muxed_id = invoice_id`
        token::TokenClient::new(&env, &asset).transfer(&from, &to, &amount);

        let (yield_routed, yield_kind, status) = route_or_hold_idle(&env, &asset, amount)?;

        let record = InvoiceRecord {
            invoice_id,
            asset: asset.clone(),
            expected_amount,
            paid_amount: amount,
            payer: from.clone(),
            status,
            yield_routed,
            yield_kind,
            settled_ledger: env.ledger().sequence(),
            settled_timestamp: env.ledger().timestamp(),
            settlement_path: 2,
        };

        storage::save_invoice(&env, invoice_id, &record);
        let count = storage::get_invoice_count(&env)
            .checked_add(1)
            .ok_or(MuxFlowError::ArithmeticOverflow)?;
        storage::set_invoice_count(&env, count);
        storage::bump_instance(&env);

        emit_reconcile(&env, invoice_id, &asset, amount, &from, 2, yield_routed);
        Ok(record)
    }

    /// Path A — Reconciler settlement for direct SAC `transfer(payer, W..., amount)` deposits.
    /// Authorized by the configured `Relayer` and guarded by an on-chain unallocated balance proof.
    pub fn reconcile_and_sweep(
        env: Env,
        invoice_id: u64,
        asset: Address,
        amount: i128,
        payer: Address,
    ) -> Result<InvoiceRecord, MuxFlowError> {
        let relayer = storage::get_relayer(&env);
        relayer.require_auth();
        reconcile_inner(&env, invoice_id, asset, amount, payer)
    }

    /// Admin fallback for Path A reconciliation with the exact same solvency invariant.
    pub fn reconcile_as_admin(
        env: Env,
        invoice_id: u64,
        asset: Address,
        amount: i128,
        payer: Address,
    ) -> Result<InvoiceRecord, MuxFlowError> {
        let admin = storage::get_admin(&env);
        admin.require_auth();
        reconcile_inner(&env, invoice_id, asset, amount, payer)
    }

    /// Withdraws principal + accrued yield from the configured Blend / MockVault adapter to `destination`.
    pub fn withdraw_yield(
        env: Env,
        asset: Address,
        amount: i128,
        destination: Address,
    ) -> Result<i128, MuxFlowError> {
        let admin = storage::get_admin(&env);
        admin.require_auth();

        if amount <= 0 {
            return Err(MuxFlowError::InvalidAmount);
        }

        let route = storage::get_asset_route(&env, &asset)
            .ok_or(MuxFlowError::AssetRouteNotConfigured)?;
        if route.adapter_kind == YieldAdapterKind::None {
            return Err(MuxFlowError::AssetRouteNotConfigured);
        }

        let this = env.current_contract_address();
        let token_client = token::TokenClient::new(&env, &asset);
        let balance_before = token_client.balance(&this);

        blend::withdraw_from_pool(&env, &route.pool_address, &asset, amount);

        let balance_after = token_client.balance(&this);
        let actual_withdrawn = balance_after
            .checked_sub(balance_before)
            .ok_or(MuxFlowError::YieldWithdrawFailed)?;
        if actual_withdrawn <= 0 {
            return Err(MuxFlowError::YieldWithdrawFailed);
        }

        token_client.transfer(&this, &destination, &actual_withdrawn);

        let total_withdrawn = storage::get_total_withdrawn(&env, &asset)
            .checked_add(actual_withdrawn)
            .ok_or(MuxFlowError::ArithmeticOverflow)?;
        storage::set_total_withdrawn(&env, &asset, total_withdrawn);
        storage::bump_instance(&env);

        emit_yield_out(
            &env,
            &asset,
            &route.pool_address,
            actual_withdrawn,
            &destination,
        );

        Ok(actual_withdrawn)
    }

    /// Withdraws non-supplied idle balance cleanly to `destination`.
    pub fn withdraw_idle(
        env: Env,
        asset: Address,
        amount: i128,
        destination: Address,
    ) -> Result<i128, MuxFlowError> {
        let admin = storage::get_admin(&env);
        admin.require_auth();

        if amount <= 0 {
            return Err(MuxFlowError::InvalidAmount);
        }

        let this = env.current_contract_address();
        let token_client = token::TokenClient::new(&env, &asset);
        let live_balance = token_client.balance(&this);
        if live_balance < amount {
            return Err(MuxFlowError::InvalidAmount);
        }

        let accounted_idle = storage::get_accounted_idle(&env, &asset);
        storage::set_accounted_idle(&env, &asset, accounted_idle.saturating_sub(amount));

        token_client.transfer(&this, &destination, &amount);

        let total_withdrawn = storage::get_total_withdrawn(&env, &asset)
            .checked_add(amount)
            .ok_or(MuxFlowError::ArithmeticOverflow)?;
        storage::set_total_withdrawn(&env, &asset, total_withdrawn);
        storage::bump_instance(&env);

        Ok(amount)
    }

    pub fn get_invoice(env: Env, invoice_id: u64) -> Option<InvoiceRecord> {
        storage::get_invoice(&env, invoice_id)
    }

    pub fn get_asset_route(env: Env, asset: Address) -> Option<YieldRoute> {
        storage::get_asset_route(&env, &asset)
    }

    pub fn get_asset_stats(env: Env, asset: Address) -> AssetStats {
        let this = env.current_contract_address();
        let live_balance = token::TokenClient::new(&env, &asset).balance(&this);
        let accounted_idle = storage::get_accounted_idle(&env, &asset);
        let unallocated_balance = live_balance.saturating_sub(accounted_idle);

        let (route_configured, adapter_kind, pool_address, auto_supply) =
            match storage::get_asset_route(&env, &asset) {
                Some(r) => (true, r.adapter_kind, r.pool_address, r.auto_supply),
                None => (false, YieldAdapterKind::None, this, false),
            };

        AssetStats {
            asset: asset.clone(),
            live_balance,
            accounted_idle,
            unallocated_balance,
            total_deposited: storage::get_total_deposited(&env, &asset),
            total_withdrawn: storage::get_total_withdrawn(&env, &asset),
            route_configured,
            adapter_kind,
            pool_address,
            auto_supply,
        }
    }

    pub fn get_treasury_summary(env: Env) -> TreasurySummary {
        TreasurySummary {
            admin: storage::get_admin(&env),
            relayer: storage::get_relayer(&env),
            invoice_count: storage::get_invoice_count(&env),
        }
    }
}

#[cfg(test)]
mod test;

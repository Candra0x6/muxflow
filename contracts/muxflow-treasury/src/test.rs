#![cfg(test)]

use super::*;
use crate::error::MuxFlowError;
use crate::storage::DataKey;
use crate::types::{InvoiceStatus, YieldAdapterKind, YieldRoute};
use mock_yield_vault::{MockYieldVault, MockYieldVaultClient};
use soroban_sdk::{
    testutils::{Address as _, Events, Ledger, MuxedAddress as _},
    token::{StellarAssetClient, TokenClient},
    Address, Env, MuxedAddress,
};

struct TestFixture<'a> {
    admin: Address,
    relayer: Address,
    buyer: Address,
    asset: Address,
    token: TokenClient<'a>,
    asset_admin: StellarAssetClient<'a>,
    vault_id: Address,
    vault: MockYieldVaultClient<'a>,
    treasury_id: Address,
    treasury: MuxFlowTreasuryClient<'a>,
}

fn setup<'a>(env: &'a Env) -> TestFixture<'a> {
    env.ledger().with_mut(|li| {
        li.timestamp = 1_700_000_000;
        li.sequence_number = 100;
    });

    let admin = Address::generate(env);
    let relayer = Address::generate(env);
    let buyer = Address::generate(env);
    let token_issuer = Address::generate(env);

    let sac = env.register_stellar_asset_contract_v2(token_issuer);
    let asset = sac.address();
    let token = TokenClient::new(env, &asset);
    let asset_admin = StellarAssetClient::new(env, &asset);

    let vault_id = env.register(MockYieldVault, (&admin, 480u32));
    let vault = MockYieldVaultClient::new(env, &vault_id);

    let treasury_id = env.register(MuxFlowTreasury, (&admin, &relayer));
    let treasury = MuxFlowTreasuryClient::new(env, &treasury_id);

    // Configure MockVault auto-supply route for the test asset
    treasury.set_asset_route(
        &asset,
        &YieldRoute {
            adapter_kind: YieldAdapterKind::MockVault,
            pool_address: vault_id.clone(),
            auto_supply: true,
        },
    );

    TestFixture {
        admin,
        relayer,
        buyer,
        asset,
        token,
        asset_admin,
        vault_id,
        vault,
        treasury_id,
        treasury,
    }
}

/// SC-01: Atomic pay_invoice with valid W... (MuxedAddress of C... + u64)
#[test]
fn sc01_atomic_pay_invoice_with_valid_w_address() {
    let env = Env::default();
    env.mock_all_auths();
    let fx = setup(&env);

    let amount: i128 = 250_000_000; // 25 tokens
    fx.asset_admin.mint(&fx.buyer, &amount);

    let invoice_id: u64 = 1042;
    let w_addr: MuxedAddress = MuxedAddress::new(fx.treasury_id.clone(), invoice_id);
    assert_eq!(w_addr.address(), fx.treasury_id);
    assert_eq!(w_addr.id(), Some(invoice_id));

    let record = fx
        .treasury
        .pay_invoice(&fx.buyer, &w_addr, &fx.asset, &amount);

    // Events emitted during pay_invoice (SAC transfer to W... + SAC transfer to vault + yield_in + reconcile)
    let pay_events = env.events().all().events().len();
    assert!(pay_events >= 4, "expected >=4 events, got {}", pay_events);

    assert_eq!(record.invoice_id, invoice_id);
    assert_eq!(record.paid_amount, amount);
    assert_eq!(record.payer, fx.buyer);
    assert_eq!(record.status, InvoiceStatus::PaidAndYielding);
    assert!(record.yield_routed);
    assert_eq!(record.yield_kind, YieldAdapterKind::MockVault);
    assert_eq!(record.settlement_path, 2);

    // Buyer balance debited, treasury auto-supplied to vault
    assert_eq!(fx.token.balance(&fx.buyer), 0);
    assert_eq!(fx.token.balance(&fx.treasury_id), 0);
    assert_eq!(fx.token.balance(&fx.vault_id), amount);

    let pos = fx.vault.get_position(&fx.treasury_id, &fx.asset);
    assert_eq!(pos.principal, amount);

    let stats = fx.treasury.get_asset_stats(&fx.asset);
    assert_eq!(stats.live_balance, 0);
    assert_eq!(stats.accounted_idle, 0);
    assert_eq!(stats.total_deposited, amount);
    assert!(stats.route_configured);

    let summary = fx.treasury.get_treasury_summary();
    assert_eq!(summary.admin, fx.admin);
    assert_eq!(summary.relayer, fx.relayer);
    assert_eq!(summary.invoice_count, 1);
}

/// SC-02: Atomic pay_invoice with plain C... (no muxed ID) fails with MissingMuxedId
#[test]
fn sc02_pay_invoice_without_muxed_id_fails() {
    let env = Env::default();
    env.mock_all_auths();
    let fx = setup(&env);

    let amount: i128 = 100_000_000;
    fx.asset_admin.mint(&fx.buyer, &amount);

    let plain_c: MuxedAddress = MuxedAddress::from(fx.treasury_id.clone());
    assert_eq!(plain_c.id(), None);

    let res = fx
        .treasury
        .try_pay_invoice(&fx.buyer, &plain_c, &fx.asset, &amount);
    assert_eq!(res, Err(Ok(MuxFlowError::MissingMuxedId)));
    assert_eq!(fx.token.balance(&fx.buyer), amount);
}

/// SC-03: Atomic pay_invoice with W... targeting a different contract fails with WrongTargetContract
#[test]
fn sc03_pay_invoice_wrong_target_contract_fails() {
    let env = Env::default();
    env.mock_all_auths();
    let fx = setup(&env);

    let amount: i128 = 100_000_000;
    fx.asset_admin.mint(&fx.buyer, &amount);

    let other_contract = fx.vault_id.clone();
    let wrong_w: MuxedAddress = MuxedAddress::new(other_contract, 9999);

    let res = fx
        .treasury
        .try_pay_invoice(&fx.buyer, &wrong_w, &fx.asset, &amount);
    assert_eq!(res, Err(Ok(MuxFlowError::WrongTargetContract)));
    assert_eq!(fx.token.balance(&fx.buyer), amount);
}

/// SC-04: Direct SAC transfer(payer, W..., amount) followed by reconcile_and_sweep
#[test]
fn sc04_direct_sac_transfer_and_reconcile_sweep() {
    let env = Env::default();
    env.mock_all_auths();
    let fx = setup(&env);

    let amount: i128 = 400_000_000; // 40 tokens
    fx.asset_admin.mint(&fx.buyer, &amount);

    let invoice_id: u64 = 2001;
    let w_addr: MuxedAddress = MuxedAddress::new(fx.treasury_id.clone(), invoice_id);

    // Step 1: Payer executes a direct native CAP-84 SAC transfer to W... (treasury never invoked yet)
    fx.token.transfer(&fx.buyer, &w_addr, &amount);
    assert_eq!(fx.token.balance(&fx.treasury_id), amount);

    let pre_stats = fx.treasury.get_asset_stats(&fx.asset);
    assert_eq!(pre_stats.unallocated_balance, amount);

    // Step 2: Authorized relayer calls reconcile_and_sweep
    let record = fx
        .treasury
        .reconcile_and_sweep(&invoice_id, &fx.asset, &amount, &fx.buyer);

    assert_eq!(record.invoice_id, invoice_id);
    assert_eq!(record.paid_amount, amount);
    assert_eq!(record.status, InvoiceStatus::PaidAndYielding);
    assert!(record.yield_routed);
    assert_eq!(record.settlement_path, 1);

    // Funds swept to MockYieldVault
    assert_eq!(fx.token.balance(&fx.treasury_id), 0);
    assert_eq!(fx.token.balance(&fx.vault_id), amount);
    assert_eq!(fx.vault.get_position(&fx.treasury_id, &fx.asset).principal, amount);
}

/// SC-05: reconcile_and_sweep called WITHOUT prior token transfer fails with InsufficientUnallocated
#[test]
fn sc05_reconcile_without_deposit_fails_solvency_proof() {
    let env = Env::default();
    env.mock_all_auths();
    let fx = setup(&env);

    let res = fx
        .treasury
        .try_reconcile_and_sweep(&3001, &fx.asset, &500_000_000, &fx.buyer);
    assert_eq!(res, Err(Ok(MuxFlowError::InsufficientUnallocated)));
    assert_eq!(fx.treasury.get_invoice(&3001), None);
}

/// SC-06: Duplicate payment / duplicate reconcile for same invoice_id fails with InvoiceAlreadyPaid
#[test]
fn sc06_duplicate_payment_and_reconcile_rejected() {
    let env = Env::default();
    env.mock_all_auths();
    let fx = setup(&env);

    let amount: i128 = 100_000_000;
    fx.asset_admin.mint(&fx.buyer, &(amount * 3));

    let invoice_id: u64 = 4001;
    let w_addr: MuxedAddress = MuxedAddress::new(fx.treasury_id.clone(), invoice_id);

    // First atomic payment succeeds
    fx.treasury
        .pay_invoice(&fx.buyer, &w_addr, &fx.asset, &amount);

    // Duplicate atomic pay_invoice fails
    let dup_atomic = fx
        .treasury
        .try_pay_invoice(&fx.buyer, &w_addr, &fx.asset, &amount);
    assert_eq!(dup_atomic, Err(Ok(MuxFlowError::InvoiceAlreadyPaid)));

    // Even if another direct transfer arrives, duplicate reconcile for same invoice_id fails
    fx.token.transfer(&fx.buyer, &w_addr, &amount);
    let dup_reconcile = fx
        .treasury
        .try_reconcile_and_sweep(&invoice_id, &fx.asset, &amount, &fx.buyer);
    assert_eq!(dup_reconcile, Err(Ok(MuxFlowError::InvoiceAlreadyPaid)));
}

/// SC-07: Pre-registered invoice paid with underpayment fails with InvoiceAmountMismatch
#[test]
fn sc07_preregistered_invoice_underpayment_rejected() {
    let env = Env::default();
    env.mock_all_auths();
    let fx = setup(&env);

    let expected: i128 = 500_000_000;
    let invoice_id: u64 = 5001;
    let pending = fx
        .treasury
        .register_invoice(&invoice_id, &fx.asset, &expected);
    assert_eq!(pending.status, InvoiceStatus::Pending);
    assert_eq!(pending.expected_amount, expected);

    fx.asset_admin.mint(&fx.buyer, &expected);
    let w_addr: MuxedAddress = MuxedAddress::new(fx.treasury_id.clone(), invoice_id);

    // Underpayment rejected
    let under = fx
        .treasury
        .try_pay_invoice(&fx.buyer, &w_addr, &fx.asset, &(expected - 1));
    assert_eq!(under, Err(Ok(MuxFlowError::InvoiceAmountMismatch)));

    // Exact payment succeeds
    let paid = fx
        .treasury
        .pay_invoice(&fx.buyer, &w_addr, &fx.asset, &expected);
    assert_eq!(paid.status, InvoiceStatus::PaidAndYielding);
    assert_eq!(paid.expected_amount, expected);
    assert_eq!(paid.paid_amount, expected);
}

/// SC-08: Multi-invoice stress test (10 distinct u64 invoice IDs on 1 contract)
#[test]
fn sc08_multi_invoice_stress_test_single_contract() {
    let env = Env::default();
    env.mock_all_auths();
    let fx = setup(&env);

    let per_invoice: i128 = 100_000_000; // 10 tokens each
    fx.asset_admin.mint(&fx.buyer, &(per_invoice * 10));

    for i in 1u64..=10u64 {
        let invoice_id = 8000 + i;
        let w_addr: MuxedAddress = MuxedAddress::new(fx.treasury_id.clone(), invoice_id);
        if i % 2 == 0 {
            // Path B: Atomic pay_invoice
            let rec = fx
                .treasury
                .pay_invoice(&fx.buyer, &w_addr, &fx.asset, &per_invoice);
            assert_eq!(rec.settlement_path, 2);
        } else {
            // Path A: Direct W... SAC transfer + reconcile_and_sweep
            fx.token.transfer(&fx.buyer, &w_addr, &per_invoice);
            let rec =
                fx.treasury
                    .reconcile_and_sweep(&invoice_id, &fx.asset, &per_invoice, &fx.buyer);
            assert_eq!(rec.settlement_path, 1);
        }
    }

    assert_eq!(fx.treasury.get_treasury_summary().invoice_count, 10);
    assert_eq!(fx.token.balance(&fx.vault_id), per_invoice * 10);

    for i in 1u64..=10u64 {
        let rec = fx.treasury.get_invoice(&(8000 + i)).unwrap();
        assert_eq!(rec.invoice_id, 8000 + i);
        assert_eq!(rec.paid_amount, per_invoice);
        assert_eq!(rec.status, InvoiceStatus::PaidAndYielding);
    }
}

/// SC-09a: withdraw_yield by admin returns principal + accrued yield
#[test]
fn sc09_withdraw_yield_by_admin_succeeds_with_yield() {
    let env = Env::default();
    env.mock_all_auths();
    let fx = setup(&env);

    let principal: i128 = 10_000_000_000; // 1,000 tokens
    let buffer: i128 = 1_000_000_000; // 100 tokens yield buffer
    fx.asset_admin.mint(&fx.buyer, &principal);
    fx.asset_admin.mint(&fx.admin, &buffer);

    fx.vault.fund_yield_buffer(&fx.admin, &fx.asset, &buffer);

    let w_addr: MuxedAddress = MuxedAddress::new(fx.treasury_id.clone(), 9001);
    fx.treasury
        .pay_invoice(&fx.buyer, &w_addr, &fx.asset, &principal);

    // Advance 1 year -> 4.80% APY on 1,000 tokens = 48 tokens (480_000_000)
    env.ledger().with_mut(|li| {
        li.timestamp += 31_536_000;
    });

    let merchant_wallet = Address::generate(&env);
    let withdrawn = fx
        .treasury
        .withdraw_yield(&fx.asset, &principal, &merchant_wallet);

    assert_eq!(withdrawn, principal + 480_000_000);
    assert_eq!(fx.token.balance(&merchant_wallet), principal + 480_000_000);
    assert_eq!(
        fx.treasury.get_asset_stats(&fx.asset).total_withdrawn,
        principal + 480_000_000
    );
}

/// SC-09b: withdraw_yield without admin authorization traps
#[test]
#[should_panic]
fn sc09_withdraw_yield_by_non_admin_traps() {
    let env = Env::default();
    env.mock_all_auths();
    let fx = setup(&env);

    let principal: i128 = 100_000_000;
    fx.asset_admin.mint(&fx.buyer, &principal);
    let w_addr: MuxedAddress = MuxedAddress::new(fx.treasury_id.clone(), 9002);
    fx.treasury
        .pay_invoice(&fx.buyer, &w_addr, &fx.asset, &principal);

    // Clear mocked auths so admin auth is NOT provided -> must trap on admin.require_auth()
    env.set_auths(&[]);
    let attacker = Address::generate(&env);
    fx.treasury
        .withdraw_yield(&fx.asset, &principal, &attacker);
}

/// SC-10a: CAP-84 Verification — proves MuxFlowTreasury keys Persistent storage strictly by u64
/// (DataKey::Invoice(u64)) and never by MuxedAddress, passing with zero host traps.
#[test]
fn sc10_cap84_storage_uses_u64_key_not_muxed_address() {
    let env = Env::default();
    env.mock_all_auths();
    let fx = setup(&env);

    let invoice_id: u64 = u64::MAX - 7; // High-bit u64 CAP-84 ID stress check
    let amount: i128 = 75_000_000;
    fx.asset_admin.mint(&fx.buyer, &amount);

    let w_addr: MuxedAddress = MuxedAddress::new(fx.treasury_id.clone(), invoice_id);
    fx.treasury
        .pay_invoice(&fx.buyer, &w_addr, &fx.asset, &amount);

    // Inspect raw Persistent storage directly to verify DataKey::Invoice(u64) holds the record
    let stored: Option<InvoiceRecord> = env.as_contract(&fx.treasury_id, || {
        env.storage()
            .persistent()
            .get(&DataKey::Invoice(invoice_id))
    });
    let rec = stored.expect("Invoice must be stored under DataKey::Invoice(u64)");
    assert_eq!(rec.invoice_id, invoice_id);
    assert_eq!(rec.paid_amount, amount);
}

/// SC-10b: CAP-84 Negative Verification — proves Protocol 30 Soroban host traps if a
/// W... MuxedAddress is ever used directly as a contract storage key.
#[test]
#[should_panic]
fn sc10_negative_host_traps_on_muxed_address_storage_key() {
    let env = Env::default();
    env.mock_all_auths();
    let fx = setup(&env);

    let w_addr: MuxedAddress = MuxedAddress::new(fx.treasury_id.clone(), 4242);
    env.as_contract(&fx.treasury_id, || {
        // Protocol 30 CAP-84 host invariant: storing under a MuxedAddress key MUST trap!
        env.storage().persistent().set(&w_addr, &1234i128);
    });
}

/// Bonus verification: Idle asset route (auto_supply = false) + withdraw_idle + set_relayer
#[test]
fn test_idle_route_and_withdraw_idle() {
    let env = Env::default();
    env.mock_all_auths();
    let fx = setup(&env);

    fx.treasury.set_asset_route(
        &fx.asset,
        &YieldRoute {
            adapter_kind: YieldAdapterKind::None,
            pool_address: fx.vault_id.clone(),
            auto_supply: false,
        },
    );

    let amount: i128 = 200_000_000;
    fx.asset_admin.mint(&fx.buyer, &amount);

    let w_addr: MuxedAddress = MuxedAddress::new(fx.treasury_id.clone(), 7001);
    let rec = fx
        .treasury
        .pay_invoice(&fx.buyer, &w_addr, &fx.asset, &amount);
    assert_eq!(rec.status, InvoiceStatus::Paid);
    assert!(!rec.yield_routed);

    let stats = fx.treasury.get_asset_stats(&fx.asset);
    assert_eq!(stats.live_balance, amount);
    assert_eq!(stats.accounted_idle, amount);
    assert_eq!(stats.unallocated_balance, 0);

    let dest = Address::generate(&env);
    let out = fx.treasury.withdraw_idle(&fx.asset, &amount, &dest);
    assert_eq!(out, amount);
    assert_eq!(fx.token.balance(&dest), amount);
    assert_eq!(fx.token.balance(&fx.treasury_id), 0);

    let new_relayer = Address::generate(&env);
    fx.treasury.set_relayer(&new_relayer);
    assert_eq!(fx.treasury.get_treasury_summary().relayer, new_relayer);
}

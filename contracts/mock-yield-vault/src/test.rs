#![cfg(test)]

use super::*;
use soroban_sdk::{
    testutils::{Address as _, Ledger},
    token::{StellarAssetClient, TokenClient},
    vec, Address, Env,
};

fn setup_vault(
    env: &Env,
    apy_bps: u32,
) -> (
    Address,
    MockYieldVaultClient<'_>,
    Address,
    TokenClient<'_>,
    StellarAssetClient<'_>,
    Address,
) {
    let admin = Address::generate(env);
    let token_admin = Address::generate(env);
    let sac = env.register_stellar_asset_contract_v2(token_admin);
    let asset = sac.address();
    let token_client = TokenClient::new(env, &asset);
    let asset_admin = StellarAssetClient::new(env, &asset);

    let vault_id = env.register(MockYieldVault, (&admin, apy_bps));
    let vault_client = MockYieldVaultClient::new(env, &vault_id);

    (vault_id, vault_client, asset, token_client, asset_admin, admin)
}

#[test]
fn test_supply_and_withdraw_with_yield_buffer() {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().with_mut(|li| {
        li.timestamp = 1_700_000_000;
    });

    // 480 bps = 4.80% APY
    let (vault_id, vault, asset, token, asset_admin, admin) = setup_vault(&env, 480);
    assert_eq!(vault.get_apy_bps(), 480);

    let user = Address::generate(&env);
    let principal: i128 = 10_000_000_000; // 1,000 tokens (7 decimals)
    let buffer_fund: i128 = 1_000_000_000; // 100 tokens buffer

    asset_admin.mint(&user, &principal);
    asset_admin.mint(&admin, &buffer_fund);

    // Pre-fund yield buffer
    let buf = vault.fund_yield_buffer(&admin, &asset, &buffer_fund);
    assert_eq!(buf, buffer_fund);
    assert_eq!(vault.get_yield_buffer(&asset), buffer_fund);

    // SupplyCollateral (request_type = 2)
    let supply_reqs = vec![
        &env,
        BlendRequest {
            address: asset.clone(),
            amount: principal,
            request_type: 2,
        },
    ];
    let positions = vault.submit(&user, &user, &user, &supply_reqs);
    assert_eq!(positions.collateral.get(0).unwrap(), principal);
    assert_eq!(token.balance(&vault_id), principal + buffer_fund);
    assert_eq!(token.balance(&user), 0);

    // Advance 1 full year (31_536_000 seconds) -> expected yield = 4.80% of 1000 = 48 tokens (480_000_000)
    env.ledger().with_mut(|li| {
        li.timestamp += 31_536_000;
    });

    let detail = vault.get_position(&user, &asset);
    assert_eq!(detail.principal, principal);
    assert_eq!(detail.accrued_yield, 480_000_000);

    // WithdrawCollateral (request_type = 3)
    let withdraw_reqs = vec![
        &env,
        BlendRequest {
            address: asset.clone(),
            amount: principal,
            request_type: 3,
        },
    ];
    let after_positions = vault.submit(&user, &user, &user, &withdraw_reqs);
    assert!(after_positions.collateral.is_empty());

    // User receives principal + 48 tokens yield!
    assert_eq!(token.balance(&user), principal + 480_000_000);
    assert_eq!(vault.get_yield_buffer(&asset), buffer_fund - 480_000_000);
}

#[test]
fn test_yield_capped_by_buffer_and_partial_withdraw() {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().with_mut(|li| {
        li.timestamp = 1_700_000_000;
    });

    let (_vault_id, vault, asset, token, asset_admin, admin) = setup_vault(&env, 1000); // 10% APY
    let user = Address::generate(&env);
    let principal: i128 = 1_000_000_000; // 100 tokens
    let tiny_buffer: i128 = 10_000_000; // 1 token buffer (less than 10 tokens accrued over 1 year)

    asset_admin.mint(&user, &principal);
    asset_admin.mint(&admin, &tiny_buffer);
    vault.fund_yield_buffer(&admin, &asset, &tiny_buffer);

    // Supply (request_type = 0)
    vault.submit(
        &user,
        &user,
        &user,
        &vec![
            &env,
            BlendRequest {
                address: asset.clone(),
                amount: principal,
                request_type: 0,
            },
        ],
    );

    // Advance 1 year -> accrued = 100_000_000 (10 tokens), but buffer only has 10_000_000 (1 token)
    env.ledger().with_mut(|li| {
        li.timestamp += 31_536_000;
    });

    // Partial withdraw of 50 tokens -> proportional yield = 5 tokens, capped at 1 token buffer
    vault.submit(
        &user,
        &user,
        &user,
        &vec![
            &env,
            BlendRequest {
                address: asset.clone(),
                amount: 500_000_000,
                request_type: 1,
            },
        ],
    );
    assert_eq!(token.balance(&user), 500_000_000 + tiny_buffer);
    assert_eq!(vault.get_yield_buffer(&asset), 0);

    // Withdraw remaining 50 tokens -> buffer is 0 so receives exact principal
    vault.submit(
        &user,
        &user,
        &user,
        &vec![
            &env,
            BlendRequest {
                address: asset.clone(),
                amount: 500_000_000,
                request_type: 1,
            },
        ],
    );
    assert_eq!(token.balance(&user), principal + tiny_buffer);
}

#[test]
fn test_vault_error_cases() {
    let env = Env::default();
    env.mock_all_auths();

    let (_vault_id, vault, asset, _token, _asset_admin, _admin) = setup_vault(&env, 480);
    let user = Address::generate(&env);

    // Zero amount rejected
    let res = vault.try_submit(
        &user,
        &user,
        &user,
        &vec![
            &env,
            BlendRequest {
                address: asset.clone(),
                amount: 0,
                request_type: 2,
            },
        ],
    );
    assert_eq!(res, Err(Ok(VaultError::InvalidAmount)));

    // Withdraw with no balance rejected
    let res = vault.try_submit(
        &user,
        &user,
        &user,
        &vec![
            &env,
            BlendRequest {
                address: asset.clone(),
                amount: 100,
                request_type: 3,
            },
        ],
    );
    assert_eq!(res, Err(Ok(VaultError::InsufficientBalance)));

    // Unsupported request_type rejected
    let res = vault.try_submit(
        &user,
        &user,
        &user,
        &vec![
            &env,
            BlendRequest {
                address: asset.clone(),
                amount: 100,
                request_type: 99,
            },
        ],
    );
    assert_eq!(res, Err(Ok(VaultError::UnsupportedRequestType)));
}

#![no_std]

use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, token, Address, Env, Map, Vec,
};

const SECONDS_PER_YEAR: i128 = 31_536_000;
const BPS_DENOMINATOR: i128 = 10_000;

const INSTANCE_LIFETIME_THRESHOLD: u32 = 17_280;
const INSTANCE_BUMP_AMOUNT: u32 = 518_400;
const PERSISTENT_LIFETIME_THRESHOLD: u32 = 17_280;
const PERSISTENT_BUMP_AMOUNT: u32 = 518_400;

/// Blend v2 / v2.1 ABI-identical Request struct.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct BlendRequest {
    pub address: Address,
    pub amount: i128,
    pub request_type: u32,
}

/// Blend v2 / v2.1 ABI-identical Positions struct.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct BlendPositions {
    pub collateral: Map<u32, i128>,
    pub liabilities: Map<u32, i128>,
    pub supply: Map<u32, i128>,
}

/// Detailed position view for MuxFlow dashboard & verification tooling.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct VaultPosition {
    pub user: Address,
    pub asset: Address,
    pub principal: i128,
    pub accrued_yield: i128,
    pub deposited_at: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
struct StoredPosition {
    principal: i128,
    accrued_yield: i128,
    last_updated: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
enum VaultDataKey {
    Admin,
    ApyBps,
    NextAssetIndex,
    AssetIndex(Address),
    YieldBuffer(Address),
    UserAssets(Address),
    Position(Address, Address),
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum VaultError {
    Unauthorized = 1,
    InvalidAmount = 2,
    InsufficientBalance = 3,
    UnsupportedRequestType = 4,
    ArithmeticOverflow = 5,
}

#[contract]
pub struct MockYieldVault;

fn bump_instance(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(INSTANCE_LIFETIME_THRESHOLD, INSTANCE_BUMP_AMOUNT);
}

fn get_or_assign_asset_index(env: &Env, asset: &Address) -> u32 {
    let key = VaultDataKey::AssetIndex(asset.clone());
    if let Some(idx) = env.storage().instance().get::<_, u32>(&key) {
        return idx;
    }
    let next_idx: u32 = env
        .storage()
        .instance()
        .get(&VaultDataKey::NextAssetIndex)
        .unwrap_or(0u32);
    env.storage().instance().set(&key, &next_idx);
    env.storage()
        .instance()
        .set(&VaultDataKey::NextAssetIndex, &(next_idx + 1));
    next_idx
}

fn track_user_asset(env: &Env, user: &Address, asset: &Address) {
    let key = VaultDataKey::UserAssets(user.clone());
    let mut assets: Vec<Address> = env
        .storage()
        .persistent()
        .get(&key)
        .unwrap_or_else(|| Vec::new(env));
    if !assets.contains(asset.clone()) {
        assets.push_back(asset.clone());
        env.storage().persistent().set(&key, &assets);
    }
    env.storage()
        .persistent()
        .extend_ttl(&key, PERSISTENT_LIFETIME_THRESHOLD, PERSISTENT_BUMP_AMOUNT);
}

fn compute_elapsed_yield(principal: i128, apy_bps: u32, last_updated: u64, now: u64) -> i128 {
    if principal <= 0 || apy_bps == 0 || now <= last_updated {
        return 0;
    }
    let elapsed = (now - last_updated) as i128;
    let denom = BPS_DENOMINATOR * SECONDS_PER_YEAR;
    principal
        .checked_mul(apy_bps as i128)
        .and_then(|v| v.checked_mul(elapsed))
        .map(|v| v / denom)
        .unwrap_or(0)
}

#[contractimpl]
impl MockYieldVault {
    pub fn __constructor(env: Env, admin: Address, apy_bps: u32) {
        env.storage().instance().set(&VaultDataKey::Admin, &admin);
        env.storage()
            .instance()
            .set(&VaultDataKey::ApyBps, &apy_bps);
        env.storage()
            .instance()
            .set(&VaultDataKey::NextAssetIndex, &0u32);
        bump_instance(&env);
    }

    /// Blend v2 / v2.1 ABI-identical submit entrypoint.
    /// - request_type 0 (Supply) | 2 (SupplyCollateral): pulls `amount` from `spender` and credits `to`.
    /// - request_type 1 (Withdraw) | 3 (WithdrawCollateral): withdraws `amount` from `from` plus
    ///   simulated time-elapsed linear yield (capped by pre-funded yield buffer) to `to`.
    pub fn submit(
        env: Env,
        from: Address,
        spender: Address,
        to: Address,
        requests: Vec<BlendRequest>,
    ) -> Result<BlendPositions, VaultError> {
        from.require_auth();
        if spender != from {
            spender.require_auth();
        }

        let this = env.current_contract_address();
        let apy_bps: u32 = env
            .storage()
            .instance()
            .get(&VaultDataKey::ApyBps)
            .unwrap_or(0);
        let now = env.ledger().timestamp();

        for req in requests.iter() {
            if req.amount <= 0 {
                return Err(VaultError::InvalidAmount);
            }

            let token_client = token::TokenClient::new(&env, &req.address);

            match req.request_type {
                // Supply (0) or SupplyCollateral (2)
                0 | 2 => {
                    token_client.transfer(&spender, &this, &req.amount);

                    let pos_key = VaultDataKey::Position(to.clone(), req.address.clone());
                    let mut pos: StoredPosition = env
                        .storage()
                        .persistent()
                        .get(&pos_key)
                        .unwrap_or(StoredPosition {
                            principal: 0,
                            accrued_yield: 0,
                            last_updated: now,
                        });

                    let earned =
                        compute_elapsed_yield(pos.principal, apy_bps, pos.last_updated, now);
                    pos.accrued_yield = pos
                        .accrued_yield
                        .checked_add(earned)
                        .ok_or(VaultError::ArithmeticOverflow)?;
                    pos.principal = pos
                        .principal
                        .checked_add(req.amount)
                        .ok_or(VaultError::ArithmeticOverflow)?;
                    pos.last_updated = now;

                    env.storage().persistent().set(&pos_key, &pos);
                    env.storage().persistent().extend_ttl(
                        &pos_key,
                        PERSISTENT_LIFETIME_THRESHOLD,
                        PERSISTENT_BUMP_AMOUNT,
                    );

                    get_or_assign_asset_index(&env, &req.address);
                    track_user_asset(&env, &to, &req.address);
                }
                // Withdraw (1) or WithdrawCollateral (3)
                1 | 3 => {
                    let pos_key = VaultDataKey::Position(from.clone(), req.address.clone());
                    let mut pos: StoredPosition = env
                        .storage()
                        .persistent()
                        .get(&pos_key)
                        .ok_or(VaultError::InsufficientBalance)?;

                    if pos.principal < req.amount {
                        return Err(VaultError::InsufficientBalance);
                    }

                    let earned =
                        compute_elapsed_yield(pos.principal, apy_bps, pos.last_updated, now);
                    let total_accrued = pos
                        .accrued_yield
                        .checked_add(earned)
                        .ok_or(VaultError::ArithmeticOverflow)?;

                    let target_yield = if req.amount == pos.principal {
                        total_accrued
                    } else {
                        total_accrued
                            .checked_mul(req.amount)
                            .map(|v| v / pos.principal)
                            .unwrap_or(0)
                    };

                    let buf_key = VaultDataKey::YieldBuffer(req.address.clone());
                    let buffer: i128 = env.storage().instance().get(&buf_key).unwrap_or(0);
                    let paid_yield = if target_yield <= buffer {
                        target_yield
                    } else {
                        buffer
                    };

                    if paid_yield > 0 {
                        env.storage().instance().set(&buf_key, &(buffer - paid_yield));
                    }

                    pos.principal = pos
                        .principal
                        .checked_sub(req.amount)
                        .ok_or(VaultError::ArithmeticOverflow)?;
                    pos.accrued_yield = total_accrued
                        .checked_sub(paid_yield)
                        .unwrap_or(0);
                    pos.last_updated = now;

                    env.storage().persistent().set(&pos_key, &pos);
                    env.storage().persistent().extend_ttl(
                        &pos_key,
                        PERSISTENT_LIFETIME_THRESHOLD,
                        PERSISTENT_BUMP_AMOUNT,
                    );

                    let payout = req
                        .amount
                        .checked_add(paid_yield)
                        .ok_or(VaultError::ArithmeticOverflow)?;
                    token_client.transfer(&this, &to, &payout);
                }
                _ => return Err(VaultError::UnsupportedRequestType),
            }
        }

        bump_instance(&env);
        Ok(Self::get_positions(env, from))
    }

    /// Blend v2 / v2.1 ABI-identical position getter.
    pub fn get_positions(env: Env, address: Address) -> BlendPositions {
        let mut collateral = Map::new(&env);
        let liabilities = Map::new(&env);
        let supply = Map::new(&env);

        let assets_key = VaultDataKey::UserAssets(address.clone());
        let assets: Vec<Address> = env
            .storage()
            .persistent()
            .get(&assets_key)
            .unwrap_or_else(|| Vec::new(&env));

        for asset in assets.iter() {
            let pos_key = VaultDataKey::Position(address.clone(), asset.clone());
            if let Some(pos) = env.storage().persistent().get::<_, StoredPosition>(&pos_key) {
                if pos.principal > 0 {
                    if let Some(idx) = env
                        .storage()
                        .instance()
                        .get::<_, u32>(&VaultDataKey::AssetIndex(asset.clone()))
                    {
                        collateral.set(idx, pos.principal);
                    }
                }
            }
        }

        BlendPositions {
            collateral,
            liabilities,
            supply,
        }
    }

    /// Detailed position readout including simulated time-elapsed yield.
    pub fn get_position(env: Env, user: Address, asset: Address) -> VaultPosition {
        let pos_key = VaultDataKey::Position(user.clone(), asset.clone());
        let apy_bps: u32 = env
            .storage()
            .instance()
            .get(&VaultDataKey::ApyBps)
            .unwrap_or(0);
        let now = env.ledger().timestamp();

        match env.storage().persistent().get::<_, StoredPosition>(&pos_key) {
            Some(pos) => {
                let earned = compute_elapsed_yield(pos.principal, apy_bps, pos.last_updated, now);
                VaultPosition {
                    user,
                    asset,
                    principal: pos.principal,
                    accrued_yield: pos.accrued_yield.saturating_add(earned),
                    deposited_at: pos.last_updated,
                }
            }
            None => VaultPosition {
                user,
                asset,
                principal: 0,
                accrued_yield: 0,
                deposited_at: 0,
            },
        }
    }

    /// Pre-funds the vault's yield buffer for an asset so withdrawals pay real on-chain yield.
    pub fn fund_yield_buffer(
        env: Env,
        from: Address,
        asset: Address,
        amount: i128,
    ) -> Result<i128, VaultError> {
        from.require_auth();
        if amount <= 0 {
            return Err(VaultError::InvalidAmount);
        }
        let this = env.current_contract_address();
        token::TokenClient::new(&env, &asset).transfer(&from, &this, &amount);

        let key = VaultDataKey::YieldBuffer(asset);
        let current: i128 = env.storage().instance().get(&key).unwrap_or(0);
        let updated = current
            .checked_add(amount)
            .ok_or(VaultError::ArithmeticOverflow)?;
        env.storage().instance().set(&key, &updated);
        bump_instance(&env);
        Ok(updated)
    }

    pub fn get_apy_bps(env: Env) -> u32 {
        env.storage()
            .instance()
            .get(&VaultDataKey::ApyBps)
            .unwrap_or(0)
    }

    pub fn get_yield_buffer(env: Env, asset: Address) -> i128 {
        env.storage()
            .instance()
            .get(&VaultDataKey::YieldBuffer(asset))
            .unwrap_or(0)
    }
}

#[cfg(test)]
mod test;

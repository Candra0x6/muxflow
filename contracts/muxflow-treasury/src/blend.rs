use soroban_sdk::{
    auth::{ContractContext, InvokerContractAuthEntry, SubContractInvocation},
    contracttype, vec, Address, Env, IntoVal, Map, Symbol, Vec,
};

/// Live-verified Blend v2 / v2.1 Pool Request ABI (no `blend-contract-sdk` dependency).
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct BlendRequest {
    pub address: Address,
    pub amount: i128,
    pub request_type: u32,
}

/// Live-verified Blend v2 / v2.1 Pool Positions ABI.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct BlendPositions {
    pub collateral: Map<u32, i128>,
    pub liabilities: Map<u32, i128>,
    pub supply: Map<u32, i128>,
}

pub const REQ_SUPPLY: u32 = 0;
pub const REQ_WITHDRAW: u32 = 1;
pub const REQ_SUPPLY_COLLATERAL: u32 = 2;
pub const REQ_WITHDRAW_COLLATERAL: u32 = 3;

/// Supplies `amount` of `asset` from this contract into a Blend v2/v2.1 Pool
/// (or Blend-ABI-identical `MockYieldVault`) using `SupplyCollateral` (request_type = 2).
pub fn supply_to_pool(env: &Env, pool: &Address, asset: &Address, amount: i128) -> BlendPositions {
    let this = env.current_contract_address();

    // Authorize the pool contract to pull `amount` of `asset` from this treasury via SAC transfer.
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

    env.invoke_contract(
        pool,
        &Symbol::new(env, "submit"),
        vec![
            env,
            this.clone().into_val(env),
            this.clone().into_val(env),
            this.into_val(env),
            requests.into_val(env),
        ],
    )
}

/// Withdraws `amount` of `asset` from a Blend v2/v2.1 Pool (or `MockYieldVault`)
/// back to this contract using `WithdrawCollateral` (request_type = 3).
pub fn withdraw_from_pool(
    env: &Env,
    pool: &Address,
    asset: &Address,
    amount: i128,
) -> BlendPositions {
    let this = env.current_contract_address();

    let requests: Vec<BlendRequest> = vec![
        env,
        BlendRequest {
            address: asset.clone(),
            amount,
            request_type: REQ_WITHDRAW_COLLATERAL,
        },
    ];

    env.invoke_contract(
        pool,
        &Symbol::new(env, "submit"),
        vec![
            env,
            this.clone().into_val(env),
            this.clone().into_val(env),
            this.into_val(env),
            requests.into_val(env),
        ],
    )
}

use soroban_sdk::contracterror;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum MuxFlowError {
    Unauthorized = 1,
    InvalidAmount = 2,
    MissingMuxedId = 3,
    WrongTargetContract = 4,
    InvoiceAlreadyPaid = 5,
    InvoiceAmountMismatch = 6,
    InsufficientUnallocated = 7,
    AssetRouteNotConfigured = 8,
    YieldSupplyFailed = 9,
    YieldWithdrawFailed = 10,
    ArithmeticOverflow = 11,
    InvoiceNotFound = 12,
}

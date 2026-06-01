use soroban_sdk::{contracttype, Address, String};

/// Lifecycle state of a marketplace listing/order.
///
/// ```text
/// Listed ──order──> Ordered ──deliver──> Delivered ──confirm──> Completed
///   │                 │                                  (price → seller − fee)
///   │ cancel_listing  │ refund_expired (past deadline)
///   ▼                 ▼
/// Cancelled         Cancelled (price → buyer)
/// ```
#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum ListingStatus {
    /// Posted by the seller and available to order.
    Listed,
    /// A buyer has ordered and locked the price in escrow.
    Ordered,
    /// The seller has marked the item/service as delivered.
    Delivered,
    /// The buyer confirmed receipt; funds released (seller + protocol fee).
    Completed,
    /// Cancelled before order, or refunded to the buyer after expiry.
    Cancelled,
}

/// A single marketplace listing and its escrow state.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Listing {
    pub id: u64,
    pub seller: Address,
    pub buyer: Option<Address>,
    /// SEP-41 token the price is denominated in.
    pub token: Address,
    /// Price in the token's smallest unit.
    pub price: i128,
    pub status: ListingStatus,
    /// Off-chain pointer to the item description (URL/hash).
    pub metadata: String,
    pub created_at: u64,
    /// Unix-seconds deadline for delivery after an order; `0` = none.
    pub deadline: u64,
}

/// Protocol configuration, set once at construction.
#[contracttype]
#[derive(Clone, Debug)]
pub struct Config {
    /// Account that receives protocol fees.
    pub fee_collector: Address,
    /// Protocol fee in basis points (100 = 1%).
    pub fee_bps: u32,
}

/// Storage keys.
#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    /// Protocol config (instance storage).
    Config,
    /// Monotonic counter for the next listing id (instance storage).
    ListingCount,
    /// A listing keyed by id (persistent storage).
    Listing(u64),
}

use soroban_sdk::contracterror;

/// Errors returned by the TrustCart marketplace escrow contract.
#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    /// Contract has already been initialized.
    AlreadyInitialized = 1,
    /// No listing exists for the supplied id.
    ListingNotFound = 2,
    /// The caller is not allowed to perform this action.
    Unauthorized = 3,
    /// The listing is not in a state that allows this transition.
    InvalidStatus = 4,
    /// The price must be strictly greater than zero.
    InvalidPrice = 5,
    /// The fee in basis points exceeds the allowed maximum.
    InvalidFee = 6,
    /// The supplied deadline is in the past.
    InvalidDeadline = 7,
    /// The metadata pointer exceeds the maximum allowed length.
    MetadataTooLong = 8,
    /// The listing has no buyer for this operation.
    NoBuyer = 9,
    /// The order deadline has not yet passed, so it cannot be refunded.
    DeadlineNotReached = 10,
    /// The listing has no deadline, so an order can never expire.
    NoDeadline = 11,
}

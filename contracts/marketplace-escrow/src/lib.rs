#![no_std]
//! # TrustCart Marketplace Escrow
//!
//! A peer-to-peer marketplace where every order is protected by Soroban escrow.
//! A seller lists an item; a buyer orders and locks the price in escrow; the
//! seller delivers; the buyer confirms and the contract releases the price to the
//! seller minus a small protocol fee. No platform holds the funds.

mod error;
mod storage;
mod types;

#[cfg(test)]
mod test;

pub use error::Error;
pub use types::{Config, DataKey, Listing, ListingStatus};

use soroban_sdk::{contract, contractimpl, symbol_short, token, Address, Env, String, Vec};

const MAX_POINTER_LEN: u32 = 512;
const MAX_FEE_BPS: u32 = 1_000; // 10% ceiling
const BPS_DENOMINATOR: i128 = 10_000;

#[contract]
pub struct MarketplaceEscrow;

#[contractimpl]
impl MarketplaceEscrow {
    /// Initialize the marketplace with the protocol fee collector and rate.
    /// Called once, at deploy time, with constructor arguments.
    pub fn __constructor(env: Env, fee_collector: Address, fee_bps: u32) {
        if storage::has_config(&env) {
            panic_with_error(&env, Error::AlreadyInitialized);
        }
        if fee_bps > MAX_FEE_BPS {
            panic_with_error(&env, Error::InvalidFee);
        }
        storage::set_config(
            &env,
            &Config {
                fee_collector,
                fee_bps,
            },
        );
        storage::extend_instance(&env);
    }

    /// List an item for sale. No escrow is locked until a buyer orders.
    pub fn create_listing(
        env: Env,
        seller: Address,
        token: Address,
        price: i128,
        deadline: u64,
        metadata: String,
    ) -> Result<u64, Error> {
        seller.require_auth();

        if price <= 0 {
            return Err(Error::InvalidPrice);
        }
        if metadata.len() > MAX_POINTER_LEN {
            return Err(Error::MetadataTooLong);
        }
        let now = env.ledger().timestamp();
        if deadline != 0 && deadline <= now {
            return Err(Error::InvalidDeadline);
        }

        let id = storage::listing_count(&env);
        let listing = Listing {
            id,
            seller: seller.clone(),
            buyer: None,
            token,
            price,
            status: ListingStatus::Listed,
            metadata,
            created_at: now,
            deadline,
        };
        storage::set_listing(&env, &listing);
        storage::set_listing_count(&env, id + 1);
        storage::extend_instance(&env);

        env.events()
            .publish((symbol_short!("listed"), id), (seller, price));
        Ok(id)
    }

    /// Order a listed item, locking the price in escrow. Requires buyer auth.
    pub fn order(env: Env, listing_id: u64, buyer: Address) -> Result<(), Error> {
        buyer.require_auth();

        let mut listing = storage::get_listing(&env, listing_id).ok_or(Error::ListingNotFound)?;
        if listing.status != ListingStatus::Listed {
            return Err(Error::InvalidStatus);
        }

        token::Client::new(&env, &listing.token).transfer(
            &buyer,
            &env.current_contract_address(),
            &listing.price,
        );

        listing.buyer = Some(buyer.clone());
        listing.status = ListingStatus::Ordered;
        storage::set_listing(&env, &listing);
        storage::extend_instance(&env);

        env.events()
            .publish((symbol_short!("ordered"), listing_id), buyer);
        Ok(())
    }

    /// Mark an order as delivered. Requires the seller's authorization.
    pub fn deliver(env: Env, listing_id: u64) -> Result<(), Error> {
        let mut listing = storage::get_listing(&env, listing_id).ok_or(Error::ListingNotFound)?;
        listing.seller.require_auth();

        if listing.status != ListingStatus::Ordered {
            return Err(Error::InvalidStatus);
        }
        listing.status = ListingStatus::Delivered;
        storage::set_listing(&env, &listing);
        storage::extend_instance(&env);

        env.events().publish(
            (symbol_short!("delivered"), listing_id),
            listing.seller.clone(),
        );
        Ok(())
    }

    /// Confirm receipt, releasing escrow to the seller minus the protocol fee.
    /// Requires the buyer's authorization.
    pub fn confirm(env: Env, listing_id: u64) -> Result<(), Error> {
        let mut listing = storage::get_listing(&env, listing_id).ok_or(Error::ListingNotFound)?;
        let buyer = listing.buyer.clone().ok_or(Error::NoBuyer)?;
        buyer.require_auth();

        if listing.status != ListingStatus::Delivered {
            return Err(Error::InvalidStatus);
        }

        let config = storage::get_config(&env).ok_or(Error::Unauthorized)?;
        let fee = listing.price * (config.fee_bps as i128) / BPS_DENOMINATOR;
        let seller_amount = listing.price - fee;

        let client = token::Client::new(&env, &listing.token);
        let contract = env.current_contract_address();
        if fee > 0 {
            client.transfer(&contract, &config.fee_collector, &fee);
        }
        client.transfer(&contract, &listing.seller, &seller_amount);

        listing.status = ListingStatus::Completed;
        storage::set_listing(&env, &listing);
        storage::extend_instance(&env);

        env.events().publish(
            (symbol_short!("completed"), listing_id),
            (listing.seller.clone(), seller_amount, fee),
        );
        Ok(())
    }

    /// Cancel a listing that has not been ordered. Requires the seller's auth.
    pub fn cancel_listing(env: Env, listing_id: u64) -> Result<(), Error> {
        let mut listing = storage::get_listing(&env, listing_id).ok_or(Error::ListingNotFound)?;
        listing.seller.require_auth();

        if listing.status != ListingStatus::Listed {
            return Err(Error::InvalidStatus);
        }
        listing.status = ListingStatus::Cancelled;
        storage::set_listing(&env, &listing);
        storage::extend_instance(&env);

        env.events().publish(
            (symbol_short!("cancelled"), listing_id),
            listing.seller.clone(),
        );
        Ok(())
    }

    /// Refund the buyer of an undelivered order whose deadline has passed.
    /// Requires the buyer's authorization.
    pub fn refund_expired(env: Env, listing_id: u64) -> Result<(), Error> {
        let mut listing = storage::get_listing(&env, listing_id).ok_or(Error::ListingNotFound)?;
        let buyer = listing.buyer.clone().ok_or(Error::NoBuyer)?;
        buyer.require_auth();

        if listing.status != ListingStatus::Ordered {
            return Err(Error::InvalidStatus);
        }
        if listing.deadline == 0 {
            return Err(Error::NoDeadline);
        }
        if env.ledger().timestamp() <= listing.deadline {
            return Err(Error::DeadlineNotReached);
        }

        token::Client::new(&env, &listing.token).transfer(
            &env.current_contract_address(),
            &buyer,
            &listing.price,
        );

        listing.status = ListingStatus::Cancelled;
        storage::set_listing(&env, &listing);
        storage::extend_instance(&env);

        env.events()
            .publish((symbol_short!("refunded"), listing_id), buyer);
        Ok(())
    }

    // ---- Read-only views -------------------------------------------------

    pub fn get_listing(env: Env, listing_id: u64) -> Result<Listing, Error> {
        storage::get_listing(&env, listing_id).ok_or(Error::ListingNotFound)
    }

    pub fn listing_count(env: Env) -> u64 {
        storage::listing_count(&env)
    }

    pub fn get_config(env: Env) -> Result<Config, Error> {
        storage::get_config(&env).ok_or(Error::Unauthorized)
    }

    pub fn list_listings(env: Env, start: u64, limit: u32) -> Vec<Listing> {
        let total = storage::listing_count(&env);
        let capped = if limit > 100 { 100 } else { limit };
        let mut out = Vec::new(&env);
        let mut id = start;
        while id < total && out.len() < capped {
            if let Some(l) = storage::get_listing(&env, id) {
                out.push_back(l);
            }
            id += 1;
        }
        out
    }
}

fn panic_with_error(env: &Env, error: Error) -> ! {
    soroban_sdk::panic_with_error!(env, error)
}

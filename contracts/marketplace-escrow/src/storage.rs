use soroban_sdk::Env;

use crate::types::{Config, DataKey, Listing};

const DAY_IN_LEDGERS: u32 = 17_280;
const INSTANCE_BUMP_AMOUNT: u32 = 14 * DAY_IN_LEDGERS;
const INSTANCE_LIFETIME_THRESHOLD: u32 = INSTANCE_BUMP_AMOUNT - DAY_IN_LEDGERS;
const LISTING_BUMP_AMOUNT: u32 = 30 * DAY_IN_LEDGERS;
const LISTING_LIFETIME_THRESHOLD: u32 = LISTING_BUMP_AMOUNT - DAY_IN_LEDGERS;

pub fn extend_instance(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(INSTANCE_LIFETIME_THRESHOLD, INSTANCE_BUMP_AMOUNT);
}

pub fn has_config(env: &Env) -> bool {
    env.storage().instance().has(&DataKey::Config)
}

pub fn get_config(env: &Env) -> Option<Config> {
    env.storage().instance().get(&DataKey::Config)
}

pub fn set_config(env: &Env, config: &Config) {
    env.storage().instance().set(&DataKey::Config, config);
}

pub fn listing_count(env: &Env) -> u64 {
    env.storage()
        .instance()
        .get(&DataKey::ListingCount)
        .unwrap_or(0)
}

pub fn set_listing_count(env: &Env, value: u64) {
    env.storage().instance().set(&DataKey::ListingCount, &value);
}

pub fn get_listing(env: &Env, id: u64) -> Option<Listing> {
    let key = DataKey::Listing(id);
    let listing = env.storage().persistent().get::<_, Listing>(&key);
    if listing.is_some() {
        env.storage().persistent().extend_ttl(
            &key,
            LISTING_LIFETIME_THRESHOLD,
            LISTING_BUMP_AMOUNT,
        );
    }
    listing
}

pub fn set_listing(env: &Env, listing: &Listing) {
    let key = DataKey::Listing(listing.id);
    env.storage().persistent().set(&key, listing);
    env.storage()
        .persistent()
        .extend_ttl(&key, LISTING_LIFETIME_THRESHOLD, LISTING_BUMP_AMOUNT);
}

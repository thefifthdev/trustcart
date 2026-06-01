extern crate std;

use soroban_sdk::{
    testutils::{Address as _, Ledger as _},
    token, Address, Env, String,
};

use crate::{Error, ListingStatus, MarketplaceEscrow, MarketplaceEscrowClient};

struct Setup<'a> {
    env: Env,
    seller: Address,
    buyer: Address,
    fee_collector: Address,
    token: token::Client<'a>,
    token_id: Address,
    client: MarketplaceEscrowClient<'a>,
}

// 1% protocol fee (100 bps).
const FEE_BPS: u32 = 100;

fn setup<'a>() -> Setup<'a> {
    let env = Env::default();
    env.mock_all_auths();

    let admin = Address::generate(&env);
    let seller = Address::generate(&env);
    let buyer = Address::generate(&env);
    let fee_collector = Address::generate(&env);

    let sac = env.register_stellar_asset_contract_v2(admin.clone());
    let token_id = sac.address();
    let token = token::Client::new(&env, &token_id);
    token::StellarAssetClient::new(&env, &token_id).mint(&buyer, &10_000);

    let contract_id = env.register(MarketplaceEscrow, (fee_collector.clone(), FEE_BPS));
    let client = MarketplaceEscrowClient::new(&env, &contract_id);

    Setup {
        env,
        seller,
        buyer,
        fee_collector,
        token,
        token_id,
        client,
    }
}

fn meta(env: &Env) -> String {
    String::from_str(env, "ipfs://item")
}

#[test]
fn constructor_sets_config() {
    let s = setup();
    let cfg = s.client.get_config();
    assert_eq!(cfg.fee_bps, FEE_BPS);
    assert_eq!(cfg.fee_collector, s.fee_collector);
}

#[test]
fn create_listing_does_not_lock_funds() {
    let s = setup();
    let id = s
        .client
        .create_listing(&s.seller, &s.token_id, &1_000, &0, &meta(&s.env));
    assert_eq!(id, 0);
    let l = s.client.get_listing(&id);
    assert_eq!(l.status, ListingStatus::Listed);
    assert_eq!(s.token.balance(&s.client.address), 0);
}

#[test]
fn create_listing_rejects_zero_price() {
    let s = setup();
    assert_eq!(
        s.client
            .try_create_listing(&s.seller, &s.token_id, &0, &0, &meta(&s.env)),
        Err(Ok(Error::InvalidPrice))
    );
}

#[test]
fn create_listing_rejects_past_deadline() {
    let s = setup();
    s.env.ledger().with_mut(|l| l.timestamp = 1_000);
    assert_eq!(
        s.client
            .try_create_listing(&s.seller, &s.token_id, &10, &500, &meta(&s.env)),
        Err(Ok(Error::InvalidDeadline))
    );
}

#[test]
fn create_listing_rejects_long_metadata() {
    let s = setup();
    let long = String::from_str(&s.env, &"x".repeat(513));
    assert_eq!(
        s.client
            .try_create_listing(&s.seller, &s.token_id, &10, &0, &long),
        Err(Ok(Error::MetadataTooLong))
    );
}

#[test]
fn order_locks_price_in_escrow() {
    let s = setup();
    let id = s
        .client
        .create_listing(&s.seller, &s.token_id, &1_000, &0, &meta(&s.env));
    s.client.order(&id, &s.buyer);
    assert_eq!(s.token.balance(&s.buyer), 9_000);
    assert_eq!(s.token.balance(&s.client.address), 1_000);
    assert_eq!(s.client.get_listing(&id).status, ListingStatus::Ordered);
}

#[test]
fn order_nonexistent_errors() {
    let s = setup();
    assert_eq!(
        s.client.try_order(&9, &s.buyer),
        Err(Ok(Error::ListingNotFound))
    );
}

#[test]
fn order_already_ordered_errors() {
    let s = setup();
    let id = s
        .client
        .create_listing(&s.seller, &s.token_id, &100, &0, &meta(&s.env));
    s.client.order(&id, &s.buyer);
    let other = Address::generate(&s.env);
    assert_eq!(
        s.client.try_order(&id, &other),
        Err(Ok(Error::InvalidStatus))
    );
}

#[test]
fn deliver_transitions_to_delivered() {
    let s = setup();
    let id = s
        .client
        .create_listing(&s.seller, &s.token_id, &100, &0, &meta(&s.env));
    s.client.order(&id, &s.buyer);
    s.client.deliver(&id);
    assert_eq!(s.client.get_listing(&id).status, ListingStatus::Delivered);
}

#[test]
fn deliver_requires_ordered() {
    let s = setup();
    let id = s
        .client
        .create_listing(&s.seller, &s.token_id, &100, &0, &meta(&s.env));
    assert_eq!(s.client.try_deliver(&id), Err(Ok(Error::InvalidStatus)));
}

#[test]
fn confirm_releases_price_minus_fee() {
    let s = setup();
    let id = s
        .client
        .create_listing(&s.seller, &s.token_id, &1_000, &0, &meta(&s.env));
    s.client.order(&id, &s.buyer);
    s.client.deliver(&id);
    s.client.confirm(&id);

    // 1% of 1000 = 10 fee; seller gets 990.
    assert_eq!(s.token.balance(&s.seller), 990);
    assert_eq!(s.token.balance(&s.fee_collector), 10);
    assert_eq!(s.token.balance(&s.client.address), 0);
    assert_eq!(s.client.get_listing(&id).status, ListingStatus::Completed);
}

#[test]
fn confirm_requires_delivered() {
    let s = setup();
    let id = s
        .client
        .create_listing(&s.seller, &s.token_id, &100, &0, &meta(&s.env));
    s.client.order(&id, &s.buyer);
    assert_eq!(s.client.try_confirm(&id), Err(Ok(Error::InvalidStatus)));
}

#[test]
fn full_flow_with_fee() {
    let s = setup();
    let id = s
        .client
        .create_listing(&s.seller, &s.token_id, &5_000, &0, &meta(&s.env));
    s.client.order(&id, &s.buyer);
    s.client.deliver(&id);
    s.client.confirm(&id);
    assert_eq!(s.token.balance(&s.buyer), 5_000);
    assert_eq!(s.token.balance(&s.seller), 4_950); // 5000 - 1%
    assert_eq!(s.token.balance(&s.fee_collector), 50);
}

#[test]
fn cancel_listing_refunds_nothing_when_unordered() {
    let s = setup();
    let id = s
        .client
        .create_listing(&s.seller, &s.token_id, &100, &0, &meta(&s.env));
    s.client.cancel_listing(&id);
    assert_eq!(s.client.get_listing(&id).status, ListingStatus::Cancelled);
}

#[test]
fn cancel_listing_requires_listed() {
    let s = setup();
    let id = s
        .client
        .create_listing(&s.seller, &s.token_id, &100, &0, &meta(&s.env));
    s.client.order(&id, &s.buyer);
    assert_eq!(
        s.client.try_cancel_listing(&id),
        Err(Ok(Error::InvalidStatus))
    );
}

#[test]
fn refund_expired_returns_price_to_buyer() {
    let s = setup();
    s.env.ledger().with_mut(|l| l.timestamp = 1_000);
    let id = s
        .client
        .create_listing(&s.seller, &s.token_id, &1_000, &2_000, &meta(&s.env));
    s.client.order(&id, &s.buyer);
    assert_eq!(s.token.balance(&s.buyer), 9_000);

    s.env.ledger().with_mut(|l| l.timestamp = 3_000);
    s.client.refund_expired(&id);
    assert_eq!(s.token.balance(&s.buyer), 10_000);
    assert_eq!(s.client.get_listing(&id).status, ListingStatus::Cancelled);
}

#[test]
fn refund_before_deadline_errors() {
    let s = setup();
    s.env.ledger().with_mut(|l| l.timestamp = 1_000);
    let id = s
        .client
        .create_listing(&s.seller, &s.token_id, &100, &5_000, &meta(&s.env));
    s.client.order(&id, &s.buyer);
    assert_eq!(
        s.client.try_refund_expired(&id),
        Err(Ok(Error::DeadlineNotReached))
    );
}

#[test]
fn refund_without_deadline_errors() {
    let s = setup();
    let id = s
        .client
        .create_listing(&s.seller, &s.token_id, &100, &0, &meta(&s.env));
    s.client.order(&id, &s.buyer);
    assert_eq!(s.client.try_refund_expired(&id), Err(Ok(Error::NoDeadline)));
}

#[test]
fn refund_requires_ordered() {
    let s = setup();
    let id = s
        .client
        .create_listing(&s.seller, &s.token_id, &100, &0, &meta(&s.env));
    assert_eq!(s.client.try_refund_expired(&id), Err(Ok(Error::NoBuyer)));
}

#[test]
fn get_listing_not_found_errors() {
    let s = setup();
    assert_eq!(
        s.client.try_get_listing(&3),
        Err(Ok(Error::ListingNotFound))
    );
}

#[test]
fn listing_count_starts_at_zero() {
    let s = setup();
    assert_eq!(s.client.listing_count(), 0);
}

#[test]
fn list_listings_paginates() {
    let s = setup();
    for _ in 0..4 {
        s.client
            .create_listing(&s.seller, &s.token_id, &100, &0, &meta(&s.env));
    }
    let page = s.client.list_listings(&0, &2);
    assert_eq!(page.len(), 2);
    assert_eq!(page.get(1).unwrap().id, 1);
    let page2 = s.client.list_listings(&2, &10);
    assert_eq!(page2.len(), 2);
}

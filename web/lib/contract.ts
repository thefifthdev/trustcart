'use client';

import { Client, networks, type Listing } from '@trustcart/marketplace-client';
import { RPC_URL } from './config';
import { signTransaction } from './wallet';

const base = {
  ...networks.testnet,
  rpcUrl: RPC_URL,
  allowHttp: RPC_URL.startsWith('http://'),
};

export function readClient(): Client {
  return new Client(base);
}

export function writeClient(publicKey: string): Client {
  return new Client({ ...base, publicKey, signTransaction });
}

// ---- reads --------------------------------------------------------------

export async function listListings(): Promise<Listing[]> {
  const tx = await readClient().list_listings({ start: 0n, limit: 100 });
  return tx.result;
}

export async function getListing(id: bigint): Promise<Listing> {
  const tx = await readClient().get_listing({ listing_id: id });
  return unwrap(tx.result);
}

// ---- writes -------------------------------------------------------------

export interface CreateListingArgs {
  seller: string;
  token: string;
  price: bigint;
  deadline: bigint;
  metadata: string;
}

export async function createListing(args: CreateListingArgs): Promise<bigint> {
  const tx = await writeClient(args.seller).create_listing(args);
  const sent = await tx.signAndSend();
  return unwrap(sent.result);
}

export async function orderListing(address: string, listingId: bigint): Promise<void> {
  const tx = await writeClient(address).order({ listing_id: listingId, buyer: address });
  unwrap((await tx.signAndSend()).result);
}

export async function deliverListing(address: string, listingId: bigint): Promise<void> {
  const tx = await writeClient(address).deliver({ listing_id: listingId });
  unwrap((await tx.signAndSend()).result);
}

export async function confirmListing(address: string, listingId: bigint): Promise<void> {
  const tx = await writeClient(address).confirm({ listing_id: listingId });
  unwrap((await tx.signAndSend()).result);
}

export async function cancelListing(address: string, listingId: bigint): Promise<void> {
  const tx = await writeClient(address).cancel_listing({ listing_id: listingId });
  unwrap((await tx.signAndSend()).result);
}

export async function refundListing(address: string, listingId: bigint): Promise<void> {
  const tx = await writeClient(address).refund_expired({ listing_id: listingId });
  unwrap((await tx.signAndSend()).result);
}

function unwrap<T>(result: T | { unwrap: () => T }): T {
  if (result && typeof result === 'object' && 'unwrap' in result) {
    return (result as { unwrap: () => T }).unwrap();
  }
  return result as T;
}

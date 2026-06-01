import { Buffer } from 'buffer';
import { Address } from '@stellar/stellar-sdk';
import {
  AssembledTransaction,
  Client as ContractClient,
  ClientOptions as ContractClientOptions,
  MethodOptions,
  Result,
  Spec as ContractSpec,
} from '@stellar/stellar-sdk/contract';
import type {
  u32,
  i32,
  u64,
  i64,
  u128,
  i128,
  u256,
  i256,
  Option,
  Timepoint,
  Duration,
} from '@stellar/stellar-sdk/contract';
export * from '@stellar/stellar-sdk';
export * as contract from '@stellar/stellar-sdk/contract';
export * as rpc from '@stellar/stellar-sdk/rpc';

if (typeof window !== 'undefined') {
  //@ts-ignore Buffer exists
  window.Buffer = window.Buffer || Buffer;
}

export const networks = {
  testnet: {
    networkPassphrase: 'Test SDF Network ; September 2015',
    contractId: 'CDRJORPUFXD54OEE4ZIMYN7WPXZCRVYPO7F5UCRT4SNSKMT5PPIBGK36',
  },
} as const;

/**
 * Errors returned by the TrustCart marketplace escrow contract.
 */
export const Errors = {
  /**
   * Contract has already been initialized.
   */
  1: { message: 'AlreadyInitialized' },
  /**
   * No listing exists for the supplied id.
   */
  2: { message: 'ListingNotFound' },
  /**
   * The caller is not allowed to perform this action.
   */
  3: { message: 'Unauthorized' },
  /**
   * The listing is not in a state that allows this transition.
   */
  4: { message: 'InvalidStatus' },
  /**
   * The price must be strictly greater than zero.
   */
  5: { message: 'InvalidPrice' },
  /**
   * The fee in basis points exceeds the allowed maximum.
   */
  6: { message: 'InvalidFee' },
  /**
   * The supplied deadline is in the past.
   */
  7: { message: 'InvalidDeadline' },
  /**
   * The metadata pointer exceeds the maximum allowed length.
   */
  8: { message: 'MetadataTooLong' },
  /**
   * The listing has no buyer for this operation.
   */
  9: { message: 'NoBuyer' },
  /**
   * The order deadline has not yet passed, so it cannot be refunded.
   */
  10: { message: 'DeadlineNotReached' },
  /**
   * The listing has no deadline, so an order can never expire.
   */
  11: { message: 'NoDeadline' },
};

/**
 * Protocol configuration, set once at construction.
 */
export interface Config {
  /**
   * Protocol fee in basis points (100 = 1%).
   */
  fee_bps: u32;
  /**
   * Account that receives protocol fees.
   */
  fee_collector: string;
}

/**
 * Storage keys.
 */
export type DataKey =
  | { tag: 'Config'; values: void }
  | { tag: 'ListingCount'; values: void }
  | { tag: 'Listing'; values: readonly [u64] };

/**
 * A single marketplace listing and its escrow state.
 */
export interface Listing {
  buyer: Option<string>;
  created_at: u64;
  /**
   * Unix-seconds deadline for delivery after an order; `0` = none.
   */
  deadline: u64;
  id: u64;
  /**
   * Off-chain pointer to the item description (URL/hash).
   */
  metadata: string;
  /**
   * Price in the token's smallest unit.
   */
  price: i128;
  seller: string;
  status: ListingStatus;
  /**
   * SEP-41 token the price is denominated in.
   */
  token: string;
}

/**
 * Lifecycle state of a marketplace listing/order.
 *
 * ```text
 * Listed ──order──> Ordered ──deliver──> Delivered ──confirm──> Completed
 * │                 │                                  (price → seller − fee)
 * │ cancel_listing  │ refund_expired (past deadline)
 * ▼                 ▼
 * Cancelled         Cancelled (price → buyer)
 * ```
 */
export type ListingStatus =
  | { tag: 'Listed'; values: void }
  | { tag: 'Ordered'; values: void }
  | { tag: 'Delivered'; values: void }
  | { tag: 'Completed'; values: void }
  | { tag: 'Cancelled'; values: void };

export interface Client {
  /**
   * Construct and simulate a order transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Order a listed item, locking the price in escrow. Requires buyer auth.
   */
  order: (
    { listing_id, buyer }: { listing_id: u64; buyer: string },
    options?: MethodOptions,
  ) => Promise<AssembledTransaction<Result<void>>>;

  /**
   * Construct and simulate a confirm transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Confirm receipt, releasing escrow to the seller minus the protocol fee.
   * Requires the buyer's authorization.
   */
  confirm: (
    { listing_id }: { listing_id: u64 },
    options?: MethodOptions,
  ) => Promise<AssembledTransaction<Result<void>>>;

  /**
   * Construct and simulate a deliver transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Mark an order as delivered. Requires the seller's authorization.
   */
  deliver: (
    { listing_id }: { listing_id: u64 },
    options?: MethodOptions,
  ) => Promise<AssembledTransaction<Result<void>>>;

  /**
   * Construct and simulate a get_config transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_config: (options?: MethodOptions) => Promise<AssembledTransaction<Result<Config>>>;

  /**
   * Construct and simulate a get_listing transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_listing: (
    { listing_id }: { listing_id: u64 },
    options?: MethodOptions,
  ) => Promise<AssembledTransaction<Result<Listing>>>;

  /**
   * Construct and simulate a listing_count transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  listing_count: (options?: MethodOptions) => Promise<AssembledTransaction<u64>>;

  /**
   * Construct and simulate a list_listings transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  list_listings: (
    { start, limit }: { start: u64; limit: u32 },
    options?: MethodOptions,
  ) => Promise<AssembledTransaction<Array<Listing>>>;

  /**
   * Construct and simulate a cancel_listing transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Cancel a listing that has not been ordered. Requires the seller's auth.
   */
  cancel_listing: (
    { listing_id }: { listing_id: u64 },
    options?: MethodOptions,
  ) => Promise<AssembledTransaction<Result<void>>>;

  /**
   * Construct and simulate a create_listing transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * List an item for sale. No escrow is locked until a buyer orders.
   */
  create_listing: (
    {
      seller,
      token,
      price,
      deadline,
      metadata,
    }: { seller: string; token: string; price: i128; deadline: u64; metadata: string },
    options?: MethodOptions,
  ) => Promise<AssembledTransaction<Result<u64>>>;

  /**
   * Construct and simulate a refund_expired transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Refund the buyer of an undelivered order whose deadline has passed.
   * Requires the buyer's authorization.
   */
  refund_expired: (
    { listing_id }: { listing_id: u64 },
    options?: MethodOptions,
  ) => Promise<AssembledTransaction<Result<void>>>;
}
export class Client extends ContractClient {
  static async deploy<T = Client>(
    /** Constructor/Initialization Args for the contract's `__constructor` method */
    { fee_collector, fee_bps }: { fee_collector: string; fee_bps: u32 },
    /** Options for initializing a Client as well as for calling a method, with extras specific to deploying. */
    options: MethodOptions &
      Omit<ContractClientOptions, 'contractId'> & {
        /** The hash of the Wasm blob, which must already be installed on-chain. */
        wasmHash: Buffer | string;
        /** Salt used to generate the contract's ID. Passed through to {@link Operation.createCustomContract}. Default: random. */
        salt?: Buffer | Uint8Array;
        /** The format used to decode `wasmHash`, if it's provided as a string. */
        format?: 'hex' | 'base64';
      },
  ): Promise<AssembledTransaction<T>> {
    return ContractClient.deploy({ fee_collector, fee_bps }, options);
  }
  constructor(public readonly options: ContractClientOptions) {
    super(
      new ContractSpec([
        'AAAAAAAAAEZPcmRlciBhIGxpc3RlZCBpdGVtLCBsb2NraW5nIHRoZSBwcmljZSBpbiBlc2Nyb3cuIFJlcXVpcmVzIGJ1eWVyIGF1dGguAAAAAAAFb3JkZXIAAAAAAAACAAAAAAAAAApsaXN0aW5nX2lkAAAAAAAGAAAAAAAAAAVidXllcgAAAAAAABMAAAABAAAD6QAAA+0AAAAAAAAAAw==',
        'AAAAAAAAAGtDb25maXJtIHJlY2VpcHQsIHJlbGVhc2luZyBlc2Nyb3cgdG8gdGhlIHNlbGxlciBtaW51cyB0aGUgcHJvdG9jb2wgZmVlLgpSZXF1aXJlcyB0aGUgYnV5ZXIncyBhdXRob3JpemF0aW9uLgAAAAAHY29uZmlybQAAAAABAAAAAAAAAApsaXN0aW5nX2lkAAAAAAAGAAAAAQAAA+kAAAPtAAAAAAAAAAM=',
        'AAAAAAAAAEBNYXJrIGFuIG9yZGVyIGFzIGRlbGl2ZXJlZC4gUmVxdWlyZXMgdGhlIHNlbGxlcidzIGF1dGhvcml6YXRpb24uAAAAB2RlbGl2ZXIAAAAAAQAAAAAAAAAKbGlzdGluZ19pZAAAAAAABgAAAAEAAAPpAAAD7QAAAAAAAAAD',
        'AAAAAAAAAAAAAAAKZ2V0X2NvbmZpZwAAAAAAAAAAAAEAAAPpAAAH0AAAAAZDb25maWcAAAAAAAM=',
        'AAAAAAAAAAAAAAALZ2V0X2xpc3RpbmcAAAAAAQAAAAAAAAAKbGlzdGluZ19pZAAAAAAABgAAAAEAAAPpAAAH0AAAAAdMaXN0aW5nAAAAAAM=',
        'AAAAAAAAAAAAAAANbGlzdGluZ19jb3VudAAAAAAAAAAAAAABAAAABg==',
        'AAAAAAAAAAAAAAANbGlzdF9saXN0aW5ncwAAAAAAAAIAAAAAAAAABXN0YXJ0AAAAAAAABgAAAAAAAAAFbGltaXQAAAAAAAAEAAAAAQAAA+oAAAfQAAAAB0xpc3RpbmcA',
        'AAAAAAAAAH1Jbml0aWFsaXplIHRoZSBtYXJrZXRwbGFjZSB3aXRoIHRoZSBwcm90b2NvbCBmZWUgY29sbGVjdG9yIGFuZCByYXRlLgpDYWxsZWQgb25jZSwgYXQgZGVwbG95IHRpbWUsIHdpdGggY29uc3RydWN0b3IgYXJndW1lbnRzLgAAAAAAAA1fX2NvbnN0cnVjdG9yAAAAAAAAAgAAAAAAAAANZmVlX2NvbGxlY3RvcgAAAAAAABMAAAAAAAAAB2ZlZV9icHMAAAAABAAAAAA=',
        'AAAAAAAAAEdDYW5jZWwgYSBsaXN0aW5nIHRoYXQgaGFzIG5vdCBiZWVuIG9yZGVyZWQuIFJlcXVpcmVzIHRoZSBzZWxsZXIncyBhdXRoLgAAAAAOY2FuY2VsX2xpc3RpbmcAAAAAAAEAAAAAAAAACmxpc3RpbmdfaWQAAAAAAAYAAAABAAAD6QAAA+0AAAAAAAAAAw==',
        'AAAAAAAAAEBMaXN0IGFuIGl0ZW0gZm9yIHNhbGUuIE5vIGVzY3JvdyBpcyBsb2NrZWQgdW50aWwgYSBidXllciBvcmRlcnMuAAAADmNyZWF0ZV9saXN0aW5nAAAAAAAFAAAAAAAAAAZzZWxsZXIAAAAAABMAAAAAAAAABXRva2VuAAAAAAAAEwAAAAAAAAAFcHJpY2UAAAAAAAALAAAAAAAAAAhkZWFkbGluZQAAAAYAAAAAAAAACG1ldGFkYXRhAAAAEAAAAAEAAAPpAAAABgAAAAM=',
        'AAAAAAAAAGdSZWZ1bmQgdGhlIGJ1eWVyIG9mIGFuIHVuZGVsaXZlcmVkIG9yZGVyIHdob3NlIGRlYWRsaW5lIGhhcyBwYXNzZWQuClJlcXVpcmVzIHRoZSBidXllcidzIGF1dGhvcml6YXRpb24uAAAAAA5yZWZ1bmRfZXhwaXJlZAAAAAAAAQAAAAAAAAAKbGlzdGluZ19pZAAAAAAABgAAAAEAAAPpAAAD7QAAAAAAAAAD',
        'AAAABAAAAD1FcnJvcnMgcmV0dXJuZWQgYnkgdGhlIFRydXN0Q2FydCBtYXJrZXRwbGFjZSBlc2Nyb3cgY29udHJhY3QuAAAAAAAAAAAAAAVFcnJvcgAAAAAAAAsAAAAmQ29udHJhY3QgaGFzIGFscmVhZHkgYmVlbiBpbml0aWFsaXplZC4AAAAAABJBbHJlYWR5SW5pdGlhbGl6ZWQAAAAAAAEAAAAmTm8gbGlzdGluZyBleGlzdHMgZm9yIHRoZSBzdXBwbGllZCBpZC4AAAAAAA9MaXN0aW5nTm90Rm91bmQAAAAAAgAAADFUaGUgY2FsbGVyIGlzIG5vdCBhbGxvd2VkIHRvIHBlcmZvcm0gdGhpcyBhY3Rpb24uAAAAAAAADFVuYXV0aG9yaXplZAAAAAMAAAA6VGhlIGxpc3RpbmcgaXMgbm90IGluIGEgc3RhdGUgdGhhdCBhbGxvd3MgdGhpcyB0cmFuc2l0aW9uLgAAAAAADUludmFsaWRTdGF0dXMAAAAAAAAEAAAALVRoZSBwcmljZSBtdXN0IGJlIHN0cmljdGx5IGdyZWF0ZXIgdGhhbiB6ZXJvLgAAAAAAAAxJbnZhbGlkUHJpY2UAAAAFAAAANFRoZSBmZWUgaW4gYmFzaXMgcG9pbnRzIGV4Y2VlZHMgdGhlIGFsbG93ZWQgbWF4aW11bS4AAAAKSW52YWxpZEZlZQAAAAAABgAAACVUaGUgc3VwcGxpZWQgZGVhZGxpbmUgaXMgaW4gdGhlIHBhc3QuAAAAAAAAD0ludmFsaWREZWFkbGluZQAAAAAHAAAAOFRoZSBtZXRhZGF0YSBwb2ludGVyIGV4Y2VlZHMgdGhlIG1heGltdW0gYWxsb3dlZCBsZW5ndGguAAAAD01ldGFkYXRhVG9vTG9uZwAAAAAIAAAALFRoZSBsaXN0aW5nIGhhcyBubyBidXllciBmb3IgdGhpcyBvcGVyYXRpb24uAAAAB05vQnV5ZXIAAAAACQAAAEBUaGUgb3JkZXIgZGVhZGxpbmUgaGFzIG5vdCB5ZXQgcGFzc2VkLCBzbyBpdCBjYW5ub3QgYmUgcmVmdW5kZWQuAAAAEkRlYWRsaW5lTm90UmVhY2hlZAAAAAAACgAAADpUaGUgbGlzdGluZyBoYXMgbm8gZGVhZGxpbmUsIHNvIGFuIG9yZGVyIGNhbiBuZXZlciBleHBpcmUuAAAAAAAKTm9EZWFkbGluZQAAAAAACw==',
        'AAAAAQAAADFQcm90b2NvbCBjb25maWd1cmF0aW9uLCBzZXQgb25jZSBhdCBjb25zdHJ1Y3Rpb24uAAAAAAAAAAAAAAZDb25maWcAAAAAAAIAAAAoUHJvdG9jb2wgZmVlIGluIGJhc2lzIHBvaW50cyAoMTAwID0gMSUpLgAAAAdmZWVfYnBzAAAAAAQAAAAkQWNjb3VudCB0aGF0IHJlY2VpdmVzIHByb3RvY29sIGZlZXMuAAAADWZlZV9jb2xsZWN0b3IAAAAAAAAT',
        'AAAAAgAAAA1TdG9yYWdlIGtleXMuAAAAAAAAAAAAAAdEYXRhS2V5AAAAAAMAAAAAAAAAI1Byb3RvY29sIGNvbmZpZyAoaW5zdGFuY2Ugc3RvcmFnZSkuAAAAAAZDb25maWcAAAAAAAAAAAA9TW9ub3RvbmljIGNvdW50ZXIgZm9yIHRoZSBuZXh0IGxpc3RpbmcgaWQgKGluc3RhbmNlIHN0b3JhZ2UpLgAAAAAAAAxMaXN0aW5nQ291bnQAAAABAAAAK0EgbGlzdGluZyBrZXllZCBieSBpZCAocGVyc2lzdGVudCBzdG9yYWdlKS4AAAAAB0xpc3RpbmcAAAAAAQAAAAY=',
        'AAAAAQAAADJBIHNpbmdsZSBtYXJrZXRwbGFjZSBsaXN0aW5nIGFuZCBpdHMgZXNjcm93IHN0YXRlLgAAAAAAAAAAAAdMaXN0aW5nAAAAAAkAAAAAAAAABWJ1eWVyAAAAAAAD6AAAABMAAAAAAAAACmNyZWF0ZWRfYXQAAAAAAAYAAAA+VW5peC1zZWNvbmRzIGRlYWRsaW5lIGZvciBkZWxpdmVyeSBhZnRlciBhbiBvcmRlcjsgYDBgID0gbm9uZS4AAAAAAAhkZWFkbGluZQAAAAYAAAAAAAAAAmlkAAAAAAAGAAAANU9mZi1jaGFpbiBwb2ludGVyIHRvIHRoZSBpdGVtIGRlc2NyaXB0aW9uIChVUkwvaGFzaCkuAAAAAAAACG1ldGFkYXRhAAAAEAAAACNQcmljZSBpbiB0aGUgdG9rZW4ncyBzbWFsbGVzdCB1bml0LgAAAAAFcHJpY2UAAAAAAAALAAAAAAAAAAZzZWxsZXIAAAAAABMAAAAAAAAABnN0YXR1cwAAAAAH0AAAAA1MaXN0aW5nU3RhdHVzAAAAAAAAKVNFUC00MSB0b2tlbiB0aGUgcHJpY2UgaXMgZGVub21pbmF0ZWQgaW4uAAAAAAAABXRva2VuAAAAAAAAEw==',
        'AAAAAgAAAW1MaWZlY3ljbGUgc3RhdGUgb2YgYSBtYXJrZXRwbGFjZSBsaXN0aW5nL29yZGVyLgoKYGBgdGV4dApMaXN0ZWQg4pSA4pSAb3JkZXLilIDilIA+IE9yZGVyZWQg4pSA4pSAZGVsaXZlcuKUgOKUgD4gRGVsaXZlcmVkIOKUgOKUgGNvbmZpcm3ilIDilIA+IENvbXBsZXRlZArilIIgICAgICAgICAgICAgICAgIOKUgiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAocHJpY2Ug4oaSIHNlbGxlciDiiJIgZmVlKQrilIIgY2FuY2VsX2xpc3RpbmcgIOKUgiByZWZ1bmRfZXhwaXJlZCAocGFzdCBkZWFkbGluZSkK4pa8ICAgICAgICAgICAgICAgICDilrwKQ2FuY2VsbGVkICAgICAgICAgQ2FuY2VsbGVkIChwcmljZSDihpIgYnV5ZXIpCmBgYAAAAAAAAAAAAAANTGlzdGluZ1N0YXR1cwAAAAAAAAUAAAAAAAAALFBvc3RlZCBieSB0aGUgc2VsbGVyIGFuZCBhdmFpbGFibGUgdG8gb3JkZXIuAAAABkxpc3RlZAAAAAAAAAAAADNBIGJ1eWVyIGhhcyBvcmRlcmVkIGFuZCBsb2NrZWQgdGhlIHByaWNlIGluIGVzY3Jvdy4AAAAAB09yZGVyZWQAAAAAAAAAADRUaGUgc2VsbGVyIGhhcyBtYXJrZWQgdGhlIGl0ZW0vc2VydmljZSBhcyBkZWxpdmVyZWQuAAAACURlbGl2ZXJlZAAAAAAAAAAAAABEVGhlIGJ1eWVyIGNvbmZpcm1lZCByZWNlaXB0OyBmdW5kcyByZWxlYXNlZCAoc2VsbGVyICsgcHJvdG9jb2wgZmVlKS4AAAAJQ29tcGxldGVkAAAAAAAAAAAAAD5DYW5jZWxsZWQgYmVmb3JlIG9yZGVyLCBvciByZWZ1bmRlZCB0byB0aGUgYnV5ZXIgYWZ0ZXIgZXhwaXJ5LgAAAAAACUNhbmNlbGxlZAAAAA==',
      ]),
      options,
    );
  }
  public readonly fromJSON = {
    order: this.txFromJSON<Result<void>>,
    confirm: this.txFromJSON<Result<void>>,
    deliver: this.txFromJSON<Result<void>>,
    get_config: this.txFromJSON<Result<Config>>,
    get_listing: this.txFromJSON<Result<Listing>>,
    listing_count: this.txFromJSON<u64>,
    list_listings: this.txFromJSON<Array<Listing>>,
    cancel_listing: this.txFromJSON<Result<void>>,
    create_listing: this.txFromJSON<Result<u64>>,
    refund_expired: this.txFromJSON<Result<void>>,
  };
}

'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { listListings } from '@/lib/contract';
import { listMeta } from '@/lib/api';
import { ListingCard } from '@/components/ListingCard';

export default function Home() {
  const listings = useQuery({ queryKey: ['listings'], queryFn: listListings });
  const metas = useQuery({ queryKey: ['metas'], queryFn: listMeta });

  const metaById = new Map(
    (metas.data ?? []).filter((m) => m.listingId !== null).map((m) => [m.listingId as number, m]),
  );

  const list = [...(listings.data ?? [])].reverse();

  return (
    <div className="space-y-10">
      <section className="rounded-2xl border border-white/10 bg-panel/60 p-8">
        <h1 className="text-3xl font-bold tracking-tight">
          The trustless marketplace for digital goods
        </h1>
        <p className="mt-3 max-w-2xl text-white/60">
          Buyers pay into Soroban escrow. Sellers deliver. Funds release on confirmation — no
          platform holding your money, no chargebacks. Just a 1% flat protocol fee.
        </p>
        <Link
          href="/sell"
          className="mt-6 inline-block rounded-lg bg-accent px-5 py-2.5 font-semibold text-white hover:opacity-90"
        >
          List an item →
        </Link>
      </section>

      <section>
        <h2 className="mb-4 text-lg font-semibold text-white/80">Open listings</h2>

        {listings.isLoading && <p className="text-white/50">Loading listings from testnet…</p>}
        {listings.isError && (
          <p className="text-rose-300">Could not reach the contract. Is the RPC up?</p>
        )}
        {listings.data && list.length === 0 && (
          <p className="text-white/50">No listings yet. Be the first to sell.</p>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((l) => (
            <ListingCard key={l.id.toString()} listing={l} meta={metaById.get(Number(l.id))} />
          ))}
        </div>
      </section>
    </div>
  );
}

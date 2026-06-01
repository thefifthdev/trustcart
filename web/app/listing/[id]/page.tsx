'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useWallet } from '@/components/providers';
import {
  getListing,
  orderListing,
  deliverListing,
  confirmListing,
  cancelListing,
  refundListing,
} from '@/lib/contract';
import { getMetaByPointer } from '@/lib/api';
import { formatAmount, formatDeadline, shortAddr, statusColor, statusLabel } from '@/lib/format';

export default function ListingDetail() {
  const params = useParams<{ id: string }>();
  const id = BigInt(params.id);
  const { address, connect } = useWallet();
  const qc = useQueryClient();

  const listing = useQuery({ queryKey: ['listing', params.id], queryFn: () => getListing(id) });
  const meta = useQuery({
    queryKey: ['listing-meta', params.id, listing.data?.metadata],
    queryFn: () => getMetaByPointer(listing.data!.metadata),
    enabled: !!listing.data,
  });

  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (listing.isLoading) return <p className="text-white/50">Loading listing…</p>;
  if (listing.isError || !listing.data)
    return <p className="text-rose-300">Listing not found on-chain.</p>;

  const l = listing.data;
  const status = l.status.tag;
  const isSeller = address === l.seller;
  const isBuyer = address === (l.buyer ?? undefined);
  const pastDeadline = l.deadline !== 0n && BigInt(Math.floor(Date.now() / 1000)) > l.deadline;

  async function run(action: string, fn: () => Promise<void>) {
    setError(null);
    if (!address) {
      await connect().catch(() => {});
      return;
    }
    setBusy(action);
    try {
      await fn();
      await qc.invalidateQueries({ queryKey: ['listing', params.id] });
      await qc.invalidateQueries({ queryKey: ['listings'] });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{meta.data?.title ?? `Listing #${params.id}`}</h1>
          <p className="mt-1 text-sm text-white/40">Listing #{params.id}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-medium ${statusColor(l.status)}`}>
          {statusLabel(l.status)}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-4 rounded-xl border border-white/10 bg-panel p-5 text-sm">
        <Info label="Price" value={`${formatAmount(l.price)} XLM`} />
        <Info label="Deadline" value={formatDeadline(l.deadline)} />
        <Info label="Seller" value={shortAddr(l.seller)} />
        <Info label="Buyer" value={shortAddr(l.buyer ?? undefined)} />
      </div>

      {meta.data?.description && <Section title="Description">{meta.data.description}</Section>}

      {error && <p className="text-sm text-rose-300">{error}</p>}

      <div className="space-y-3">
        {status === 'Listed' && !isSeller && (
          <ActionButton
            label={`Order — lock ${formatAmount(l.price)} XLM`}
            busy={busy === 'order'}
            onClick={() => run('order', () => orderListing(address!, id))}
          />
        )}
        {status === 'Listed' && isSeller && (
          <ActionButton
            label="Cancel listing"
            variant="danger"
            busy={busy === 'cancel'}
            onClick={() => run('cancel', () => cancelListing(address!, id))}
          />
        )}
        {status === 'Ordered' && isSeller && (
          <ActionButton
            label="Mark delivered"
            busy={busy === 'deliver'}
            onClick={() => run('deliver', () => deliverListing(address!, id))}
          />
        )}
        {status === 'Ordered' && isBuyer && pastDeadline && (
          <ActionButton
            label="Refund (deadline passed)"
            variant="danger"
            busy={busy === 'refund'}
            onClick={() => run('refund', () => refundListing(address!, id))}
          />
        )}
        {status === 'Delivered' && isBuyer && (
          <ActionButton
            label="Confirm receipt & release payment"
            busy={busy === 'confirm'}
            onClick={() => run('confirm', () => confirmListing(address!, id))}
          />
        )}
        {(status === 'Completed' || status === 'Cancelled') && (
          <p className="rounded-lg border border-white/10 bg-panel p-4 text-sm text-white/60">
            This order is closed ({status.toLowerCase()}).
          </p>
        )}
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-white/40">{label}</div>
      <div className="mt-0.5 font-medium text-white/90">{value}</div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-white/10 bg-panel p-5">
      <h2 className="mb-2 text-sm font-semibold text-white/70">{title}</h2>
      <div className="whitespace-pre-wrap text-sm text-white/80">{children}</div>
    </div>
  );
}

function ActionButton({
  label,
  onClick,
  busy,
  variant = 'primary',
}: {
  label: string;
  onClick: () => void;
  busy?: boolean;
  variant?: 'primary' | 'danger';
}) {
  const base =
    variant === 'danger'
      ? 'border border-rose-500/40 text-rose-200 hover:bg-rose-500/10'
      : 'bg-accent text-white hover:opacity-90';
  return (
    <button
      onClick={onClick}
      disabled={busy}
      className={`w-full rounded-lg px-5 py-2.5 font-semibold disabled:opacity-50 ${base}`}
    >
      {busy ? 'Confirming in wallet…' : label}
    </button>
  );
}

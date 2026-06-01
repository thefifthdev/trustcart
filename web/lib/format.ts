import type { Listing, ListingStatus } from '@trustcart/marketplace-client';

const STROOPS = 10_000_000n;

export function formatAmount(stroops: bigint): string {
  const whole = stroops / STROOPS;
  const frac = stroops % STROOPS;
  if (frac === 0n) return whole.toString();
  return `${whole}.${frac.toString().padStart(7, '0').replace(/0+$/, '')}`;
}

export function toStroops(amount: string): bigint {
  const [whole, frac = ''] = amount.trim().split('.');
  const fracPadded = (frac + '0000000').slice(0, 7);
  return BigInt(whole || '0') * STROOPS + BigInt(fracPadded || '0');
}

export function statusLabel(status: ListingStatus): string {
  return status.tag;
}

export function statusColor(status: ListingStatus): string {
  switch (status.tag) {
    case 'Listed':
      return 'bg-emerald-500/15 text-emerald-300';
    case 'Ordered':
      return 'bg-amber-500/15 text-amber-300';
    case 'Delivered':
      return 'bg-sky-500/15 text-sky-300';
    case 'Completed':
      return 'bg-accent/20 text-accent';
    case 'Cancelled':
      return 'bg-rose-500/15 text-rose-300';
    default:
      return 'bg-white/10 text-white/70';
  }
}

export function shortAddr(addr: string | null | undefined): string {
  if (!addr) return '—';
  return `${addr.slice(0, 4)}…${addr.slice(-4)}`;
}

export function formatDeadline(deadline: bigint): string {
  if (deadline === 0n) return 'No deadline';
  return new Date(Number(deadline) * 1000).toLocaleString();
}

export type { Listing };

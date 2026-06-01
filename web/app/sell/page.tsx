'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useWallet } from '@/components/providers';
import { createListing } from '@/lib/contract';
import { createMeta, linkMeta } from '@/lib/api';
import { DEFAULT_TOKEN } from '@/lib/config';
import { toStroops } from '@/lib/format';

export default function SellPage() {
  const router = useRouter();
  const { address, connect } = useWallet();
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: '',
    tags: '',
    price: '',
    deadline: '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set =
    (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm({ ...form, [k]: e.target.value });

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!address) {
      await connect().catch(() => {});
      return;
    }
    setBusy(true);
    try {
      const seller = address;
      const meta = await createMeta({
        title: form.title,
        description: form.description,
        category: form.category,
        tags: form.tags,
        price: toStroops(form.price).toString(),
        tokenSymbol: 'XLM',
        deadline: form.deadline ? Math.floor(new Date(form.deadline).getTime() / 1000) : 0,
      });

      const listingId = await createListing({
        seller,
        token: DEFAULT_TOKEN,
        price: toStroops(form.price),
        deadline: form.deadline ? BigInt(Math.floor(new Date(form.deadline).getTime() / 1000)) : 0n,
        metadata: meta.id,
      });

      await linkMeta(meta.id, Number(listingId));
      router.push(`/listing/${listingId.toString()}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="text-2xl font-bold">List an item</h1>
      <p className="mt-2 text-sm text-white/50">
        Buyers lock the price in Soroban escrow when they order. You receive it (minus the 1% fee)
        once the buyer confirms delivery.
      </p>

      <form onSubmit={onSubmit} className="mt-8 space-y-5">
        <Field label="Title">
          <input
            className={inputCls}
            value={form.title}
            onChange={set('title')}
            required
            maxLength={200}
          />
        </Field>
        <Field label="Description">
          <textarea
            className={inputCls}
            rows={4}
            value={form.description}
            onChange={set('description')}
            required
          />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Price (XLM)">
            <input
              className={inputCls}
              value={form.price}
              onChange={set('price')}
              required
              inputMode="decimal"
              placeholder="25"
            />
          </Field>
          <Field label="Delivery deadline (optional)">
            <input
              className={inputCls}
              type="datetime-local"
              value={form.deadline}
              onChange={set('deadline')}
            />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Category">
            <input
              className={inputCls}
              value={form.category}
              onChange={set('category')}
              placeholder="design"
            />
          </Field>
          <Field label="Tags (comma-separated)">
            <input
              className={inputCls}
              value={form.tags}
              onChange={set('tags')}
              placeholder="svg, logo"
            />
          </Field>
        </div>

        {error && <p className="text-sm text-rose-300">{error}</p>}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-lg bg-accent px-5 py-2.5 font-semibold text-white hover:opacity-90 disabled:opacity-50"
        >
          {busy ? 'Listing on-chain…' : address ? 'Create listing' : 'Connect wallet & list'}
        </button>
      </form>
    </div>
  );
}

const inputCls =
  'w-full rounded-lg border border-white/15 bg-ink px-3 py-2 text-sm text-white/90 outline-none focus:border-accent';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-white/70">{label}</span>
      {children}
    </label>
  );
}

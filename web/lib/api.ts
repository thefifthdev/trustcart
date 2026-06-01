import { API_URL } from './config';

export interface ListingMeta {
  id: string;
  listingId: number | null;
  title: string;
  description: string;
  category: string;
  tags: string;
  price: string;
  tokenSymbol: string;
  deadline: number;
  imageUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateListingMeta {
  title: string;
  description: string;
  category?: string;
  tags?: string;
  price: string;
  tokenSymbol?: string;
  deadline?: number;
  imageUrl?: string;
}

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) throw new Error(`API ${res.status}: ${await res.text()}`);
  return res.json() as Promise<T>;
}

export async function createMeta(input: CreateListingMeta): Promise<ListingMeta> {
  return json(
    await fetch(`${API_URL}/api/listings`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    }),
  );
}

export async function linkMeta(id: string, listingId: number): Promise<ListingMeta> {
  return json(
    await fetch(`${API_URL}/api/listings/${id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ listingId }),
    }),
  );
}

export async function listMeta(): Promise<ListingMeta[]> {
  try {
    return await json<ListingMeta[]>(await fetch(`${API_URL}/api/listings`));
  } catch {
    return [];
  }
}

export async function getMetaByPointer(pointer: string): Promise<ListingMeta | null> {
  if (!pointer) return null;
  try {
    return await json<ListingMeta>(await fetch(`${API_URL}/api/listings/${pointer}`));
  } catch {
    return null;
  }
}

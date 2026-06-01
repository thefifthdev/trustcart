import { z } from 'zod';

/** Body for creating a listing's off-chain metadata (before the on-chain post). */
export const createListingSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().min(1).max(5000),
  category: z.string().max(60).default(''),
  tags: z.string().max(300).default(''),
  // Price in the token's smallest unit, as a string to stay i128-safe.
  price: z.string().regex(/^\d+$/, 'price must be a non-negative integer string'),
  tokenSymbol: z.string().max(12).default('XLM'),
  deadline: z.number().int().nonnegative().default(0),
  imageUrl: z.string().url().max(512).optional(),
});

/** Body for linking the on-chain listing id. */
export const linkListingSchema = z.object({
  listingId: z.number().int().nonnegative(),
});

export type CreateListingInput = z.infer<typeof createListingSchema>;
export type LinkListingInput = z.infer<typeof linkListingSchema>;

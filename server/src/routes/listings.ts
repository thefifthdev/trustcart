import { Router, type Router as RouterType } from 'express';
import { prisma } from '../db.js';
import { createListingSchema, linkListingSchema } from '../schemas.js';

export const listingsRouter: RouterType = Router();

// Create off-chain metadata for a new listing. The returned `id` is embedded in
// the contract's `metadata` pointer when the seller lists on-chain.
listingsRouter.post('/', async (req, res) => {
  const parsed = createListingSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }
  const listing = await prisma.listingMeta.create({ data: parsed.data });
  return res.status(201).json(listing);
});

listingsRouter.get('/', async (_req, res) => {
  const listings = await prisma.listingMeta.findMany({ orderBy: { createdAt: 'desc' } });
  return res.json(listings);
});

listingsRouter.get('/by-listing/:listingId', async (req, res) => {
  const listingId = Number(req.params.listingId);
  if (!Number.isInteger(listingId) || listingId < 0) {
    return res.status(400).json({ error: 'invalid listingId' });
  }
  const listing = await prisma.listingMeta.findUnique({ where: { listingId } });
  if (!listing) return res.status(404).json({ error: 'not found' });
  return res.json(listing);
});

listingsRouter.get('/:id', async (req, res) => {
  const listing = await prisma.listingMeta.findUnique({ where: { id: req.params.id } });
  if (!listing) return res.status(404).json({ error: 'not found' });
  return res.json(listing);
});

// Link the confirmed on-chain listing id.
listingsRouter.patch('/:id', async (req, res) => {
  const parsed = linkListingSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }
  try {
    const listing = await prisma.listingMeta.update({
      where: { id: req.params.id },
      data: parsed.data,
    });
    return res.json(listing);
  } catch {
    return res.status(404).json({ error: 'not found' });
  }
});

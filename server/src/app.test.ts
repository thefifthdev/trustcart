import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from './app.js';
import { prisma } from './db.js';

const app = createApp();

beforeEach(async () => {
  await prisma.listingMeta.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('health', () => {
  it('returns ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
});

describe('listing metadata API', () => {
  const valid = {
    title: 'Logo design pack',
    description: 'A set of vector logos delivered as SVG + PNG.',
    category: 'design',
    tags: 'design,svg',
    price: '50000000',
    tokenSymbol: 'XLM',
    deadline: 0,
  };

  it('creates metadata and returns an id', async () => {
    const res = await request(app).post('/api/listings').send(valid);
    expect(res.status).toBe(201);
    expect(res.body.id).toBeTruthy();
    expect(res.body.listingId).toBeNull();
    expect(res.body.title).toBe(valid.title);
  });

  it('rejects invalid bodies', async () => {
    const res = await request(app)
      .post('/api/listings')
      .send({ title: '', description: '', price: 'abc' });
    expect(res.status).toBe(400);
  });

  it('lists metadata newest first', async () => {
    await request(app)
      .post('/api/listings')
      .send({ ...valid, title: 'First' });
    await request(app)
      .post('/api/listings')
      .send({ ...valid, title: 'Second' });
    const res = await request(app).get('/api/listings');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    expect(res.body[0].title).toBe('Second');
  });

  it('links an on-chain listing id and fetches by it', async () => {
    const created = await request(app).post('/api/listings').send(valid);
    const id = created.body.id as string;

    const linked = await request(app).patch(`/api/listings/${id}`).send({ listingId: 5 });
    expect(linked.status).toBe(200);
    expect(linked.body.listingId).toBe(5);

    const byListing = await request(app).get('/api/listings/by-listing/5');
    expect(byListing.status).toBe(200);
    expect(byListing.body.id).toBe(id);
  });

  it('404s for unknown record id', async () => {
    const res = await request(app).get('/api/listings/does-not-exist');
    expect(res.status).toBe(404);
  });
});

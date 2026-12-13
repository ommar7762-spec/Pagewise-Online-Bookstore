const express = require('express');
const request = require('supertest');
const { app, resetDb, createUser, loginAs, bearer, createCatalog, closeDb } = require('./helpers');
const { createLimiter } = require('../src/middleware/rateLimit');

beforeEach(resetDb);
afterAll(closeDb);

test('health check reports the database as up', async () => {
  const res = await request(app).get('/api/health');
  expect(res.status).toBe(200);
  expect(res.body).toMatchObject({ status: 'ok', database: 'up' });
});

test('unknown routes return a JSON 404', async () => {
  const res = await request(app).get('/api/v1/does-not-exist');
  expect(res.status).toBe(404);
  expect(res.body.error.code).toBe('NOT_FOUND');
});

test('malformed JSON returns 400 instead of crashing', async () => {
  const res = await request(app).post('/api/v1/auth/login').set('Content-Type', 'application/json').send('{bad json');
  expect(res.status).toBe(400);
});

test('CORS only allows the configured frontend origin', async () => {
  const allowed = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
  expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  const blocked = await request(app).get('/api/health').set('Origin', 'https://evil.example');
  expect(blocked.headers['access-control-allow-origin']).toBeUndefined();
});

test('rate limiter answers 429 once the limit is exceeded', async () => {
  const tiny = express();
  tiny.use(createLimiter(2));
  tiny.get('/', (req, res) => res.send('ok'));
  expect((await request(tiny).get('/')).status).toBe(200);
  expect((await request(tiny).get('/')).status).toBe(200);
  expect((await request(tiny).get('/')).status).toBe(429);
});

test('a user can review a book once; a second review returns 409', async () => {
  const { bookIds } = await createCatalog({ books: 1 });
  const user = await createUser('customer');
  const token = await loginAs(user);
  const first = await request(app).post(`/api/v1/books/${bookIds[0]}/reviews`).set(bearer(token)).send({ rating: 5, comment: 'Great <script>x</script>' });
  expect(first.status).toBe(201);
  expect(first.body.comment).not.toMatch(/script/);
  const second = await request(app).post(`/api/v1/books/${bookIds[0]}/reviews`).set(bearer(token)).send({ rating: 4 });
  expect(second.status).toBe(409);
  const list = await request(app).get(`/api/v1/books/${bookIds[0]}`);
  expect(list.body.review_count).toBe(1);
  expect(list.body.avg_rating).toBe(5);
});

test('review rating must be between 1 and 5', async () => {
  const { bookIds } = await createCatalog({ books: 1 });
  const token = await loginAs(await createUser('customer'));
  const res = await request(app).post(`/api/v1/books/${bookIds[0]}/reviews`).set(bearer(token)).send({ rating: 9 });
  expect(res.status).toBe(400);
});

test('cover upload without configured cloud storage returns 503 (and requires staff)', async () => {
  const { bookIds } = await createCatalog({ books: 1 });
  const customer = await createUser('customer');
  const staff = await createUser('staff');
  const png = Buffer.from('89504e470d0a1a0a', 'hex');
  const denied = await request(app).post(`/api/v1/books/${bookIds[0]}/cover`).set(bearer(await loginAs(customer))).attach('cover', png, { filename: 'c.png', contentType: 'image/png' });
  expect(denied.status).toBe(403);
  const res = await request(app).post(`/api/v1/books/${bookIds[0]}/cover`).set(bearer(await loginAs(staff))).attach('cover', png, { filename: 'c.png', contentType: 'image/png' });
  expect(res.status).toBe(503);
});

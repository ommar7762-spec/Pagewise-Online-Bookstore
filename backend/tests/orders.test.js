const request = require('supertest');
const { app, db, resetDb, createUser, loginAs, bearer, createCatalog, closeDb } = require('./helpers');
const jobs = require('../src/services/jobs');

beforeEach(resetDb);
afterAll(closeDb);

const address = '12 Test Street, Cairo, Egypt';
const place = (token, items) => request(app).post('/api/v1/orders').set(bearer(token)).send({ items, shippingAddress: address });

test('placing an order computes the total server-side and decrements stock', async () => {
  const { bookIds } = await createCatalog({ books: 2, price: 12.5, stock: 5 });
  const customer = await createUser('customer');
  const res = await place(await loginAs(customer), [{ bookId: bookIds[0], quantity: 2 }, { bookId: bookIds[1], quantity: 1 }]);
  expect(res.status).toBe(201);
  expect(res.body.total).toBe(37.5);
  expect(res.body.status).toBe('pending');
  expect(res.body.items).toHaveLength(2);
  const stock = await db.query('SELECT stock FROM books WHERE id = $1', [bookIds[0]]);
  expect(stock.rows[0].stock).toBe(3);
});

test('an order exceeding stock is rejected with 409 and nothing changes (transaction rollback)', async () => {
  const { bookIds } = await createCatalog({ books: 2, stock: 2 });
  const customer = await createUser('customer');
  const res = await place(await loginAs(customer), [{ bookId: bookIds[0], quantity: 1 }, { bookId: bookIds[1], quantity: 3 }]);
  expect(res.status).toBe(409);
  expect(res.body.error.code).toBe('INSUFFICIENT_STOCK');
  const stock = await db.query('SELECT stock FROM books ORDER BY id');
  expect(stock.rows.map((r) => r.stock)).toEqual([2, 2]);
  expect((await db.query('SELECT COUNT(*)::int AS n FROM orders')).rows[0].n).toBe(0);
});

test('customers only see their own orders; staff see all', async () => {
  const { bookIds } = await createCatalog({ books: 1, stock: 10 });
  const a = await createUser('customer');
  const b = await createUser('customer');
  const staff = await createUser('staff');
  const tokenA = await loginAs(a);
  const tokenB = await loginAs(b);
  const orderA = await place(tokenA, [{ bookId: bookIds[0], quantity: 1 }]);
  await place(tokenB, [{ bookId: bookIds[0], quantity: 1 }]);

  const mine = await request(app).get('/api/v1/orders').set(bearer(tokenA));
  expect(mine.body.meta.total).toBe(1);
  const all = await request(app).get('/api/v1/orders').set(bearer(await loginAs(staff)));
  expect(all.body.meta.total).toBe(2);

  const foreign = await request(app).get(`/api/v1/orders/${orderA.body.id}`).set(bearer(tokenB));
  expect(foreign.status).toBe(404); // does not reveal that the order exists
});

test('staff can move an order forward, the customer gets a notification', async () => {
  const { bookIds } = await createCatalog({ books: 1, stock: 10 });
  const customer = await createUser('customer');
  const staff = await createUser('staff');
  const order = await place(await loginAs(customer), [{ bookId: bookIds[0], quantity: 1 }]);
  const res = await request(app).patch(`/api/v1/orders/${order.body.id}/status`).set(bearer(await loginAs(staff))).send({ status: 'processing' });
  expect(res.status).toBe(200);
  expect(res.body.status).toBe('processing');
  const notes = await request(app).get('/api/v1/notifications').set(bearer(await loginAs(customer)));
  expect(notes.body.unread).toBe(2); // "order received" + "now processing"
});

test('invalid status transitions return 409', async () => {
  const { bookIds } = await createCatalog({ books: 1, stock: 10 });
  const customer = await createUser('customer');
  const staff = await createUser('staff');
  const order = await place(await loginAs(customer), [{ bookId: bookIds[0], quantity: 1 }]);
  const res = await request(app).patch(`/api/v1/orders/${order.body.id}/status`).set(bearer(await loginAs(staff))).send({ status: 'delivered' });
  expect(res.status).toBe(409);
  expect(res.body.error.code).toBe('INVALID_TRANSITION');
});

test('cancelling an order restores stock', async () => {
  const { bookIds } = await createCatalog({ books: 1, stock: 10 });
  const customer = await createUser('customer');
  const staff = await createUser('staff');
  const order = await place(await loginAs(customer), [{ bookId: bookIds[0], quantity: 4 }]);
  expect((await db.query('SELECT stock FROM books')).rows[0].stock).toBe(6);
  await request(app).patch(`/api/v1/orders/${order.body.id}/status`).set(bearer(await loginAs(staff))).send({ status: 'cancelled' });
  expect((await db.query('SELECT stock FROM books')).rows[0].stock).toBe(10);
});

test('background job: order confirmation email is queued and processed by the worker', async () => {
  const { bookIds } = await createCatalog({ books: 1, stock: 10 });
  const customer = await createUser('customer');
  await place(await loginAs(customer), [{ bookId: bookIds[0], quantity: 1 }]);
  const queued = await db.query("SELECT status FROM jobs WHERE type = 'order_confirmation'");
  expect(queued.rows).toEqual([{ status: 'pending' }]);

  const processed = await jobs.runPending();
  expect(processed).toBe(1);
  const done = await db.query("SELECT status, attempts FROM jobs WHERE type = 'order_confirmation'");
  expect(done.rows[0]).toEqual({ status: 'done', attempts: 1 });
});

test('a failing job is retried and finally marked failed', async () => {
  await jobs.enqueue('unknown_job_type', {});
  await jobs.runPending(); // attempt 1 -> back to pending, scheduled in the future
  let row = (await db.query("SELECT status, attempts FROM jobs WHERE type = 'unknown_job_type'")).rows[0];
  expect(row).toEqual({ status: 'pending', attempts: 1 });
  await db.query("UPDATE jobs SET attempts = 2, run_at = now() WHERE type = 'unknown_job_type'");
  await jobs.runPending(); // attempt 3 -> failed
  row = (await db.query("SELECT status, attempts FROM jobs WHERE type = 'unknown_job_type'")).rows[0];
  expect(row).toEqual({ status: 'failed', attempts: 3 });
});

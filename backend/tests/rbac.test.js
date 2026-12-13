const request = require('supertest');
const { app, resetDb, createUser, loginAs, bearer, createCatalog, closeDb } = require('./helpers');

beforeEach(resetDb);
afterAll(closeDb);

const bookBody = (catalog) => ({
  title: 'New Book', isbn: '9781111111111', description: 'x', price: 9.5, stock: 3,
  categoryId: catalog.categoryId, authorIds: [catalog.authorId],
});

test('customer cannot create a book (403) but staff can (201)', async () => {
  const catalog = await createCatalog({ books: 0 });
  const customer = await createUser('customer');
  const staff = await createUser('staff');

  const denied = await request(app).post('/api/v1/books').set(bearer(await loginAs(customer))).send(bookBody(catalog));
  expect(denied.status).toBe(403);

  const created = await request(app).post('/api/v1/books').set(bearer(await loginAs(staff))).send(bookBody(catalog));
  expect(created.status).toBe(201);
  expect(created.body.authors).toHaveLength(1);
});

test('anonymous users cannot create books (401)', async () => {
  const catalog = await createCatalog({ books: 0 });
  const res = await request(app).post('/api/v1/books').send(bookBody(catalog));
  expect(res.status).toBe(401);
});

test('dashboard stats are limited to staff and admin', async () => {
  const customer = await createUser('customer');
  const staff = await createUser('staff');
  expect((await request(app).get('/api/v1/admin/stats').set(bearer(await loginAs(customer)))).status).toBe(403);
  const ok = await request(app).get('/api/v1/admin/stats').set(bearer(await loginAs(staff)));
  expect(ok.status).toBe(200);
  expect(ok.body.revenueByDay).toHaveLength(30);
});

test('user management is admin-only', async () => {
  const staff = await createUser('staff');
  const admin = await createUser('admin');
  expect((await request(app).get('/api/v1/users').set(bearer(await loginAs(staff)))).status).toBe(403);
  const list = await request(app).get('/api/v1/users').set(bearer(await loginAs(admin)));
  expect(list.status).toBe(200);
  expect(list.body.meta.total).toBe(2);
});

test('admin can change another user\'s role but not their own', async () => {
  const admin = await createUser('admin');
  const customer = await createUser('customer');
  const token = await loginAs(admin);

  const changed = await request(app).patch(`/api/v1/users/${customer.id}/role`).set(bearer(token)).send({ role: 'staff' });
  expect(changed.status).toBe(200);
  expect(changed.body.role).toBe('staff');

  const self = await request(app).patch(`/api/v1/users/${admin.id}/role`).set(bearer(token)).send({ role: 'customer' });
  expect(self.status).toBe(400);
});

test('customers cannot update order status', async () => {
  const customer = await createUser('customer');
  const res = await request(app).patch('/api/v1/orders/1/status').set(bearer(await loginAs(customer))).send({ status: 'shipped' });
  expect(res.status).toBe(403);
});

const request = require('supertest');
const { app, resetDb, createUser, loginAs, bearer, createCatalog, db, closeDb } = require('./helpers');

beforeEach(resetDb);
afterAll(closeDb);

test('list is paginated and returns meta', async () => {
  await createCatalog({ books: 5 });
  const res = await request(app).get('/api/v1/books?limit=2&page=2');
  expect(res.status).toBe(200);
  expect(res.body.data).toHaveLength(2);
  expect(res.body.meta).toEqual({ page: 2, limit: 2, total: 5, totalPages: 3 });
});

test('filters by category, price range and stock together', async () => {
  const { categoryId, bookIds } = await createCatalog({ books: 3, price: 10, stock: 5 });
  await db.query('UPDATE books SET price = 50 WHERE id = $1', [bookIds[0]]);
  await db.query('UPDATE books SET stock = 0 WHERE id = $1', [bookIds[1]]);
  const res = await request(app).get(`/api/v1/books?category=${categoryId}&minPrice=5&maxPrice=20&inStock=true`);
  expect(res.status).toBe(200);
  expect(res.body.data.map((b) => b.id)).toEqual([bookIds[2]]);
});

test('search matches title and author name; LIKE wildcards are escaped', async () => {
  await createCatalog({ books: 2 });
  const byTitle = await request(app).get('/api/v1/books').query({ q: 'Book 1' });
  expect(byTitle.body.meta.total).toBe(1);
  const byAuthor = await request(app).get('/api/v1/books').query({ q: 'test author' });
  expect(byAuthor.body.meta.total).toBe(2);
  const wildcard = await request(app).get('/api/v1/books').query({ q: '%' });
  expect(wildcard.body.meta.total).toBe(0);
});

test('creating a book with a negative price returns 400', async () => {
  const catalog = await createCatalog({ books: 0 });
  const staff = await createUser('staff');
  const res = await request(app).post('/api/v1/books').set(bearer(await loginAs(staff)))
    .send({ title: 'Bad', isbn: '9782222222222', price: -5, stock: 1, categoryId: catalog.categoryId, authorIds: [catalog.authorId] });
  expect(res.status).toBe(400);
  expect(res.body.error.details.some((d) => d.field === 'price')).toBe(true);
});

test('HTML/script in text fields is stripped (XSS sanitization)', async () => {
  const catalog = await createCatalog({ books: 0 });
  const staff = await createUser('staff');
  const res = await request(app).post('/api/v1/books').set(bearer(await loginAs(staff)))
    .send({
      title: 'Safe <b>Title</b>', isbn: '9783333333333', description: '<script>alert(1)</script>Nice <img src=x onerror=alert(1)>',
      price: 5, stock: 1, categoryId: catalog.categoryId, authorIds: [catalog.authorId],
    });
  expect(res.status).toBe(201);
  expect(res.body.title).toBe('Safe Title');
  expect(res.body.description).not.toMatch(/<|script|onerror/);
});

test('unknown book returns 404 and invalid id returns 400', async () => {
  expect((await request(app).get('/api/v1/books/999999')).status).toBe(404);
  expect((await request(app).get('/api/v1/books/abc')).status).toBe(400);
});

test('deleting a book that appears in an order is blocked with 409', async () => {
  const { bookIds } = await createCatalog({ books: 1 });
  const staff = await createUser('staff');
  const customer = await createUser('customer');
  await request(app).post('/api/v1/orders').set(bearer(await loginAs(customer)))
    .send({ items: [{ bookId: bookIds[0], quantity: 1 }], shippingAddress: '12 Test Street, Cairo' });
  const res = await request(app).delete(`/api/v1/books/${bookIds[0]}`).set(bearer(await loginAs(staff)));
  expect(res.status).toBe(409);
});

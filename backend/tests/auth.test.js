const request = require('supertest');
const { app, db, resetDb, createUser, loginAs, bearer, closeDb } = require('./helpers');

beforeEach(resetDb);
afterAll(closeDb);

const valid = { name: 'Jane Reader', email: 'jane@test.dev', password: 'Secret123' };

test('register creates a customer and ignores a client-supplied role', async () => {
  const res = await request(app).post('/api/v1/auth/register').send({ ...valid, role: 'admin' });
  expect(res.status).toBe(201);
  expect(res.body.user.role).toBe('customer');
  expect(res.body.accessToken).toBeTruthy();
  expect(res.body.refreshToken).toBeTruthy();
  const stored = await db.query('SELECT password_hash FROM users WHERE email = $1', [valid.email]);
  expect(stored.rows[0].password_hash).not.toContain('Secret123'); // hashed, never plain text
});

test('register rejects a duplicate email with 409', async () => {
  await request(app).post('/api/v1/auth/register').send(valid);
  const res = await request(app).post('/api/v1/auth/register').send(valid);
  expect(res.status).toBe(409);
  expect(res.body.error.code).toBe('EMAIL_TAKEN');
});

test('register rejects a weak password with 400 and field details', async () => {
  const res = await request(app).post('/api/v1/auth/register').send({ ...valid, password: 'short' });
  expect(res.status).toBe(400);
  expect(res.body.error.code).toBe('VALIDATION_ERROR');
  expect(res.body.error.details.some((d) => d.field === 'password')).toBe(true);
});

test('login succeeds with correct credentials', async () => {
  const user = await createUser('customer');
  const res = await request(app).post('/api/v1/auth/login').send({ email: user.email, password: user.password });
  expect(res.status).toBe(200);
  expect(res.body.user.email).toBe(user.email);
});

test('login fails with a wrong password (401, generic message)', async () => {
  const user = await createUser('customer');
  const res = await request(app).post('/api/v1/auth/login').send({ email: user.email, password: 'WrongPass1' });
  expect(res.status).toBe(401);
  expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
});

test('refresh tokens rotate and a re-used token revokes the whole family', async () => {
  const user = await createUser('customer');
  const login = await request(app).post('/api/v1/auth/login').send({ email: user.email, password: user.password });
  const first = login.body.refreshToken;

  const rotated = await request(app).post('/api/v1/auth/refresh').send({ refreshToken: first });
  expect(rotated.status).toBe(200);
  expect(rotated.body.refreshToken).not.toBe(first);

  const reuse = await request(app).post('/api/v1/auth/refresh').send({ refreshToken: first });
  expect(reuse.status).toBe(401);

  // the newer token from the same family is now revoked too
  const afterReuse = await request(app).post('/api/v1/auth/refresh').send({ refreshToken: rotated.body.refreshToken });
  expect(afterReuse.status).toBe(401);
});

test('protected route requires a valid bearer token', async () => {
  const none = await request(app).get('/api/v1/auth/me');
  expect(none.status).toBe(401);
  const bad = await request(app).get('/api/v1/auth/me').set(bearer('not-a-token'));
  expect(bad.status).toBe(401);
  const user = await createUser('customer');
  const ok = await request(app).get('/api/v1/auth/me').set(bearer(await loginAs(user)));
  expect(ok.status).toBe(200);
  expect(ok.body.email).toBe(user.email);
});

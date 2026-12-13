const crypto = require('crypto');
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const db = require('../db');
const config = require('../config');
const { wrap, HttpError } = require('../utils/errors');
const { validate } = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const { createLimiter } = require('../middleware/rateLimit');
const { safeText } = require('../utils/validation');
const { signAccessToken, generateRefreshToken, hashToken } = require('../utils/tokens');

const strictLimiter = createLimiter(config.authRateLimitMax); // brute-force protection
const DUMMY_HASH = bcrypt.hashSync('dummy-password', 10);

const password = z.string().min(8, 'Password must be at least 8 characters').max(72)
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a number');

const registerSchema = z.object({
  name: safeText(2, 100),
  email: z.string().trim().toLowerCase().email().max(255),
  password,
});
const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(72),
});
const refreshSchema = z.object({ refreshToken: z.string().min(20).max(200) });

async function startSession(user, familyId = crypto.randomUUID()) {
  const refreshToken = generateRefreshToken();
  const expiresAt = new Date(Date.now() + config.refreshTtlDays * 86400000);
  await db.query(
    'INSERT INTO refresh_tokens (user_id, token_hash, family_id, expires_at) VALUES ($1, $2, $3, $4)',
    [user.id, hashToken(refreshToken), familyId, expiresAt]
  );
  return {
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
    accessToken: signAccessToken(user),
    refreshToken,
  };
}

// Self-registration always creates a "customer"; any "role" field in the body is ignored.
router.post('/register', strictLimiter, validate(registerSchema), wrap(async (req, res) => {
  const { name, email, password: plain } = req.valid.body;
  const hash = await bcrypt.hash(plain, config.bcryptRounds);
  try {
    const { rows } = await db.query(
      'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email, role',
      [name, email, hash]
    );
    res.status(201).json(await startSession(rows[0]));
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'This email is already registered', 'EMAIL_TAKEN');
    throw err;
  }
}));

router.post('/login', strictLimiter, validate(loginSchema), wrap(async (req, res) => {
  const { email, password: plain } = req.valid.body;
  const { rows } = await db.query('SELECT * FROM users WHERE email = $1', [email]);
  const user = rows[0];
  const ok = await bcrypt.compare(plain, user ? user.password_hash : DUMMY_HASH); // constant-ish timing
  if (!user || !ok) throw new HttpError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  res.json(await startSession(user));
}));

// Refresh-token rotation: every token is single-use. Re-using an old token revokes the whole family.
router.post('/refresh', validate(refreshSchema), wrap(async (req, res) => {
  const hash = hashToken(req.valid.body.refreshToken);
  const { rows } = await db.query(
    'UPDATE refresh_tokens SET revoked = true WHERE token_hash = $1 AND revoked = false AND expires_at > now() RETURNING user_id, family_id',
    [hash]
  );
  if (!rows[0]) {
    await db.query('UPDATE refresh_tokens SET revoked = true WHERE family_id = (SELECT family_id FROM refresh_tokens WHERE token_hash = $1)', [hash]);
    throw new HttpError(401, 'Invalid or expired refresh token', 'INVALID_REFRESH_TOKEN');
  }
  const users = await db.query('SELECT id, name, email, role FROM users WHERE id = $1', [rows[0].user_id]);
  if (!users.rows[0]) throw new HttpError(401, 'Invalid or expired refresh token', 'INVALID_REFRESH_TOKEN');
  res.json(await startSession(users.rows[0], rows[0].family_id));
}));

router.post('/logout', validate(refreshSchema), wrap(async (req, res) => {
  await db.query(
    'UPDATE refresh_tokens SET revoked = true WHERE family_id = (SELECT family_id FROM refresh_tokens WHERE token_hash = $1)',
    [hashToken(req.valid.body.refreshToken)]
  );
  res.status(204).end();
}));

router.get('/me', authenticate, wrap(async (req, res) => {
  const { rows } = await db.query('SELECT id, name, email, role FROM users WHERE id = $1', [req.user.id]);
  if (!rows[0]) throw new HttpError(401, 'User no longer exists');
  res.json(rows[0]);
}));

module.exports = router;

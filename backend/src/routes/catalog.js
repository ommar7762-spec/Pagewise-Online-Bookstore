const router = require('express').Router();
const { z } = require('zod');
const db = require('../db');
const { wrap } = require('../utils/errors');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { safeText, escapeLike } = require('../utils/validation');

const nameBody = z.object({ name: safeText(2, 100) });
const authorQuery = z.object({ q: z.string().trim().max(100).optional() });

router.get('/categories', wrap(async (req, res) => {
  const { rows } = await db.query(
    `SELECT c.id, c.name, COUNT(b.id)::int AS book_count
       FROM categories c LEFT JOIN books b ON b.category_id = c.id
      GROUP BY c.id ORDER BY c.name`
  );
  res.json({ data: rows });
}));

router.post('/categories', authenticate, authorize('staff', 'admin'), validate(nameBody), wrap(async (req, res) => {
  const { rows } = await db.query('INSERT INTO categories (name) VALUES ($1) RETURNING id, name', [req.valid.body.name]);
  res.status(201).json(rows[0]);
}));

router.get('/authors', validate(authorQuery, 'query'), wrap(async (req, res) => {
  const { q } = req.valid.query;
  const { rows } = q
    ? await db.query('SELECT id, name FROM authors WHERE name ILIKE $1 ORDER BY name LIMIT 100', [`%${escapeLike(q)}%`])
    : await db.query('SELECT id, name FROM authors ORDER BY name LIMIT 200');
  res.json({ data: rows });
}));

router.post('/authors', authenticate, authorize('staff', 'admin'), validate(nameBody), wrap(async (req, res) => {
  const { rows } = await db.query('INSERT INTO authors (name) VALUES ($1) RETURNING id, name', [req.valid.body.name]);
  res.status(201).json(rows[0]);
}));

module.exports = router;

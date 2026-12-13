const router = require('express').Router();
const { z } = require('zod');
const db = require('../db');
const { wrap, HttpError } = require('../utils/errors');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { safeText, idParam, paginationFields, pageMeta } = require('../utils/validation');

const listQuery = z.object(paginationFields(5, 20));
const reviewBody = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: safeText(0, 1000).default(''),
});

router.get('/:id/reviews', validate(idParam, 'params'), validate(listQuery, 'query'), wrap(async (req, res) => {
  const { id } = req.valid.params;
  const { page, limit } = req.valid.query;
  const total = (await db.query('SELECT COUNT(*)::int AS n FROM reviews WHERE book_id = $1', [id])).rows[0].n;
  const { rows } = await db.query(
    `SELECT r.id, r.rating, r.comment, r.created_at, u.name AS reviewer
       FROM reviews r JOIN users u ON u.id = r.user_id
      WHERE r.book_id = $1 ORDER BY r.created_at DESC, r.id DESC LIMIT $2 OFFSET $3`,
    [id, limit, (page - 1) * limit]
  );
  res.json({ data: rows, meta: pageMeta(page, limit, total) });
}));

router.post('/:id/reviews', authenticate, validate(idParam, 'params'), validate(reviewBody), wrap(async (req, res) => {
  const { id } = req.valid.params;
  const book = await db.query('SELECT 1 FROM books WHERE id = $1', [id]);
  if (!book.rowCount) throw new HttpError(404, 'Book not found');
  const { rows } = await db.query(
    `INSERT INTO reviews (book_id, user_id, rating, comment) VALUES ($1, $2, $3, $4)
     ON CONFLICT (book_id, user_id) DO NOTHING RETURNING id, rating, comment, created_at`,
    [id, req.user.id, req.valid.body.rating, req.valid.body.comment]
  );
  if (!rows[0]) throw new HttpError(409, 'You have already reviewed this book', 'ALREADY_REVIEWED');
  res.status(201).json(rows[0]);
}));

module.exports = router;

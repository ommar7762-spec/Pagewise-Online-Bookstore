const router = require('express').Router();
const multer = require('multer');
const { z } = require('zod');
const db = require('../db');
const { wrap, HttpError } = require('../utils/errors');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { safeText, idParam, paginationFields, pageMeta, escapeLike } = require('../utils/validation');
const cloud = require('../services/cloud');

const BOOK_SELECT = `
  SELECT b.id, b.title, b.isbn, b.description, b.price::float AS price, b.stock, b.cover_url,
         b.category_id, c.name AS category_name, b.created_at,
         COALESCE((SELECT json_agg(json_build_object('id', a.id, 'name', a.name) ORDER BY a.name)
                     FROM book_authors ba JOIN authors a ON a.id = ba.author_id
                    WHERE ba.book_id = b.id), '[]'::json) AS authors,
         COALESCE((SELECT ROUND(AVG(r.rating), 1)::float FROM reviews r WHERE r.book_id = b.id), 0) AS avg_rating,
         (SELECT COUNT(*)::int FROM reviews r WHERE r.book_id = b.id) AS review_count
    FROM books b JOIN categories c ON c.id = b.category_id`;

const SORTS = {
  newest: 'b.created_at DESC, b.id DESC',
  price_asc: 'b.price ASC, b.id',
  price_desc: 'b.price DESC, b.id',
  title: 'b.title ASC, b.id',
};

const listQuery = z.object({
  ...paginationFields(12, 50),
  q: z.string().trim().max(100).optional(),
  category: z.coerce.number().int().positive().optional(),
  author: z.coerce.number().int().positive().optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  inStock: z.enum(['true', 'false']).optional(),
  sort: z.enum(Object.keys(SORTS)).default('newest'),
});

const bookBody = z.object({
  title: safeText(1, 255),
  isbn: z.string().trim().regex(/^[0-9X-]{10,17}$/, 'ISBN must be 10-17 digits (hyphens allowed)'),
  description: safeText(0, 5000).default(''),
  price: z.coerce.number().min(0).max(100000).transform((n) => Math.round(n * 100) / 100),
  stock: z.coerce.number().int().min(0).max(100000),
  categoryId: z.coerce.number().int().positive(),
  authorIds: z.array(z.coerce.number().int().positive()).min(1).max(10),
});

async function getBook(id) {
  const { rows } = await db.query(`${BOOK_SELECT} WHERE b.id = $1`, [id]);
  return rows[0] || null;
}

async function setAuthors(client, bookId, authorIds) {
  await client.query('DELETE FROM book_authors WHERE book_id = $1', [bookId]);
  await client.query('INSERT INTO book_authors (book_id, author_id) SELECT $1::int, UNNEST($2::int[])', [bookId, [...new Set(authorIds)]]);
}

router.get('/', validate(listQuery, 'query'), wrap(async (req, res) => {
  const { page, limit, q, category, author, minPrice, maxPrice, inStock, sort } = req.valid.query;
  const params = [];
  const add = (v) => { params.push(v); return `$${params.length}`; };
  const where = [];

  if (q) {
    const p = add(`%${escapeLike(q)}%`);
    where.push(`(b.title ILIKE ${p} OR b.isbn ILIKE ${p} OR EXISTS (
      SELECT 1 FROM book_authors ba JOIN authors a ON a.id = ba.author_id WHERE ba.book_id = b.id AND a.name ILIKE ${p}))`);
  }
  if (category) where.push(`b.category_id = ${add(category)}`);
  if (author) where.push(`EXISTS (SELECT 1 FROM book_authors ba WHERE ba.book_id = b.id AND ba.author_id = ${add(author)})`);
  if (minPrice !== undefined) where.push(`b.price >= ${add(minPrice)}`);
  if (maxPrice !== undefined) where.push(`b.price <= ${add(maxPrice)}`);
  if (inStock === 'true') where.push('b.stock > 0');
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const count = await db.query(`SELECT COUNT(*)::int AS total FROM books b ${whereSql}`, params);
  const total = count.rows[0].total;
  const rows = await db.query(
    `${BOOK_SELECT} ${whereSql} ORDER BY ${SORTS[sort]} LIMIT ${add(limit)} OFFSET ${add((page - 1) * limit)}`,
    params
  );
  res.json({ data: rows.rows, meta: pageMeta(page, limit, total) });
}));

router.get('/:id', validate(idParam, 'params'), wrap(async (req, res) => {
  const book = await getBook(req.valid.params.id);
  if (!book) throw new HttpError(404, 'Book not found');
  res.json(book);
}));

router.post('/', authenticate, authorize('staff', 'admin'), validate(bookBody), wrap(async (req, res) => {
  const b = req.valid.body;
  const id = await db.tx(async (c) => {
    const { rows } = await c.query(
      'INSERT INTO books (title, isbn, description, price, stock, category_id) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id',
      [b.title, b.isbn, b.description, b.price, b.stock, b.categoryId]
    );
    await setAuthors(c, rows[0].id, b.authorIds);
    return rows[0].id;
  });
  res.status(201).json(await getBook(id));
}));

router.put('/:id', authenticate, authorize('staff', 'admin'), validate(idParam, 'params'), validate(bookBody), wrap(async (req, res) => {
  const { id } = req.valid.params;
  const b = req.valid.body;
  await db.tx(async (c) => {
    const { rowCount } = await c.query(
      'UPDATE books SET title = $1, isbn = $2, description = $3, price = $4, stock = $5, category_id = $6 WHERE id = $7',
      [b.title, b.isbn, b.description, b.price, b.stock, b.categoryId, id]
    );
    if (!rowCount) throw new HttpError(404, 'Book not found');
    await setAuthors(c, id, b.authorIds);
  });
  res.json(await getBook(id));
}));

router.delete('/:id', authenticate, authorize('staff', 'admin'), validate(idParam, 'params'), wrap(async (req, res) => {
  const { rowCount } = await db.query('DELETE FROM books WHERE id = $1', [req.valid.params.id]);
  if (!rowCount) throw new HttpError(404, 'Book not found');
  res.status(204).end(); // books that appear in orders are protected by a FK -> 409 from the error handler
}));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)
      ? cb(null, true)
      : cb(new HttpError(400, 'Only JPEG, PNG or WebP images are allowed', 'INVALID_FILE')),
});

router.post('/:id/cover', authenticate, authorize('staff', 'admin'), validate(idParam, 'params'), upload.single('cover'), wrap(async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Attach an image in the "cover" field', 'NO_FILE');
  const exists = await db.query('SELECT 1 FROM books WHERE id = $1', [req.valid.params.id]);
  if (!exists.rowCount) throw new HttpError(404, 'Book not found');
  const url = await cloud.uploadImage(req.file.buffer);
  await db.query('UPDATE books SET cover_url = $1 WHERE id = $2', [url, req.valid.params.id]);
  res.json(await getBook(req.valid.params.id));
}));

module.exports = router;

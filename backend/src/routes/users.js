const router = require('express').Router();
const { z } = require('zod');
const db = require('../db');
const { wrap, HttpError } = require('../utils/errors');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { idParam, paginationFields, pageMeta, escapeLike } = require('../utils/validation');

const ROLES = ['admin', 'staff', 'customer'];
const listQuery = z.object({
  ...paginationFields(10, 50),
  q: z.string().trim().max(100).optional(),
  role: z.enum(ROLES).optional(),
});
const roleBody = z.object({ role: z.enum(ROLES) });

router.use(authenticate, authorize('admin')); // user management is admin-only

router.get('/', validate(listQuery, 'query'), wrap(async (req, res) => {
  const { page, limit, q, role } = req.valid.query;
  const params = [];
  const add = (v) => { params.push(v); return `$${params.length}`; };
  const where = [];
  if (q) { const p = add(`%${escapeLike(q)}%`); where.push(`(name ILIKE ${p} OR email ILIKE ${p})`); }
  if (role) where.push(`role = ${add(role)}`);
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const total = (await db.query(`SELECT COUNT(*)::int AS n FROM users ${whereSql}`, params)).rows[0].n;
  const { rows } = await db.query(
    `SELECT id, name, email, role, created_at FROM users ${whereSql} ORDER BY id LIMIT ${add(limit)} OFFSET ${add((page - 1) * limit)}`,
    params
  );
  res.json({ data: rows, meta: pageMeta(page, limit, total) });
}));

router.patch('/:id/role', validate(idParam, 'params'), validate(roleBody), wrap(async (req, res) => {
  const { id } = req.valid.params;
  if (id === req.user.id) throw new HttpError(400, 'You cannot change your own role', 'SELF_ROLE_CHANGE');
  const { rows } = await db.query('UPDATE users SET role = $1 WHERE id = $2 RETURNING id, name, email, role', [req.valid.body.role, id]);
  if (!rows[0]) throw new HttpError(404, 'User not found');
  res.json(rows[0]);
}));

module.exports = router;

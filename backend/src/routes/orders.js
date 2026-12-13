const router = require('express').Router();
const { z } = require('zod');
const db = require('../db');
const { wrap, HttpError } = require('../utils/errors');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { safeText, idParam, paginationFields, pageMeta, escapeLike } = require('../utils/validation');
const jobs = require('../services/jobs');
const notifications = require('../services/notifications');
const realtime = require('../services/realtime');

const STATUSES = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
const TRANSITIONS = {
  pending: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

const createBody = z.object({
  items: z.array(z.object({
    bookId: z.coerce.number().int().positive(),
    quantity: z.coerce.number().int().min(1).max(20),
  })).min(1).max(50),
  shippingAddress: safeText(10, 500),
});
const statusBody = z.object({ status: z.enum(STATUSES) });
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
const listQuery = z.object({
  ...paginationFields(10, 50),
  status: z.enum(STATUSES).optional(),
  q: z.string().trim().max(100).optional(),
  from: dateStr.optional(),
  to: dateStr.optional(),
});

async function getOrder(id) {
  const { rows } = await db.query(
    `SELECT o.id, o.user_id, o.status, o.total::float AS total, o.shipping_address, o.created_at, o.updated_at,
            u.name AS customer_name, u.email AS customer_email
       FROM orders o JOIN users u ON u.id = o.user_id WHERE o.id = $1`,
    [id]
  );
  if (!rows[0]) return null;
  const items = await db.query(
    `SELECT oi.book_id, b.title, oi.quantity, oi.unit_price::float AS unit_price
       FROM order_items oi JOIN books b ON b.id = oi.book_id WHERE oi.order_id = $1 ORDER BY oi.id`,
    [id]
  );
  return { ...rows[0], items: items.rows };
}

// Create an order: one transaction that locks the books, checks stock, decrements it and queues the email job.
router.post('/', authenticate, validate(createBody), wrap(async (req, res) => {
  const { items, shippingAddress } = req.valid.body;
  const wanted = new Map();
  for (const it of items) wanted.set(it.bookId, (wanted.get(it.bookId) || 0) + it.quantity);
  const ids = [...wanted.keys()].sort((a, b) => a - b);

  const { order, notification } = await db.tx(async (c) => {
    const { rows: books } = await c.query(
      'SELECT id, title, price::float AS price, stock FROM books WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE',
      [ids]
    );
    if (books.length !== ids.length) throw new HttpError(404, 'One or more books do not exist', 'BOOK_NOT_FOUND');

    let cents = 0;
    for (const b of books) {
      if (b.stock < wanted.get(b.id)) throw new HttpError(409, `Not enough stock for "${b.title}"`, 'INSUFFICIENT_STOCK');
      cents += Math.round(b.price * 100) * wanted.get(b.id);
    }
    const created = await c.query(
      'INSERT INTO orders (user_id, total, shipping_address) VALUES ($1, $2, $3) RETURNING id, total::float AS total',
      [req.user.id, cents / 100, shippingAddress]
    );
    const o = created.rows[0];
    for (const b of books) {
      const qty = wanted.get(b.id);
      await c.query('UPDATE books SET stock = stock - $1 WHERE id = $2', [qty, b.id]);
      await c.query('INSERT INTO order_items (order_id, book_id, quantity, unit_price) VALUES ($1, $2, $3, $4)', [o.id, b.id, qty, b.price]);
    }
    await jobs.enqueue('order_confirmation', { orderId: o.id }, { client: c });
    const n = await notifications.create(c, req.user.id, `Order #${o.id} received - total $${o.total.toFixed(2)}`);
    return { order: o, notification: n };
  });

  realtime.emitToUser(req.user.id, 'notification', notification);
  realtime.emitToStaff('order:new', { id: order.id, total: order.total });
  res.status(201).json(await getOrder(order.id));
}));

// Customers see their own orders; staff and admins see all orders (with search + filters).
router.get('/', authenticate, validate(listQuery, 'query'), wrap(async (req, res) => {
  const { page, limit, status, q, from, to } = req.valid.query;
  const isStaff = req.user.role === 'staff' || req.user.role === 'admin';
  const params = [];
  const add = (v) => { params.push(v); return `$${params.length}`; };
  const where = [];

  if (!isStaff) where.push(`o.user_id = ${add(req.user.id)}`);
  if (status) where.push(`o.status = ${add(status)}`);
  if (from) where.push(`o.created_at >= ${add(from)}::date`);
  if (to) where.push(`o.created_at < (${add(to)}::date + 1)`);
  if (q && isStaff) {
    const like = add(`%${escapeLike(q)}%`);
    const exact = add(q);
    where.push(`(u.email ILIKE ${like} OR u.name ILIKE ${like} OR o.id::text = ${exact})`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const total = (await db.query(`SELECT COUNT(*)::int AS n FROM orders o JOIN users u ON u.id = o.user_id ${whereSql}`, params)).rows[0].n;
  const { rows } = await db.query(
    `SELECT o.id, o.status, o.total::float AS total, o.created_at, u.name AS customer_name, u.email AS customer_email,
            (SELECT COALESCE(SUM(quantity), 0)::int FROM order_items WHERE order_id = o.id) AS item_count
       FROM orders o JOIN users u ON u.id = o.user_id
       ${whereSql} ORDER BY o.created_at DESC, o.id DESC LIMIT ${add(limit)} OFFSET ${add((page - 1) * limit)}`,
    params
  );
  res.json({ data: rows, meta: pageMeta(page, limit, total) });
}));

router.get('/:id', authenticate, validate(idParam, 'params'), wrap(async (req, res) => {
  const order = await getOrder(req.valid.params.id);
  const isStaff = req.user.role === 'staff' || req.user.role === 'admin';
  if (!order || (!isStaff && order.user_id !== req.user.id)) throw new HttpError(404, 'Order not found');
  res.json(order);
}));

router.patch('/:id/status', authenticate, authorize('staff', 'admin'), validate(idParam, 'params'), validate(statusBody), wrap(async (req, res) => {
  const { id } = req.valid.params;
  const { status } = req.valid.body;

  const notification = await db.tx(async (c) => {
    const { rows } = await c.query('SELECT id, user_id, status FROM orders WHERE id = $1 FOR UPDATE', [id]);
    const order = rows[0];
    if (!order) throw new HttpError(404, 'Order not found');
    if (!TRANSITIONS[order.status].includes(status)) {
      throw new HttpError(409, `Cannot change an order from "${order.status}" to "${status}"`, 'INVALID_TRANSITION');
    }
    if (status === 'cancelled') {
      await c.query(
        'UPDATE books b SET stock = b.stock + oi.quantity FROM order_items oi WHERE oi.order_id = $1 AND oi.book_id = b.id',
        [id]
      );
    }
    await c.query('UPDATE orders SET status = $1, updated_at = now() WHERE id = $2', [status, id]);
    return { row: await notifications.create(c, order.user_id, `Order #${id} is now ${status}`), userId: order.user_id };
  });

  realtime.emitToUser(notification.userId, 'notification', notification.row);
  res.json(await getOrder(id));
}));

module.exports = router;

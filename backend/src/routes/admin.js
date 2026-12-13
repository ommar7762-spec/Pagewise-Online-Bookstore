const router = require('express').Router();
const db = require('../db');
const { wrap } = require('../utils/errors');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate, authorize('staff', 'admin'));

// Aggregated metrics for the dashboard.
router.get('/stats', wrap(async (req, res) => {
  const [totals, byStatus, revenueByDay, topBooks] = await Promise.all([
    db.query(`SELECT (SELECT COUNT(*)::int FROM users) AS users,
                     (SELECT COUNT(*)::int FROM books) AS books,
                     (SELECT COUNT(*)::int FROM orders) AS orders,
                     (SELECT COALESCE(SUM(total), 0)::float FROM orders WHERE status <> 'cancelled') AS revenue`),
    db.query('SELECT status, COUNT(*)::int AS count FROM orders GROUP BY status ORDER BY status'),
    db.query(`SELECT to_char(d::date, 'YYYY-MM-DD') AS day, COALESCE(SUM(o.total), 0)::float AS revenue, COUNT(o.id)::int AS orders
                FROM generate_series(CURRENT_DATE - INTERVAL '29 days', CURRENT_DATE, INTERVAL '1 day') d
                LEFT JOIN orders o ON o.created_at::date = d::date AND o.status <> 'cancelled'
               GROUP BY d ORDER BY d`),
    db.query(`SELECT b.id, b.title, SUM(oi.quantity)::int AS sold
                FROM order_items oi
                JOIN orders o ON o.id = oi.order_id AND o.status <> 'cancelled'
                JOIN books b ON b.id = oi.book_id
               GROUP BY b.id ORDER BY sold DESC, b.id LIMIT 5`),
  ]);
  res.json({
    totals: totals.rows[0],
    ordersByStatus: byStatus.rows,
    revenueByDay: revenueByDay.rows,
    topBooks: topBooks.rows,
  });
}));

module.exports = router;

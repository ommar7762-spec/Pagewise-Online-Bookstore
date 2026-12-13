const router = require('express').Router();
const db = require('../db');
const { wrap } = require('../utils/errors');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);

router.get('/', wrap(async (req, res) => {
  const { rows } = await db.query(
    'SELECT id, message, is_read, created_at FROM notifications WHERE user_id = $1 ORDER BY created_at DESC, id DESC LIMIT 20',
    [req.user.id]
  );
  const unread = (await db.query('SELECT COUNT(*)::int AS n FROM notifications WHERE user_id = $1 AND is_read = false', [req.user.id])).rows[0].n;
  res.json({ data: rows, unread });
}));

router.patch('/read-all', wrap(async (req, res) => {
  await db.query('UPDATE notifications SET is_read = true WHERE user_id = $1 AND is_read = false', [req.user.id]);
  res.status(204).end();
}));

module.exports = router;

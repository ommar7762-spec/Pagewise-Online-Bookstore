const db = require('../db');
const config = require('../config');
const mailer = require('./mailer');
const notifications = require('./notifications');

const MAX_ATTEMPTS = 3;

/** Add a job to the queue. Pass { client } to enqueue inside an open transaction. */
async function enqueue(type, payload = {}, { client = db, runAt = new Date() } = {}) {
  await client.query('INSERT INTO jobs (type, payload, run_at) VALUES ($1, $2, $3)', [type, JSON.stringify(payload), runAt]);
}

const nextMidnightUtc = () => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 1);
  d.setUTCHours(0, 5, 0, 0);
  return d;
};

const handlers = {
  async order_confirmation({ orderId }) {
    const { rows } = await db.query(
      'SELECT o.id, o.total::float AS total, u.email, u.name FROM orders o JOIN users u ON u.id = o.user_id WHERE o.id = $1',
      [orderId]
    );
    if (!rows[0]) return;
    const o = rows[0];
    await mailer.send({
      to: o.email,
      subject: `Your order #${o.id} is confirmed`,
      text: `Hi ${o.name},\n\nThank you for your order #${o.id}. Total: $${o.total.toFixed(2)}.\nWe will notify you when it ships.\n`,
    });
  },

  async daily_sales_report() {
    const { rows } = await db.query(
      `SELECT COUNT(*)::int AS orders, COALESCE(SUM(total), 0)::float AS revenue
         FROM orders
        WHERE created_at >= CURRENT_DATE - 1 AND created_at < CURRENT_DATE AND status <> 'cancelled'`
    );
    const { orders, revenue } = rows[0];
    const text = `Yesterday: ${orders} orders, $${revenue.toFixed(2)} revenue.`;
    const admins = await db.query("SELECT id, email FROM users WHERE role = 'admin'");
    for (const admin of admins.rows) {
      await mailer.send({ to: admin.email, subject: 'Daily sales report', text });
      await notifications.create(db, admin.id, `Daily report - ${text}`);
    }
  },
};

// Jobs that re-schedule themselves after finishing.
const recurring = { daily_sales_report: nextMidnightUtc };

async function claimNext() {
  const { rows } = await db.query(
    `UPDATE jobs SET status = 'running', attempts = attempts + 1, updated_at = now()
      WHERE id = (SELECT id FROM jobs WHERE status = 'pending' AND run_at <= now()
                   ORDER BY run_at, id LIMIT 1 FOR UPDATE SKIP LOCKED)
  RETURNING *`
  );
  return rows[0];
}

async function execute(job) {
  let finished = false;
  try {
    const handler = handlers[job.type];
    if (!handler) throw new Error(`No handler for job type "${job.type}"`);
    await handler(job.payload);
    await db.query("UPDATE jobs SET status = 'done', updated_at = now() WHERE id = $1", [job.id]);
    finished = true;
  } catch (err) {
    const failedForGood = job.attempts >= MAX_ATTEMPTS;
    const retryAt = new Date(Date.now() + job.attempts * 30000);
    await db.query(
      'UPDATE jobs SET status = $2, last_error = $3, run_at = $4, updated_at = now() WHERE id = $1',
      [job.id, failedForGood ? 'failed' : 'pending', String(err.message).slice(0, 500), retryAt]
    );
    finished = failedForGood;
  }
  if (finished && recurring[job.type]) await enqueue(job.type, {}, { runAt: recurring[job.type]() });
}

/** Process every job that is due. Returns how many were executed. */
async function runPending(max = 20) {
  let count = 0;
  while (count < max) {
    const job = await claimNext();
    if (!job) break;
    await execute(job);
    count += 1;
  }
  return count;
}

async function ensureDailyReport() {
  await db.query(
    `INSERT INTO jobs (type, payload, run_at)
     SELECT 'daily_sales_report', '{}'::jsonb, $1::timestamptz
      WHERE NOT EXISTS (SELECT 1 FROM jobs WHERE type = 'daily_sales_report' AND status IN ('pending', 'running'))`,
    [nextMidnightUtc()]
  );
}

/** Start the polling worker inside the API process. */
async function start() {
  await db.query("UPDATE jobs SET status = 'pending' WHERE status = 'running'"); // recover from a crash
  await ensureDailyReport();
  let busy = false;
  const timer = setInterval(async () => {
    if (busy) return;
    busy = true;
    try { await runPending(); } catch (err) { console.error('Job worker error', err); } finally { busy = false; }
  }, config.jobPollMs);
  timer.unref();
  return () => clearInterval(timer);
}

module.exports = { enqueue, runPending, start, ensureDailyReport };

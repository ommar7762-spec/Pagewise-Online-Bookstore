const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const config = require('./config');
const db = require('./db');
const routes = require('./routes');
const { createLimiter } = require('./middleware/rateLimit');
const { notFound, errorHandler } = require('./middleware/error');

const app = express();
app.set('trust proxy', 1); // behind Render/Railway proxy: use the real client IP for rate limiting
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: config.corsOrigins })); // strict allow-list, no wildcard
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', async (req, res) => {
  try {
    await db.query('SELECT 1');
    res.json({ status: 'ok', database: 'up', uptime: Math.round(process.uptime()), timestamp: new Date().toISOString() });
  } catch {
    res.status(503).json({ status: 'degraded', database: 'down' });
  }
});

app.use('/api/v1', createLimiter(config.rateLimitMax), routes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;

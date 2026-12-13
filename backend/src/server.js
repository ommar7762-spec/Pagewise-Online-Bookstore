const http = require('http');
const app = require('./app');
const config = require('./config');
const db = require('./db');
const realtime = require('./services/realtime');
const jobs = require('./services/jobs');

const server = http.createServer(app);
realtime.init(server);

server.listen(config.port, async () => {
  console.log(`API listening on port ${config.port} (${config.env})`);
  try {
    await jobs.start();
  } catch (err) {
    console.error('Could not start job worker', err);
  }
});

function shutdown() {
  server.close(async () => {
    await db.pool.end();
    process.exit(0);
  });
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

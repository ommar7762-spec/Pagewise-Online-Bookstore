require('./env');
const { run } = require('../scripts/migrate');

module.exports = async () => {
  await run();
};

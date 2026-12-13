/** Persist a notification (inside an open transaction/client) and return the row. */
async function create(client, userId, message) {
  const { rows } = await client.query(
    'INSERT INTO notifications (user_id, message) VALUES ($1, $2) RETURNING id, message, is_read, created_at',
    [userId, message]
  );
  return rows[0];
}

module.exports = { create };

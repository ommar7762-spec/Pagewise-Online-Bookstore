const { ZodError } = require('zod');
const { HttpError } = require('../utils/errors');

const send = (res, status, code, message, details) =>
  res.status(status).json({ error: { code, message, ...(details ? { details } : {}) } });

function notFound(req, res) {
  send(res, 404, 'NOT_FOUND', 'Route not found');
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof ZodError) {
    return send(res, 400, 'VALIDATION_ERROR', 'Invalid request data',
      err.issues.map((i) => ({ field: i.path.join('.'), message: i.message })));
  }
  if (err instanceof HttpError) return send(res, err.status, err.code, err.message);
  if (err.type === 'entity.parse.failed') return send(res, 400, 'BAD_REQUEST', 'Malformed JSON body');
  if (err.code === 'LIMIT_FILE_SIZE') return send(res, 400, 'FILE_TOO_LARGE', 'File exceeds the 2 MB limit');
  if (err.code === '23505') return send(res, 409, 'CONFLICT', 'A record with these unique values already exists');
  if (err.code === '23503') return send(res, 409, 'CONFLICT', 'A referenced record does not exist or is still in use');
  console.error(err);
  return send(res, 500, 'INTERNAL_ERROR', 'Internal server error');
}

module.exports = { notFound, errorHandler };

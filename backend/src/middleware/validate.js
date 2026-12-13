/** Validate req[source] with a zod schema; parsed (and sanitized) data lands in req.valid[source]. */
const validate = (schema, source = 'body') => (req, res, next) => {
  try {
    req.valid = req.valid || {};
    req.valid[source] = schema.parse(req[source]);
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = { validate };

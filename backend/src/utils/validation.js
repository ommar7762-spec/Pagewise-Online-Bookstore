const { z } = require('zod');
const xss = require('xss');

// Strip every HTML tag (and the body of <script>/<style>) from user-supplied text.
const strip = (s) => xss(s, { whiteList: {}, stripIgnoreTag: true, stripIgnoreTagBody: ['script', 'style'] });

const safeText = (min, max) => z.string().trim().min(min).max(max).transform(strip);

const idParam = z.object({ id: z.coerce.number().int().positive() });

const paginationFields = (defaultLimit = 10, maxLimit = 50) => ({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(maxLimit).default(defaultLimit),
});

const pageMeta = (page, limit, total) => ({ page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) });

const escapeLike = (s) => s.replace(/[\\%_]/g, '\\$&');

module.exports = { safeText, idParam, paginationFields, pageMeta, escapeLike };

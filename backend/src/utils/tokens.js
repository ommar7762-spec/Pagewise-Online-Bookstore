const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const config = require('../config');

const signAccessToken = (user) =>
  jwt.sign({ role: user.role }, config.jwtSecret, { subject: String(user.id), expiresIn: config.accessTtl, algorithm: 'HS256' });

const generateRefreshToken = () => crypto.randomBytes(48).toString('hex');
// Only the SHA-256 hash of a refresh token is stored in the database.
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

module.exports = { signAccessToken, generateRefreshToken, hashToken };

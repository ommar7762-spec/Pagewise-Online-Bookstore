const bcrypt = require('bcryptjs');
const request = require('supertest');
const app = require('../src/app');
const db = require('../src/db');

let counter = 0;

async function resetDb() {
  await db.query('TRUNCATE users, categories, authors, books, book_authors, orders, order_items, reviews, refresh_tokens, notifications, jobs RESTART IDENTITY CASCADE');
}

async function createUser(role = 'customer', overrides = {}) {
  counter += 1;
  const password = overrides.password || 'Passw0rd!';
  const email = overrides.email || `${role}${counter}@test.dev`;
  const { rows } = await db.query(
    'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id, name, email, role',
    [overrides.name || `Test ${role}`, email, await bcrypt.hash(password, 4), role]
  );
  return { ...rows[0], password };
}

async function loginAs(user) {
  const res = await request(app).post('/api/v1/auth/login').send({ email: user.email, password: user.password });
  return res.body.accessToken;
}

const bearer = (token) => ({ Authorization: `Bearer ${token}` });

/** One category, one author and N books; returns their ids. */
async function createCatalog({ books = 1, price = 10, stock = 5 } = {}) {
  const category = (await db.query("INSERT INTO categories (name) VALUES ('Test Category') RETURNING id")).rows[0].id;
  const author = (await db.query("INSERT INTO authors (name) VALUES ('Test Author') RETURNING id")).rows[0].id;
  const bookIds = [];
  for (let i = 0; i < books; i += 1) {
    const { rows } = await db.query(
      'INSERT INTO books (title, isbn, description, price, stock, category_id) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id',
      [`Test Book ${i + 1}`, `97800000${String(i).padStart(5, '0')}`, 'desc', price, stock, category]
    );
    await db.query('INSERT INTO book_authors (book_id, author_id) VALUES ($1, $2)', [rows[0].id, author]);
    bookIds.push(rows[0].id);
  }
  return { categoryId: category, authorId: author, bookIds };
}

const closeDb = () => db.pool.end();

module.exports = { app, db, resetDb, createUser, loginAs, bearer, createCatalog, closeDb };

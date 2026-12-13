/* Seeds realistic demo data. WARNING: wipes all existing data. Usage: npm run seed */
const bcrypt = require('bcryptjs');
const { pool } = require('../src/db');

const CATEGORIES = ['Fiction', 'Science Fiction', 'Fantasy', 'Mystery', 'Non-Fiction', 'History', 'Technology', 'Biography'];

// [title, [authors], category, price, stock, description]
const BOOKS = [
  ['To Kill a Mockingbird', ['Harper Lee'], 'Fiction', 12.99, 40, 'A young girl watches her father defend an innocent man in the American South.'],
  ['Pride and Prejudice', ['Jane Austen'], 'Fiction', 9.99, 55, 'Wit, manners and misjudgement in Regency England.'],
  ['The Great Gatsby', ['F. Scott Fitzgerald'], 'Fiction', 10.5, 30, 'A millionaire\'s obsession in the Jazz Age.'],
  ['1984', ['George Orwell'], 'Science Fiction', 11.99, 60, 'A chilling portrait of surveillance and propaganda.'],
  ['Dune', ['Frank Herbert'], 'Science Fiction', 14.99, 35, 'Politics, religion and ecology on the desert planet Arrakis.'],
  ['Foundation', ['Isaac Asimov'], 'Science Fiction', 13.25, 28, 'A mathematician predicts the fall of a galactic empire.'],
  ['Neuromancer', ['William Gibson'], 'Science Fiction', 12.75, 22, 'The novel that defined cyberpunk.'],
  ['The Left Hand of Darkness', ['Ursula K. Le Guin'], 'Science Fiction', 13.5, 18, 'An envoy visits a world where gender is fluid.'],
  ['The Hobbit', ['J.R.R. Tolkien'], 'Fantasy', 13.99, 50, 'Bilbo Baggins joins a quest to reclaim a dwarven kingdom.'],
  ['A Wizard of Earthsea', ['Ursula K. Le Guin'], 'Fantasy', 11.25, 26, 'A young wizard unleashes a shadow he must hunt down.'],
  ['The Name of the Wind', ['Patrick Rothfuss'], 'Fantasy', 15.99, 33, 'A legendary figure tells the story of his own life.'],
  ['American Gods', ['Neil Gaiman'], 'Fantasy', 14.25, 24, 'Old gods and new gods clash across America.'],
  ['And Then There Were None', ['Agatha Christie'], 'Mystery', 10.99, 45, 'Ten strangers on an island, and a killer among them.'],
  ['The Hound of the Baskervilles', ['Arthur Conan Doyle'], 'Mystery', 8.99, 38, 'Sherlock Holmes investigates a spectral hound.'],
  ['Gone Girl', ['Gillian Flynn'], 'Mystery', 13.75, 29, 'A marriage unravels after a wife disappears.'],
  ['Sapiens', ['Yuval Noah Harari'], 'Non-Fiction', 17.99, 48, 'A brief history of humankind.'],
  ['Thinking, Fast and Slow', ['Daniel Kahneman'], 'Non-Fiction', 16.5, 31, 'How two systems of thought shape our judgements.'],
  ['Educated', ['Tara Westover'], 'Non-Fiction', 15.25, 27, 'A memoir about growing up off the grid and finding school.'],
  ['Guns, Germs, and Steel', ['Jared Diamond'], 'History', 16.99, 21, 'Why some societies came to dominate others.'],
  ['The Rise and Fall of the Third Reich', ['William L. Shirer'], 'History', 19.99, 12, 'A landmark narrative history of Nazi Germany.'],
  ['Clean Code', ['Robert C. Martin'], 'Technology', 34.99, 40, 'A handbook of agile software craftsmanship.'],
  ['The Pragmatic Programmer', ['Andrew Hunt', 'David Thomas'], 'Technology', 39.99, 36, 'Practical advice for working programmers.'],
  ['Designing Data-Intensive Applications', ['Martin Kleppmann'], 'Technology', 44.99, 25, 'The big ideas behind reliable, scalable systems.'],
  ['Introduction to Algorithms', ['Thomas H. Cormen', 'Charles E. Leiserson', 'Ronald L. Rivest', 'Clifford Stein'], 'Technology', 69.99, 14, 'The standard university textbook on algorithms.'],
  ['Steve Jobs', ['Walter Isaacson'], 'Biography', 18.99, 23, 'The authorized biography of Apple\'s co-founder.'],
  ['Long Walk to Freedom', ['Nelson Mandela'], 'Biography', 16.25, 19, 'The autobiography of Nelson Mandela.'],
];

const COMMENTS = [
  'Could not put it down.', 'Well written and thought provoking.', 'Arrived quickly and in great condition.',
  'A classic for a reason.', 'Good, but slower in the middle.', 'Highly recommended to anyone curious about the topic.',
];

// Small deterministic random generator so the demo data is reproducible.
let seedState = 42;
const rnd = () => (seedState = (seedState * 1664525 + 1013904223) % 4294967296) / 4294967296;
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];

async function seed() {
  await pool.query('TRUNCATE users, categories, authors, books, book_authors, orders, order_items, reviews, refresh_tokens, notifications, jobs RESTART IDENTITY CASCADE');

  // Users: 1 admin, 1 staff, 1 demo customer + 12 more customers
  const hash = (p) => bcrypt.hash(p, 10);
  const users = [
    ['Alice Admin', 'admin@bookstore.test', 'Admin@1234', 'admin'],
    ['Sam Staff', 'staff@bookstore.test', 'Staff@1234', 'staff'],
    ['Una User', 'user@bookstore.test', 'User@1234', 'customer'],
  ];
  const names = ['Omar Hassan', 'Laila Mostafa', 'Youssef Adel', 'Mariam Samir', 'Karim Nabil', 'Nour Ibrahim', 'Hana Tarek', 'Ali Fathy', 'Salma Reda', 'Mostafa Emad', 'Dina Khaled', 'Tamer Wael'];
  names.forEach((n, i) => users.push([n, `reader${i + 1}@bookstore.test`, 'Reader@1234', 'customer']));
  const customerIds = [];
  for (const [name, email, pw, role] of users) {
    const { rows } = await pool.query('INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id', [name, email, await hash(pw), role]);
    if (role === 'customer') customerIds.push(rows[0].id);
  }

  const categoryId = {};
  for (const c of CATEGORIES) categoryId[c] = (await pool.query('INSERT INTO categories (name) VALUES ($1) RETURNING id', [c])).rows[0].id;

  const authorId = {};
  const bookIds = [];
  const prices = {};
  for (let i = 0; i < BOOKS.length; i++) {
    const [title, authors, cat, price, stock, description] = BOOKS[i];
    const isbn = `978${String(1000000000 + i * 7919).padStart(10, '0')}`;
    const { rows } = await pool.query(
      'INSERT INTO books (title, isbn, description, price, stock, category_id) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id',
      [title, isbn, description, price, stock, categoryId[cat]]
    );
    bookIds.push(rows[0].id);
    prices[rows[0].id] = price;
    for (const a of authors) {
      if (!authorId[a]) authorId[a] = (await pool.query('INSERT INTO authors (name) VALUES ($1) RETURNING id', [a])).rows[0].id;
      await pool.query('INSERT INTO book_authors (book_id, author_id) VALUES ($1, $2)', [rows[0].id, authorId[a]]);
    }
  }

  // 60 orders spread over the last 30 days (for the dashboard charts)
  const statusPool = ['delivered', 'delivered', 'delivered', 'delivered', 'delivered', 'shipped', 'shipped', 'processing', 'processing', 'pending', 'cancelled'];
  for (let i = 0; i < 60; i++) {
    const items = [...new Set([pick(bookIds), pick(bookIds), pick(bookIds)])].slice(0, 1 + Math.floor(rnd() * 3));
    const lines = items.map((id) => ({ id, qty: 1 + Math.floor(rnd() * 2) }));
    const total = lines.reduce((s, l) => s + Math.round(prices[l.id] * 100) * l.qty, 0) / 100;
    const daysAgo = Math.floor(rnd() * 30);
    const { rows } = await pool.query(
      `INSERT INTO orders (user_id, status, total, shipping_address, created_at, updated_at)
       VALUES ($1, $2, $3, $4, now() - ($5 || ' days')::interval - ($6 || ' hours')::interval, now())
       RETURNING id`,
      [pick(customerIds), pick(statusPool), total, `${10 + i} Nile Street, Cairo, Egypt`, String(daysAgo), String(Math.floor(rnd() * 12))]
    );
    for (const l of lines) {
      await pool.query('INSERT INTO order_items (order_id, book_id, quantity, unit_price) VALUES ($1, $2, $3, $4)', [rows[0].id, l.id, l.qty, prices[l.id]]);
    }
  }

  // Reviews: unique (book, user) pairs
  const used = new Set();
  for (let i = 0; i < 45; i++) {
    const book = pick(bookIds);
    const user = pick(customerIds);
    if (used.has(`${book}-${user}`)) continue;
    used.add(`${book}-${user}`);
    await pool.query('INSERT INTO reviews (book_id, user_id, rating, comment) VALUES ($1, $2, $3, $4)', [book, user, 3 + Math.floor(rnd() * 3), pick(COMMENTS)]);
  }

  console.log('Seed complete.\nDemo accounts:\n  admin@bookstore.test / Admin@1234\n  staff@bookstore.test / Staff@1234\n  user@bookstore.test  / User@1234');
}

seed().then(() => pool.end()).catch((e) => { console.error(e); process.exit(1); });

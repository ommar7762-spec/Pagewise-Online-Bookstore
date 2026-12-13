// Tests run against TEST_DATABASE_URL only (never DATABASE_URL) because every test file wipes the tables.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/bookstore_test';
process.env.DB_SSL = 'false';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-test-access-secret';
process.env.FRONTEND_URL = 'http://localhost:5173';
process.env.BCRYPT_ROUNDS = '4';
process.env.RATE_LIMIT_MAX = '100000';
process.env.AUTH_RATE_LIMIT_MAX = '100000';
delete process.env.CLOUDINARY_URL;

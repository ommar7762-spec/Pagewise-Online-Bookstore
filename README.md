# Pagewise - Online Bookstore

Full-stack web application for the Level 3 Web Programming Capstone: React SPA + Node.js/Express REST API + PostgreSQL.

| | |
|---|---|
| **Live frontend** | `https://YOUR-APP.vercel.app` *(replace)* |
| **Live API** | `https://YOUR-API.onrender.com` *(replace)* |
| **Health check** | `https://YOUR-API.onrender.com/api/health` |
| **API docs** | [`docs/openapi.yaml`](docs/openapi.yaml) (open in https://editor.swagger.io) |

## Test credentials (created by `npm run seed`)

| Role | Email | Password |
|---|---|---|
| Admin | `admin@bookstore.test` | `Admin@1234` |
| Staff | `staff@bookstore.test` | `Staff@1234` |
| Customer | `user@bookstore.test` | `User@1234` |

## Features

- Catalogue with server-side pagination, search (title/author/ISBN), filters (category, price, stock) and sorting
- Cart, checkout and order history; transactional ordering with stock locking and automatic rollback
- Three roles (admin, staff, customer) enforced in backend middleware; JWT access token + rotating refresh token
- **Advanced workflows:** (1) real-time notifications over WebSockets, (2) background job queue (order-confirmation emails, daily sales report), (3) cloud image upload (Cloudinary)
- Admin dashboard with charts, orders screen with filters/pagination, book CRUD, user role management
- Responsive (1440 / 768 / 375 px) and keyboard accessible

## Architecture

```mermaid
flowchart LR
  B[Browser<br/>React SPA] -->|HTTPS REST + WebSocket| API[Express API<br/>Render]
  B -.->|static files| V[Vercel]
  API -->|SQL over TLS| DB[(PostgreSQL<br/>Neon)]
  API --> C[Cloudinary]
  API --> M[SMTP]
  GH[GitHub Actions] -->|deploy hooks after tests pass| API
  GH --> V
```

```
backend/   Express API (src/routes, src/services, src/middleware), SQL migrations, seed script, Jest tests
frontend/  React + Vite app (src/pages, src/components), Vitest tests
docs/      SRS.md, ERD.md / ERD.svg, openapi.yaml, Wireframes.pdf, Technical_Report.pdf
.github/   CI/CD workflow
```

## Run locally

Requirements: Node.js 20+, PostgreSQL 14+ (or a free Neon database).

```bash
# 1. database (skip if you use Neon)
docker run --name bookstore-db -e POSTGRES_PASSWORD=postgres -p 5432:5432 -d postgres:16
docker exec bookstore-db psql -U postgres -c "CREATE DATABASE bookstore" -c "CREATE DATABASE bookstore_test"

# 2. backend
cd backend
cp .env.example .env          # then edit JWT_ACCESS_SECRET
npm install
npm run migrate
npm run seed
npm run dev                   # http://localhost:4000/api/health

# 3. frontend (new terminal)
cd frontend
cp .env.example .env          # VITE_API_URL=http://localhost:4000
npm install
npm run dev                   # http://localhost:5173
```

After the first `npm install` commit the generated `package-lock.json` files, and you may switch `npm install` to `npm ci` in the workflow.

## Tests

```bash
cd backend  && TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5432/bookstore_test npm test   # 36 tests
cd frontend && npm test                                                                                 # 11 tests
```

The backend tests wipe their database on every file, so they only use `TEST_DATABASE_URL` and never `DATABASE_URL`.

## Deployment (step by step)

1. **Database - Neon:** create a project, copy the connection string (it ends with `?sslmode=require`).
2. **Images - Cloudinary:** create a free account, copy the `CLOUDINARY_URL` from the dashboard.
3. **Backend - Render:** New > Blueprint > select this repo (uses `render.yaml`). Set `DATABASE_URL`, `FRONTEND_URL` (your Vercel URL, no trailing slash), `CLOUDINARY_URL`, optional `SMTP_*`. `JWT_ACCESS_SECRET` is generated automatically. The start command applies migrations automatically. Copy the service's **Deploy Hook URL** (Settings).
4. **Seed demo data once**, from your computer: `cd backend && DATABASE_URL="<neon url>" DB_SSL=true npm run seed` (this wipes the tables).
5. **Frontend - Vercel:** import the repo, set *Root Directory* = `frontend`, add `VITE_API_URL` = your Render URL. Create a **Deploy Hook** (Settings > Git).
6. **CI/CD - GitHub:** add the repository secrets `RENDER_DEPLOY_HOOK_URL` and `VERCEL_DEPLOY_HOOK_URL`. Disable "auto-deploy on push" in both hosts so that deployments only happen through the workflow, after the tests pass.
7. Add your instructor as a collaborator on the repository and verify the three demo logins on the live site.

## Security summary

Parameterised SQL only - Zod validation and HTML stripping on all input - bcrypt hashes - refresh-token rotation with reuse detection - helmet headers - CORS allow-list - rate limiting (stricter on login/register) - secrets only in environment variables. Details in `docs/Technical_Report.pdf`.

# Software Requirements Specification - Pagewise Online Bookstore

Course: Web Engineering & Architecture, Level 3 | Milestone M1

## 1. Purpose and scope
Pagewise is a multi-user online bookstore. Customers browse and search a catalogue, review books and place
orders. Staff fulfil orders and maintain the catalogue. Administrators manage users and see sales analytics.
The system is a single-page web application (React) talking to a REST API (Node.js/Express) backed by PostgreSQL.

## 2. Users and roles
| Role | Description | Key permissions |
|---|---|---|
| Visitor | not logged in | browse catalogue, read reviews, register, log in |
| Customer | registered user | everything a visitor can + place orders, view own orders, write reviews, receive notifications |
| Staff | bookstore employee | customer rights + manage books/authors/categories, view all orders, change order status, dashboard |
| Admin | system owner | staff rights + list users, change user roles, daily sales report |

Roles are enforced in backend middleware; the frontend only hides links for convenience.

## 3. Functional requirements
**Accounts and security**
- FR-1 A visitor can register with name, email and password (min 8 chars, letter + number). New accounts are always customers.
- FR-2 A user can log in and log out. Sessions use a short-lived JWT access token and a rotating refresh token.
- FR-3 An admin can change another user's role.

**Catalogue**
- FR-4 Anyone can list books with server-side pagination, text search (title/author/ISBN), filtering (category, price range, in-stock) and sorting.
- FR-5 Anyone can view a book's details, average rating and reviews.
- FR-6 Staff can create, edit and delete books, assign several authors and upload a cover image to cloud storage.
- FR-7 A logged-in user can review a book once (rating 1-5 and optional comment).

**Orders**
- FR-8 A customer can place an order from the cart. The server recomputes the total and rejects the order if stock is insufficient; stock is decremented atomically.
- FR-9 A customer can list and view their own orders; staff can list, search and filter all orders.
- FR-10 Staff can move an order through `pending -> processing -> shipped -> delivered` or cancel it (cancelling restores stock).

**Advanced workflows**
- FR-11 *Real-time notifications (WebSockets):* customers are notified instantly when an order is received or its status changes; staff are notified of new orders.
- FR-12 *Background jobs:* an order-confirmation email is queued when an order is placed; a daily sales report is generated and sent to admins. Failed jobs are retried up to 3 times.
- FR-13 *Cloud file storage:* book cover images are uploaded to Cloudinary.

**Administration**
- FR-14 Staff and admins see a dashboard with totals, revenue for the last 30 days, orders per status and best-selling books.

## 4. Non-functional requirements
- NFR-1 **Security:** OWASP Top 10 mitigations - parameterised SQL, input validation and HTML stripping, bcrypt password hashing, strict CORS allow-list, security headers (helmet), rate limiting, no secrets in Git.
- NFR-2 **Performance:** indexes on frequently filtered columns; list endpoints are paginated (max 50 rows).
- NFR-3 **Accessibility:** WCAG 2.1 AA - labelled controls, keyboard navigation, visible focus, 4.5:1 text contrast.
- NFR-4 **Responsiveness:** usable at 1440, 768 and 375 px widths.
- NFR-5 **Availability:** HTTPS everywhere, `/api/health` endpoint, automated deployment on push to `main`.
- NFR-6 **Maintainability:** migrations, seed script, at least 15 automated tests, CI on every push/PR.

## 5. Constraints and assumptions
- Payments are out of scope: an order is a purchase request fulfilled by staff (the specification lists payment gateways only as an optional integration).
- Prices are in US dollars. One shipping address per order.
- Email is sent through SMTP when configured; otherwise the message is only logged.

## 6. Use cases (summary)
| ID | Use case | Actor | Main flow |
|---|---|---|---|
| UC-1 | Place an order | Customer | add books to cart -> checkout -> enter address -> server validates stock -> order created -> notification + email job |
| UC-2 | Fulfil an order | Staff | open orders list -> filter `pending` -> change status -> customer notified live |
| UC-3 | Add a book | Staff | open Books -> Add book -> fill form -> save -> upload cover |
| UC-4 | Review a sales trend | Admin | open Dashboard -> read revenue chart and best sellers |
| UC-5 | Promote a user | Admin | open Users -> change role of a customer to staff |

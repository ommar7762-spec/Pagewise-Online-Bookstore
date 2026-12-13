# Entity-Relationship Diagram

The same diagram is drawn in `ERD.svg` and in the PDF report.

```mermaid
erDiagram
    USERS ||--o{ ORDERS : places
    USERS ||--o{ REVIEWS : writes
    USERS ||--o{ REFRESH_TOKENS : owns
    USERS ||--o{ NOTIFICATIONS : receives
    CATEGORIES ||--o{ BOOKS : groups
    BOOKS ||--o{ BOOK_AUTHORS : has
    AUTHORS ||--o{ BOOK_AUTHORS : writes
    BOOKS ||--o{ ORDER_ITEMS : "sold as"
    ORDERS ||--|{ ORDER_ITEMS : contains
    BOOKS ||--o{ REVIEWS : receives

    USERS {
        int id PK
        string name
        string email UK
        string password_hash
        string role "admin|staff|customer"
        timestamptz created_at
    }
    CATEGORIES {
        int id PK
        string name UK
    }
    AUTHORS {
        int id PK
        string name
    }
    BOOKS {
        int id PK
        string title
        string isbn UK
        text description
        numeric price
        int stock
        text cover_url
        int category_id FK
    }
    BOOK_AUTHORS {
        int book_id PK,FK
        int author_id PK,FK
    }
    ORDERS {
        int id PK
        int user_id FK
        string status
        numeric total
        text shipping_address
        timestamptz created_at
    }
    ORDER_ITEMS {
        int id PK
        int order_id FK
        int book_id FK
        int quantity
        numeric unit_price
    }
    REVIEWS {
        int id PK
        int book_id FK
        int user_id FK
        int rating
        text comment
    }
    REFRESH_TOKENS {
        int id PK
        int user_id FK
        string token_hash UK
        string family_id
        boolean revoked
        timestamptz expires_at
    }
    NOTIFICATIONS {
        int id PK
        int user_id FK
        text message
        boolean is_read
    }
    JOBS {
        int id PK
        string type
        string payload
        string status
        int attempts
        timestamptz run_at
    }
```

## Relationships

| Relationship | Type | Enforced by |
|---|---|---|
| category -> books | one-to-many | `books.category_id` FK, `ON DELETE RESTRICT` |
| books <-> authors | **many-to-many** | join table `book_authors`, composite PK, cascade delete |
| user -> orders | one-to-many | `orders.user_id` FK, `ON DELETE RESTRICT` |
| order -> order_items | one-to-many | `order_items.order_id` FK, `ON DELETE CASCADE` |
| book -> order_items | one-to-many | `order_items.book_id` FK, `ON DELETE RESTRICT` (sold books cannot be deleted) |
| books <-> users (reviews) | **many-to-many** with attributes | `reviews` table, `UNIQUE (book_id, user_id)` |
| user -> refresh_tokens / notifications | one-to-many | FK, `ON DELETE CASCADE` |

`jobs` is the background-job queue table and has no foreign keys by design.
The schema is in 3rd normal form: prices are copied to `order_items.unit_price` on purpose, so that
later price changes do not rewrite order history.

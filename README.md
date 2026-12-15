# ShopEase — Your Shopping, Made Easier

Full Stack E-commerce Web Application (MVP) — **AI Tech Gen Internship**

ShopEase is a responsive e-commerce MVP where customers can browse a product catalogue, search and filter products, view product details, register and sign in with secure server-managed sessions, manage a persistent MongoDB shopping cart, place orders with Cash on Delivery or a clearly labelled simulated demo payment, and review their order history.

---

## Technology Stack

- **Frontend:** HTML5, CSS3, Vanilla JavaScript (no frameworks)
- **Backend:** Node.js, Express.js
- **Database:** MongoDB, Mongoose
- **Authentication & Security:**
  - `bcryptjs` password hashing
  - `express-session` + `connect-mongo` (persistent MongoDB session store, HTTP-only cookies)
  - Synchronizer CSRF token protection (`x-csrf-token`)
  - `helmet` security headers, `express-rate-limit` on auth endpoints, and NoSQL injection sanitization

---

## Project Structure

```text
ATG_ShopEase/
├── frontend/
│   ├── index.html
│   ├── products.html
│   ├── product-details.html
│   ├── cart.html
│   ├── login.html
│   ├── register.html
│   ├── checkout.html
│   ├── orders.html
│   ├── account.html
│   ├── css/                  # Design tokens, base styles, layout, page styles
│   ├── js/                   # api.js, storage.js, layout.js, and per-page scripts
│   └── images/products/      # Local SVG product illustrations
├── backend/
│   ├── config/db.js          # MongoDB connection helper
│   ├── controllers/          # auth, product, cart, order controllers
│   ├── middleware/           # auth, csrf, rateLimiters, errorHandler
│   ├── models/               # User, Product, Cart, Order Mongoose schemas
│   ├── routes/               # Express API routers
│   ├── services/             # Order creation & stock consistency logic
│   ├── seed/                 # 28 demo products across 6 categories
│   ├── utils/                # Validators, shipping rules, input sanitization
│   ├── app.js                # Express app configuration
│   └── server.js             # Server entry point
├── tests/
│   └── api.test.js           # Automated API & security integration tests
├── .env.example              # Environment variable template
├── .gitignore
└── package.json
```

---

## Setup & Installation

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Copy `.env.example` to `.env` and fill in your values:
```bash
cp .env.example .env
```

Required variables in `.env`:
- `PORT` — Port for the Express server (default: `5000`)
- `NODE_ENV` — `development` or `production`
- `MONGODB_URI` — Your local MongoDB URI (e.g. `mongodb://127.0.0.1:27017/shopease`) or MongoDB Atlas connection string
- `SESSION_SECRET` — A strong random string (at least 16–32 characters) for signing session cookies

### 3. Seed the demo catalogue
Populate MongoDB with 28 demo products across 6 categories (`Electronics`, `Fashion`, `Home & Living`, `Accessories`, `Beauty`, `Sports`):
```bash
npm run seed
```

### 4. Run the application
```bash
npm start
```
For auto-restart during development:
```bash
npm run dev
```
Then open `http://localhost:5000` in your browser. Express serves both the static `frontend/` pages and the `/api/*` endpoints from the same origin.

---

## API Overview

| Method | Endpoint | Purpose | Access |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Server health check | Public |
| `GET` | `/api/auth/csrf-token` | Issue session CSRF token | Public |
| `POST` | `/api/auth/register` | Create customer account | Public |
| `POST` | `/api/auth/login` | Sign in & start session | Public |
| `POST` | `/api/auth/logout` | Destroy session | Authenticated |
| `GET` | `/api/auth/me` | Get current signed-in user | Authenticated |
| `GET` | `/api/products` | List, search, filter, sort, paginate | Public |
| `GET` | `/api/products/:id` | Get product details & related items | Public |
| `GET` | `/api/categories` | List categories with product counts | Public |
| `GET` | `/api/cart` | Get cart with server-calculated totals | Authenticated |
| `POST` | `/api/cart/items` | Add item to cart | Authenticated |
| `PATCH` | `/api/cart/items/:productId` | Update item quantity | Authenticated |
| `DELETE` | `/api/cart/items/:productId` | Remove item from cart | Authenticated |
| `POST` | `/api/orders` | Create order from cart (server-validated) | Authenticated |
| `GET` | `/api/orders` | List current user's orders | Authenticated |
| `GET` | `/api/orders/:id` | Get one of current user's orders | Authenticated |

---

## Running Tests

Run the automated integration & security test suite (uses `mongodb-memory-server` so it does not touch your `.env` database):
```bash
npm test
```

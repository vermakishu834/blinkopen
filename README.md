# BlinkOpen

**A demo quick-commerce grocery store ("groceries in about 10 minutes") built as a full-stack, security-first portfolio project.**

> ⚠️ **Demo project for portfolio purposes. Not a real store. No real orders or payments.**
> It uses its own original name, logo and colours, generic product names and placeholder illustrations. It is not affiliated with any real company.

| | |
|---|---|
| **Live demo** | **https://blinkopen.vercel.app** _(website is live; the API and database are being connected, so products do not load yet)_ |
| **API health check** | https://blinkopen.vercel.app/api/health |
| **Demo login** | `user@blinkopen.test` / `Demo@1234` (a normal customer; the admin login is private, ask me for it) |

## Screenshots

_Add your own screenshots to `docs/screenshots/` and replace these lines (use the exact file names, then the images show up here):_

| Home | Cart drawer | Checkout |
|---|---|---|
| `![Home](docs/screenshots/home.png)` | `![Cart](docs/screenshots/cart.png)` | `![Checkout](docs/screenshots/checkout.png)` |

| Order tracking | Admin: products | Mobile view |
|---|---|---|
| `![Tracking](docs/screenshots/tracking.png)` | `![Admin](docs/screenshots/admin.png)` | `![Mobile](docs/screenshots/mobile.png)` |

## The problem

Quick-commerce apps look simple, but they hide hard problems: **money is involved, stock is limited, and every request comes from a browser the user controls.** A shop that trusts the browser can be tricked into selling a ₹100 item for ₹1, selling the last item twice, or showing one customer another customer's order.

BlinkOpen is my answer to the question *"how do I build a shop where those attacks fail by design, and prove it with tests?"* The security work was built in from the first commit and is documented in [SECURITY.md](SECURITY.md).

## Features

**Shopping**
- Delivery pincode check ("Delivery in 13 mins"), search, 6 category pages, offer banners, bestseller rows
- Product cards with price, MRP, discount %, "Only 3 left" and an **ADD** button that becomes a **− / +** stepper
- Slide-in cart drawer with item total, delivery fee (free from ₹199), handling fee, savings and a "add ₹X more for free delivery" nudge
- Loading skeletons, empty states, error states with Retry, toast notifications, mobile "View cart" bar

**Accounts and orders**
- Sign up / log in (email + password), saved addresses, delivery slots
- Checkout with a fake **"Pay (Demo)"** button (no card or UPI data is ever collected)
- Order confirmation, **simulated live tracking** (Placed → Packing → Out for delivery → Delivered) with a countdown, and order history

**Admin panel** (admin role only)
- Add / edit / delete products, upload product images, update stock
- See every customer's orders and change their status (cancelling returns the stock)

**Seed data:** 6 categories, 80 dummy products, a demo customer and a demo admin.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS 4, React Router 7, Zustand |
| Backend | Node.js, Express 4, Mongoose (MongoDB) |
| Auth | JWT in httpOnly cookies, refresh-token rotation, bcrypt (cost 12) |
| Validation / safety | zod, helmet, express-rate-limit, express-mongo-sanitize, sanitize-html, multer + file-type |
| Testing | Vitest, supertest, mongodb-memory-server (**282 tests**) |
| Hosting (free tier) | Vercel (website + API as a serverless function), MongoDB Atlas (database) |

I would pick the same stack again, with one change: **plain JavaScript** was a deliberate choice to focus on security and architecture. A natural next step is TypeScript.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    SPA["React app (Vite, Tailwind, Zustand)"]
  end
  subgraph Vercel["Vercel (one site)"]
    STATIC["Static files + security headers (strict CSP)"]
    API["Express API as a serverless function"]
    GUARDS["helmet, CORS, rate limits, zod, sanitizers, auth + role checks"]
  end
  DB[("MongoDB Atlas")]

  SPA -->|"page and assets"| STATIC
  SPA -->|"same-origin /api calls with httpOnly cookies"| API
  API --- GUARDS
  API --> DB
```

The website and the API share **one origin**. That is what lets the login cookies be `SameSite=Strict`, the strictest setting. Because serverless hosting can run several copies of the API, login-attempt counters live in MongoDB, so all copies share one limit.

### What happens when you press "Pay (Demo)"

```mermaid
sequenceDiagram
  participant B as Browser
  participant S as API
  participant D as MongoDB
  B->>S: POST /api/orders with only addressId and slot
  S->>D: Is this address mine and deliverable?
  S->>D: Claim my cart (delete and return in one step)
  S->>D: Read CURRENT prices and stock
  S->>D: Take stock atomically (only if enough is left)
  S->>D: Save the order as a price snapshot
  S-->>B: 201 with server-calculated totals
  Note over B,S: The browser never sends a price, so there is no price to tamper with
```

### Data model

```mermaid
erDiagram
  USER ||--o{ ORDER : places
  USER ||--o{ ADDRESS : saves
  USER ||--o| CART : has
  USER ||--o{ REFRESH_TOKEN : owns
  CATEGORY ||--o{ PRODUCT : contains
  CART }o--o{ PRODUCT : "ids and quantities only"
  ORDER }o--o{ PRODUCT : "price snapshot"
```

## Security highlights

Every row is covered by automated tests. Full explanations (what the attack is, in plain words, where the defence lives, and which test proves it) are in **[SECURITY.md](SECURITY.md)**.

| Area | What it stops |
|---|---|
| bcrypt (cost 12), min 8 chars, 72-byte limit | Leaked database → readable passwords |
| httpOnly + SameSite=Strict + Secure cookies, 15-min access + rotating 7-day refresh tokens | Token theft by XSS, CSRF, stolen sessions |
| Rate limits (login/signup per IP, failed logins per email, refresh, whole API) | Brute force and request floods |
| Same error for wrong email / wrong password, same timing | Account discovery |
| Admin role checked on the server for every admin route, scanned by a test | Privilege escalation |
| Every query filtered by the logged-in user's id | IDOR (reading other people's orders, carts, addresses) |
| **Server recalculates every price and total** | Price tampering |
| **Atomic stock decrement** + claimed cart | Overselling the last item, double-click double orders |
| zod on every input, mongo-sanitize, escaped search regex, strict schemas | NoSQL injection, ReDoS, mass assignment |
| HTML stripped from stored text, no `innerHTML` (enforced by a test) | Stored XSS |
| helmet + CSP, strict CORS, 10kb body limit, secure uploads (real file type, random names) | Clickjacking, cross-site calls, huge payloads, disguised files |
| Fail-safe config, secret validation, security logging with an admin audit trail | Misconfiguration, no trace after an incident |
| Strict CSP on the frontend (no inline scripts), verified in a real browser | Script injection on the site itself |

**How I checked my own work:** I ran a full security review against the OWASP Top 10 (findings and fixes are in SECURITY.md), and I deliberately broke the admin guard to confirm 13 tests turn red.

## Project structure

```
blinkopen/
├── client/                  React app (Vite)
│   ├── src/api/             the ONLY place that talks to the server (auto token refresh)
│   ├── src/store/           Zustand stores: auth, cart, toast, location
│   ├── src/components/      UI pieces (cards, cart drawer, header, admin form...)
│   ├── src/pages/           Home, Category, Search, Checkout, Tracking, Orders, Admin...
│   └── tests/              client tests
├── server/
│   ├── src/config/          env validation, cookies, constants (business rules)
│   ├── src/models/          User, Product, Category, Cart, Order, Address, RefreshToken
│   ├── src/middleware/      auth, admin check, validation, rate limits, upload, errors
│   ├── src/services/        pricing (the ONLY money maths), checkout, order status
│   ├── src/controllers/ routes/ validators/
│   ├── src/seed/            80 products + demo accounts
│   └── tests/               218 server tests (incl. tests/security.test.js)
├── api/index.js             Vercel entry point (loads server/src/vercel.js)
├── vercel.json              build settings, /api routing, security headers
├── SECURITY.md              every protection, the attack, the test
├── DEPLOYMENT.md            step-by-step free deployment
└── CLAUDE.md                project notes and conventions
```

## Run it locally

You need **Node.js 20+** and **MongoDB** running locally (or a free Atlas cluster).

```bash
# 1. API
cd server
npm install
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
#    then put two different random secrets in .env:
#    node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
npm run seed                # 80 products + demo accounts (wipes the database first!)
npm run dev                 # http://localhost:5000

# 2. Website (second terminal)
cd client
npm install
npm run dev                 # http://localhost:5173
```

Open http://localhost:5173. The dev server forwards `/api` to the API, so the browser sees one origin, just like in production.

**Demo accounts (local only):** customer `user@blinkopen.test` / `Demo@1234`, admin `admin@blinkopen.test` / `Admin@1234`.
The seed script refuses to put these public passwords on any non-local database.

### Environment variables (`server/.env`)

| Variable | Meaning |
|---|---|
| `NODE_ENV` | `development` locally, `production` on the server (if unset, production is assumed) |
| `MONGO_URI` | MongoDB connection string |
| `CLIENT_URL` | Exact URL of the website (CORS allows only this) |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Two **different** random secrets (48+ characters in production) |
| `TRUST_PROXY` | Number of proxies in front of the API (1 on Vercel) |
| `RATE_LIMIT_STORE` | `memory` locally, `mongo` on serverless hosting (counters shared by all copies) |
| `RATE_LIMIT_GLOBAL` | Max API requests per IP per 15 min (default 600) |
| `UPLOAD_DIR` | Where product images are saved (default `uploads`) |

### Tests

```bash
cd server && npm test                 # 218 tests (in-memory MongoDB, nothing touches your data)
cd server && npm run test:security    # just the security attack suite
cd client && npm test                 # 64 tests
npm audit                             # in each folder: 0 vulnerabilities
```

## API overview

`🌐` public · `🔒` logged in · `🛡️` admin

| Area | Endpoints |
|---|---|
| Auth | 🌐 `POST /api/auth/signup`, `login`, `refresh`, `logout` · 🔒 `GET /api/auth/me` |
| Catalog | 🌐 `GET /api/categories`, `/api/products`, `/api/products/bestsellers`, `/api/products/:id`, `/api/delivery/check` |
| Cart | 🔒 `GET /api/cart`, `PUT /api/cart/items`, `DELETE /api/cart` |
| Addresses | 🔒 `GET/POST /api/addresses`, `PUT/DELETE /api/addresses/:id` |
| Orders | 🔒 `GET /api/orders/slots`, `POST /api/orders`, `GET /api/orders`, `GET /api/orders/:id` |
| Admin | 🛡️ `GET/POST /api/admin/products`, `PUT/DELETE /api/admin/products/:id`, `PATCH /api/admin/products/:id/stock`, `POST /api/admin/uploads`, `GET /api/admin/orders`, `PATCH /api/admin/orders/:id/status` |

## Deploy it (free)

Vercel + MongoDB Atlas, step by step: **[DEPLOYMENT.md](DEPLOYMENT.md)**.

## What I learned

_Edit this section in your own words before you publish: interviewers will ask about it. Here is what this project can honestly teach:_

- **Never trust the client.** The most important rule in e-commerce: prices, totals and stock are decided on the server, from the database. The checkout request carries only an address id and a slot.
- **Race conditions are real.** "Read the stock, then write it back" lets two buyers get the last item. One atomic database operation fixes it, and I wrote a test that fires both requests at once.
- **Authorization is not authentication.** Logging in proves who you are; every query still has to check what you may touch (IDOR), and the role check has to live on the server, in one place that cannot be forgotten.
- **Security needs tests that can fail.** I broke my own admin guard on purpose to confirm the tests caught it, and I wrote a test that scans every route so a future route cannot silently skip the login check.
- **Reviewing finds what testing doesn't.** My own audit found a rate-limit problem that would only appear behind a hosting proxy, and an insecure default environment. Both were invisible in local testing.
- **Deployment changes the threat model.** Cookies, proxies, cold starts, ephemeral disks and public demo passwords all behave differently in production.
- **Trade-offs are part of the job.** I documented what I accepted (for example, signup reveals registered emails) instead of pretending it was perfect.

## Known limitations

- Payments are simulated on purpose. Real payments would use a provider's hosted checkout and signed webhooks.
- No email verification or password reset.
- The first visit after a quiet period is a little slower, and product images uploaded through the admin panel are temporary on free hosting (see DEPLOYMENT.md).
- The full list, with reasons, is in [SECURITY.md](SECURITY.md#known-limitations-honest-list).

## License and disclaimer

Educational / portfolio use. All product names are generic and all images are original placeholder illustrations. No trademarks, logos, colours or photos of any real company are used.

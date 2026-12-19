# BlinkOpen

Demo quick-commerce grocery site (10-minute delivery style). **Portfolio/learning project, not a real store.** Owner: Nanhu (B.Sc. IT student) wants to LEARN: explain what/why in simple words after each step.

## Branding rules
- Original name, logo (SVG/text) and colors only. No real company logos, colors, fonts, wording or photos.
- Footer must show: "Demo project for portfolio purposes. Not a real store. No real orders or payments."
- No real payments or card/UPI data. Checkout = fake "Pay (Demo)" button.
- Generic product names, free placeholder images.

## Stack
- Client: React (Vite) + Tailwind + React Router + Zustand
- Server: Node + Express **4** (not 5: express-mongo-sanitize needs it) + Mongoose + MongoDB
- Auth: JWT (httpOnly cookies) + bcryptjs (cost 12), zod validation
- Tests: Vitest + supertest + mongodb-memory-server
- Plain JavaScript (no TypeScript). Ask before adding any big library.

## Security rules (built in from the start)
- bcrypt cost 12, min password 8. Same error for wrong email/password.
- Access token 15 min + refresh token 7 days (stored hashed, rotated, revoked on logout), both httpOnly + sameSite=strict cookies (`secure` in production). Never localStorage.
- Rate limit login/signup: 5 per 15 min per IP.
- Admin role checked on the SERVER for every admin route.
- IDOR: always filter by `req.user.id` from token, never body/URL.
- Server recalculates ALL prices/fees/totals from DB (`services/pricing.js` is the only place). Ignore client prices.
- Validate qty (positive int, max per item) and stock; decrement stock atomically (`findOneAndUpdate` with `stock >= qty`).
- zod on every body/param/query. express-mongo-sanitize + strict schemas; never pass raw req.body to queries.
- No dangerouslySetInnerHTML; sanitize stored text (sanitize-html).
- helmet + CSP, CORS only CLIENT_URL with credentials, 10kb body limit, uploads jpg/png/webp <2MB with real-type check and renamed files.
- No stack traces to client in production; log server-side.
- Secrets only in `.env` (gitignored); `.env.example` has dummy values.
- Deployment: website AND API are one Vercel project (API = serverless function), so cookies are same-origin (sameSite=strict works).

## Conventions
- Money stored as integer paise; format only in UI.
- Controllers thin, logic in services. `app.js` exports app (no listen) so tests can import it.
- Small, clear git commit after each step.

## Workflow
Build ONE step at a time -> explain -> how to run/test -> 2 interview Qs -> wait for "next". Final: OWASP Top 10 audit (severity-sorted list, wait for approval before fixing), then README + deployment guide.

## Steps / Progress
- [x] 0. Setup (git, CLAUDE.md, .gitignore, .env.example, skeleton)
- [x] 1. Backend foundation (Express, helmet/CSP, CORS, limits, sanitize, env validation, error handler, test setup)
- [x] 2. Models + seed script (80 products, demo user/admin)
- [x] 3. Auth (signup/login/refresh/logout/me, rate limits, tests)
- [x] 4. Catalog API + delivery check
- [x] 5. Pricing service + cart API + totals tests
- [x] 6. Addresses + checkout (server repricing, atomic stock, IDOR-safe orders, tests)
- [x] 7. Order tracking + my orders API
- [x] 8. Admin API (products, stock, secure upload, order status, tests)
- [x] 9. Frontend foundation
- [x] 10. Frontend shopping (home, categories, search, cart drawer)
- [x] 11. Frontend account flow (auth, checkout, tracking, my orders)
- [x] 12. Frontend admin panel
- [x] 13. Security test suite + SECURITY.md + npm audit
- [x] 14. Final OWASP Top 10 audit (all approved fixes done except M-5 which is step 15)
- [x] 15. README + deployment guide (Vercel, Render, Atlas) + M-5 frontend headers

## Notes (decisions made while building)
- Refresh token is an opaque random string (not a JWT); stored as HMAC-SHA256 hash keyed with JWT_REFRESH_SECRET. Rotated on every refresh; reuse of an old one revokes all of that user's tokens.
- Access JWT holds only the user id; role is read from the DB on each request (`middleware/auth.js`).
- Logout needs only the refresh cookie (works even if access token expired).
- Tests use mongodb-memory-server; give each test its own `X-Forwarded-For` IP (`freshIp()`) so rate limits don't interfere.
- Mongoose 9: hooks have no `next` callback. Express 4: async handlers must be wrapped (`wrap` in routes) so errors reach the error handler.
- Demo logins (seed): user@blinkopen.test / Demo@1234, admin@blinkopen.test / Admin@1234.
- Catalog is public read-only; search escapes regex chars (`escapeRegex` in catalogController). Fake delivery rule: pincode starting with 9 = not serviceable, else 8 + (digit sum mod 8) minutes. Products API returns paise; UI formats.
- Money rules live in `config/constants.js` (free delivery >= ₹199, delivery ₹25, handling ₹5, max 10 per item, 30 lines). `services/pricing.js` (`computeTotals`, `priceItems`) is the ONLY place totals are computed; checkout (step 6) must reuse `priceItems`. Cart PUT sets an absolute qty (0 = remove).
- Checkout (`services/checkout.js`): body is ONLY {addressId, slot}. Flow: validate address (owned + serviceable) -> atomically CLAIM cart (findOneAndDelete) -> priceItems -> per-line atomic decrement (filter stock>=qty AND price unchanged) -> create Order snapshot; on any failure restore stock + cart. Slots in `config/constants.js`. Owned-resource lookups always `{_id, user: req.user.id}` and return 404 (not 403).
- Order list/detail endpoints exist (step 6); step 7 adds derived live status + countdown.
- Order status is DERIVED from placedAt/etaAt (`services/orderStatus.js`: placed <15%, packing <50%, out_for_delivery <100%, delivered). `Order.statusLocked` = admin override (step 8 sets status + statusLocked=true). All order responses go through `presentOrder()` (adds `tracking` with steps + secondsRemaining + serverTime; hides statusLocked).
- Admin API (`routes/admin.js`): `router.use(requireAuth, requireAdmin)` guards everything; money in PAISE (frontend admin form converts ₹->paise). Product image must be `/uploads/<name>` or `/placeholders/<name>` (zod regex). Uploads: multer memory (2MB) + `file-type` magic-byte check (jpg/png/webp only) + random filename into `UPLOAD_DIR` (env, default `uploads`); served at `/uploads`. Admin text is sanitized in zod (`text()` helper) BEFORE slug creation. Cancelling an order restocks exactly once (atomic claim); cancelled is terminal; manual status sets `statusLocked`. Mongoose ValidationError -> 400.
- Known audit candidates: no global rate limit; no admin action logging; checkout not in a DB transaction; uploaded files orphaned when product deleted.
- Client: Vite 8 + React 19 + Tailwind 4 (`@theme` palette in `src/index.css`: brand teal + accent coral, system fonts) + react-router-dom 7 + zustand 5. Dev: Vite proxies `/api` and `/uploads` to :5000 so the browser sees ONE origin (SameSite=Strict cookies work); production must do the same with a Vercel rewrite (step 15). All server calls go through `src/api/client.js` (credentials include, one shared auto-refresh on 401, never for /auth/*). Stores: auth (user in memory only), toast, location (pincode in localStorage, non-sensitive), cart (stub until step 10). Route guards in `routes/guards.jsx` are UX only. Money from API is paise -> `formatPrice`. Client tests (`npm test` in /client) enforce no dangerouslySetInnerHTML/innerHTML and no tokens in web storage.
- Run both: `cd server && npm run dev` and `cd client && npm run dev`, open http://localhost:5173.
- Step 10 UI: cartStore keeps the SERVER's priced `cart` (UI never computes money) + an optimistic `qty` map for instant steppers; writes go through one ordered queue; only the last response (pending===0) is applied; errors toast + refetch. API client has a 15s timeout (so a hung call can't block the queue). Guests clicking ADD are redirected to /login (`useCartControls`). Login/Signup page (`AuthPage`) was pulled forward into step 10 so the cart can be tried; step 11 = checkout, confirmation, tracking, my orders. Hooks: `useApi`, `usePagedProducts`. Search text is rendered as React text only.
- Step 11 UI: Checkout page sends ONLY {addressId, slot}; shows server cart totals via `BillSummary`; fake "Pay (Demo)" with a clear no-real-payment notice (no card/UPI fields exist). Routes: /checkout, /order-confirmation/:id, /orders, /orders/:id (all ProtectedRoute). `useOrder` polls every 5s until delivered/cancelled; `Countdown` counts down from the server's `secondsRemaining` + `fetchedAt`. Address add/delete in checkout (edit UI not built; API supports PUT).
- Step 12 admin UI: `/admin` (AdminRoute, UX only) -> `AdminLayout` with nested `products` and `orders`. Admin types rupees; `utils/money.js` converts to exact paise (string parsing, no floats). Upload: client pre-checks type/size for UX, server re-checks (magic bytes). Cancelled orders' status select is disabled (server rule: terminal). Deleting a product leaves its uploaded image file on disk (known low issue for the audit).
- Step 13: `server/tests/security.test.js` (`npm run test:security`) = the 5 required attacks + route-coverage scanner (walks Express stack: every non-public route needs `requireAuth`, every /api/admin route needs requireAuth THEN requireAdmin, login/signup need a `*Limiter`) + token tests + production-mode tests. When adding a route: add it to the PUBLIC list in that test only if it is truly public. Cookie settings live in `config/cookies.js`. `SECURITY.md` documents every protection (attack, where, tested by) + known limitations + pre-deploy checklist. `npm audit` = 0 vulnerabilities (server + client). Mutation-checked: removing requireAdmin makes 13 tests fail.
- Step 14 audit fixes (see SECURITY.md table): env fail-safe (`NODE_ENV` default production; secrets validated), `TRUST_PROXY` + `RATE_LIMIT_GLOBAL` env settings, limiters in `middleware/rateLimiters.js` (`makeLimiter` factory: login IP 5, login email 10 failed, signup 5, refresh/logout 30, global 600), `utils/logger.js` (`logSecurity`, `audit(req, action)`; use `audit` for EVERY new admin write), `Cache-Control: no-store` on /api, password limit counted in BYTES, refresh grace window (`RefreshToken.rotatedAt`, 10s), `services/uploads.js` cleanup, `MAX_OPEN_ORDERS=5`. Client: `utils/ids.js` + `../` guard in `api/client.js`. Accepted risks: L-5, L-6, L-9. STILL TO DO in step 15: M-5 (vercel.json CSP/headers), set TRUST_PROXY=2 on Render, README.
- Tests: server 197, client 57. `server/tests/helpers/runEnv.js` starts a clean child process to test env.js behaviour.
- Step 15: `client/vercel.json` = rewrites (`/api/*`, `/uploads/*` -> Render, then SPA fallback LAST) + strict CSP and other headers (M-5). `YOUR-API-NAME` placeholder in it MUST be replaced at deploy (DEPLOYMENT.md step 6). Verified in headless Chrome: app renders under the CSP, inline script blocked (negative control). `client/tests/vercelConfig.test.js` guards the CSP. Seed safety (`seed/safety.js`): a non-local MONGO_URI needs `SEED_ADMIN_PASSWORD` (12+ chars) so the public demo admin password never lands on a live DB; the check runs before connecting. `CLIENT_URL` trailing slashes are stripped. Client fetch timeout is 60s (Render cold start). `engines.node >=20`. README.md and DEPLOYMENT.md written; screenshots and the "What I learned" section are for Nanhu to personalise. Tests: server 203, client 64.
- Project COMPLETE. Remaining work is the user's: deploy, add live links and screenshots to README.
- Product pictures: one emoji SVG per product, `client/public/placeholders/p-<slug>.svg`, made by `npm run images` (server) from `seed/productEmoji.js`. Files are committed. New seed product = add emoji, run `npm run images`, then `npm run seed` (wipes local DB). Tests: server 207, client 64.
- HOSTING CHANGED 2026-12-19: Render is NOT used (older notes mentioning Render/TRUST_PROXY=2/client/vercel.json are outdated). Root `vercel.json` + `api/index.js` -> `server/src/vercel.js` (cached Mongo connection, 503 if DB down), region bom1. Vercel env: TRUST_PROXY=1, RATE_LIMIT_STORE=mongo (`middleware/mongoRateStore.js`, login/signup/refresh counters shared between copies), UPLOAD_DIR=/tmp/uploads, NODEJS_HELPERS=0. Deploy from a clean `git archive` copy so `.env*` files are never uploaded. GitHub: vermakishu834/blinkopen (public, noreply commit email; keep it so). Pushes do not auto-deploy.
- `npm run setup:online` (server): hidden prompts, seeds Atlas, writes gitignored `server/.env.render`. NEVER read or print that file in chat. Windows PowerShell blocks `npm`, use `npm.cmd`. Nanhu finds long step lists overwhelming: give ONE small step at a time. Tests: server 218, client 64.
- LIVE 2026-12-19: https://blinkopen.vercel.app works end to end (14 live checks: browse, login, cart, checkout, tracking, refresh, admin guard, public admin password refused, login limit). To redeploy: commit, then `bash scripts/deploy.sh` (clean copy, retries). The API is bundled by `npm run build:api` (client/vite.api.config.js) because Vercel's runtime refuses require() of ES modules (sanitize-html). Atlas must be reached with `family: 4` (rejects IPv6) and needs `0.0.0.0/0` in its access list.
- Admin Users page: `/admin/users` + `GET /api/admin/users` (view only; returns only name, email, role, createdAt, orderCount). Tests use a per-worker UPLOAD_DIR (`tests/helpers/setup.js`). Tests: server 223, client 64.

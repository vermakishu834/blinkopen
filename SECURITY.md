# BlinkOpen Security Guide

This is a **demo portfolio project** (no real payments, no real customers), but it is built the way a real shop should be built. This document explains every protection in plain words:

- **The attack**: what a bad person would try.
- **The defence**: what the code does.
- **Where**: the file to read.
- **Tested by**: the test that proves it.

> **Run all security checks:** `cd server && npm run test:security` (the 5 attacks from the brief + route coverage + token + production-mode checks).
> **Run everything:** `npm test` in `server/` (218 tests) and in `client/` (64 tests).
> **Dependency check:** `npm audit` in both folders (0 vulnerabilities at the time of writing).

A one-line idea behind everything: **the browser is controlled by the user, so the server never trusts it.**

---

## 1. Authentication (proving who you are)

| # | Protection | The attack it stops (simple words) | Where | Tested by |
|---|---|---|---|---|
| 1.1 | **Passwords hashed with bcrypt, cost 12**, min 8 chars (max 72) | If the database leaks, attackers would read everyone's passwords. A hash can't be reversed, and cost 12 makes each guess slow (about a quarter of a second), so cracking millions of guesses is impractical. The limit is 72 **bytes** (not characters; emoji and accented letters count 2-4), because bcrypt silently ignores the rest. It also stops giant-password slowdowns. | `services/authService.js`, `validators/auth.js` | `auth.test.js` ("hashes the password with bcrypt cost 12", "rejects passwords shorter than 8"), `hardening.test.js` (72-byte limit) |
| 1.2 | **Tokens in httpOnly, SameSite=Strict, Secure cookies, never localStorage** | **XSS token theft**: if an attacker ever runs a script on the page, they can read localStorage and steal your login. JavaScript cannot read an httpOnly cookie at all. SameSite=Strict stops other websites from making your browser send the cookie (**CSRF**). Secure means HTTPS-only in production. | `config/cookies.js`; client never touches tokens | `auth.test.js` (cookie flags), `security.test.js` ("production-mode: Secure flag"), client `security.test.js` (no tokens in web storage) |
| 1.3 | **Short access token (15 min) + refresh token (7 days)** | A stolen access token is useful for at most 15 minutes. The long-lived refresh token is sent only to `/api/auth/*`, stored hashed (HMAC) in the DB, and can be revoked. | `utils/tokens.js`, `controllers/authController.js` | `auth.test.js` ("stores only a hash of the refresh token") |
| 1.4 | **Refresh-token rotation + reuse detection** | If an attacker steals a refresh token and uses it, the real user's next refresh would fail or vice versa. Each token works **once**; replaying an old one means theft, so **all** that user's sessions are revoked. | `authController.refresh` | `auth.test.js` ("rotates refresh tokens; reusing an old one revokes every session") |
| 1.5 | **Real logout** | With a plain JWT you cannot log out: the token is valid until it expires. Our logout revokes the refresh token in the database, so a copied cookie is useless. | `authController.logout` | `auth.test.js` ("logout invalidates the refresh token server-side") |
| 1.6 | **Rate limits**: login/signup 5 per 15 min per IP; **failed** logins 10 per 15 min per email (across all IPs); refresh/logout 30 per IP; whole API 600 per IP | **Brute force**: a script tries thousands of passwords. After 5 tries the IP gets `429`, even with the correct password. The per-email limit stops a botnet that spreads guesses over many IPs. The global limit stops request floods. *(Trade-off: someone can deliberately fail 10 logins to block one account for 15 minutes. That annoys but doesn't expose anything.)* | `middleware/rateLimiters.js` | `security.test.js` (REQUIRED 5 + route scan), `auth.test.js`, `proxyAndLimits.test.js` |
| 1.7 | **Same error for wrong email and wrong password** (and same *timing*) | **Account discovery**: attackers type emails to learn which have accounts. We always say "Invalid email or password", and still run a dummy bcrypt check for unknown emails so the response time doesn't give it away. | `authController.login`, `authService.verifyPassword` | `auth.test.js` ("IDENTICAL error for wrong email and wrong password") |
| 1.8 | **JWT algorithm pinned to HS256, signature + expiry checked** | **Forged tokens**: the classic trick is a token that says `alg: none` (no signature) or one signed with the attacker's own key. | `utils/tokens.js` | `auth.test.js` (forged token), `security.test.js` (expired, wrong secret, unknown user, refresh-as-access) |
| 1.10 | **Refresh race is not mistaken for theft** | Two browser tabs refreshing at the same instant would look like a stolen token and log the user out everywhere. A token rotated less than 10 seconds ago gets "ok" with **no new cookies** (the browser already has them), so an attacker replaying it gains nothing. Later reuse is still treated as theft. | `authController.refresh` | `auth.test.js` ("two tabs ... race", "after the grace window") |
| 1.9 | **Role read from the DB on every request, not stored in the token** | If an admin is demoted, an old token that still says "admin" would keep working. Ours loses access immediately. | `middleware/auth.js` | `admin.test.js` ("a demoted admin loses access immediately") |

## 2. Authorization (what you are allowed to do)

| # | Protection | The attack | Where | Tested by |
|---|---|---|---|---|
| 2.1 | **Admin role checked on the server for every admin route**, in one place: `router.use(requireAuth, requireAdmin)` | **Privilege escalation**: a normal user opens dev tools and calls `POST /api/admin/products` directly. Hiding the Admin button is only cosmetics. Because the check is one `router.use` at the top, a new admin route can't forget it. | `routes/admin.js`, `middleware/auth.js` | `security.test.js` (REQUIRED 2 + "every /api/admin route requires login THEN admin"), `admin.test.js` (all 8 routes, 401 and 403) |
| 2.2 | **IDOR prevention**: every query for orders, cart and addresses includes `{ user: req.user.id }` from the verified token, never from the body/URL | **IDOR (Insecure Direct Object Reference)**: change `/orders/123` to `/orders/124` and read a stranger's order. Our queries are `{_id, user: me}`, so other people's records simply don't match. We answer **404** (not 403), so we don't even confirm the record exists. | `controllers/orderController.js`, `cartController.js`, `addressController.js` | `security.test.js` (REQUIRED 1), `checkout.test.js`, `cart.test.js` (admin tries `?userId=` on a user's cart) |
| 2.3 | **No unprotected route by accident** | A developer adds a route and forgets the login check. | automated scan | `security.test.js` ("every route NOT on the public allow-list requires login") |
| 2.4 | **Mass-assignment protection**: zod strips unknown fields; the Mongoose schema is strict | A signup request with `{"role":"admin"}` or an address with `{"user":"<someone else>"}` tries to set fields the user must not control. | `validators/*.js`, `models/*.js` | `auth.test.js` ("ignores a role: admin field"), `models.test.js`, `checkout.test.js` (cannot reassign address owner) |

> The React route guards (`ProtectedRoute`, `AdminRoute`) are **only for a nicer experience** (redirects, friendly message). They are not security. Every API call is checked again by the server.

## 3. Never trust the client (money and stock)

| # | Protection | The attack | Where | Tested by |
|---|---|---|---|---|
| 3.1 | **Server recomputes every price, discount, fee and total** from the database at checkout. The checkout request contains only `{addressId, slot}`. The cart stores only product IDs + quantities (no prices). | **Price tampering**: change `price: 100` to `price: 1` in dev tools and buy a ₹100 item for ₹1. | `services/pricing.js` (the **only** place money is calculated), `services/checkout.js` | `security.test.js` (REQUIRED 3), `checkout.test.js`, `cart.test.js`, `pricing.test.js` |
| 3.2 | **Quantity validation**: positive whole number, max 10 per item, max 30 lines | Negative quantities (to get "refunds"), `1.5`, `"2"`, `1e9`. | `validators/cart.js` | `cart.test.js` ("rejects bad quantities") |
| 3.3 | **Stock checked on the server** | Adding more items than exist. | `cartController.setItem`, `checkout.js` | `cart.test.js`, `checkout.test.js` |
| 3.4 | **Atomic stock decrement**: `findOneAndUpdate({stock: {$gte: qty}}, {$inc: {stock: -qty}})` | **Race condition**: two people press "Pay" at the same millisecond for the last item. "Read stock, then write stock" lets both win. One atomic operation lets exactly one win. | `services/checkout.js` | `checkout.test.js` ("RACE: two buyers, one item left -> exactly one wins") |
| 3.5 | **Cart claimed atomically** (delete-and-return) | **Double-click / replay**: pressing Pay 3 times quickly would create 3 orders. | `services/checkout.js` | `checkout.test.js` ("DOUBLE-CLICK ... makes one order") |
| 3.6 | **Rollback on failure** | An order fails halfway; stock for the first items is gone but no order exists. We put the stock and cart back. | `services/checkout.js` | `checkout.test.js` ("rolls back everything if one item sold out") |
| 3.7 | **Order = snapshot** of names and prices | Editing a product's price later must not rewrite history. | `models/Order.js` | `checkout.test.js` ("old orders keep their price") |
| 3.9 | **Max 5 open orders per user** | The demo payment is fake, so one account could "buy" the whole shelf and make the shop look sold out. | `services/checkout.js` | `openOrders.test.js` |
| 3.8 | **Money as integers (paise)** | Float rounding errors (`19.99 * 100 = 1998.9999`) silently changing totals. | `models/Product.js`, client `utils/money.js` | `pricing.test.js`, `models.test.js`, client `money.test.js` |

## 4. Input validation and injection

| # | Protection | The attack | Where | Tested by |
|---|---|---|---|---|
| 4.1 | **zod validates every body, param and query** | Wrong types, huge values, arrays/objects where text is expected. | `middleware/validate.js`, `validators/*.js` | `catalog.test.js`, `cart.test.js`, `admin.test.js` |
| 4.2 | **NoSQL injection defence**: `express-mongo-sanitize` + zod type checks + strict schemas; raw `req.body` is never passed to a query | Logging in with `{"email": {"$gt": ""}, "password": {"$gt": ""}}`, which in MongoDB means "email greater than empty AND password greater than empty", so it matches the first user. | `app.js`, `validators/auth.js` | `security.test.js` (REQUIRED 4), `foundation.test.js`, `auth.test.js`, `catalog.test.js` (`?q[$ne]=x`) |
| 4.3 | **Search text is escaped before it becomes a regex** | Typing `.*` to match everything, or `(a+)+$` to freeze the server (**ReDoS**). | `catalogController.js` (`escapeRegex`) | `catalog.test.js` ("search is injection-safe") |
| 4.4 | **XSS: stored text is stripped of HTML** (`sanitize-html`, no tags allowed) on names, descriptions and addresses | **Stored XSS**: save `<img src=x onerror=...>` as your address; it would run in an admin's browser when they view the order. | `utils/sanitize.js`, model setters, `validators/admin.js` | `models.test.js`, `checkout.test.js` (create **and** update), `admin.test.js` |
| 4.5 | **React never uses `dangerouslySetInnerHTML`/`innerHTML`**, and a test fails the build if someone adds it | The one switch that turns off React's automatic escaping. | client `src/**` | client `security.test.js` |
| 4.6 | **Product image must be one of our own paths** (`/uploads/...` or `/placeholders/...`) | An admin (or attacker with an admin session) sets `image` to `javascript:alert(1)` or an external tracking pixel. | `validators/admin.js` | `admin.test.js` ("only allows our own image paths") |

## 5. Server hardening

| # | Protection | The attack | Where | Tested by |
|---|---|---|---|---|
| 5.1 | **helmet security headers + strict CSP** (`default-src 'none'`, `frame-ancestors 'none'`) | **Clickjacking** (our site hidden in an invisible iframe), MIME sniffing, leaking referrers. The API only returns JSON, so it can allow nothing else. | `app.js` | `foundation.test.js` |
| 5.2 | **CORS: only `CLIENT_URL`, with credentials** | A malicious website calling our API from the visitor's browser (using their cookies). | `app.js` | `foundation.test.js` |
| 5.3 | **10kb body limit** | Sending a 500MB request to exhaust memory. | `app.js` | `foundation.test.js` (413) |
| 5.4 | **Secure image upload**: 2MB limit, real file type read from the file's first bytes (jpg/png/webp only), saved under a random UUID name | A PHP/HTML/SVG file renamed `cute.png`; a filename like `../../app.js` to overwrite files; giant files. | `middleware/upload.js` | `admin.test.js` ("checks the REAL type", "over 2MB", traversal) |
| 5.5 | **No stack traces to the client in production** (logged on the server instead) | Error messages reveal file paths, library versions or database addresses. | `middleware/errorHandler.js` | `security.test.js` ("500 errors never include stack traces") |
| 5.6 | **Secrets only in `.env`** (gitignored), validated at startup; `.env.example` has dummy values; app refuses to start with weak secrets | Leaking keys on GitHub; running in production with `secret123`. | `config/env.js`, `.gitignore` | `security.test.js` ("refuses to start without strong secrets") |
| 5.7 | **Generic error messages** (no Mongoose/ObjectId text) | Learning how the database is built from error messages. | `errorHandler.js` | `security.test.js` ("information disclosure") |
| 5.8 | **Seed script refuses to run in production** | Demo accounts with public passwords on a live site. | `seed/seed.js` | manual (exits with an error when `NODE_ENV=production`) |
| 5.9 | **HTTPS in deployment** | Passwords/cookies read on public Wi-Fi. Vercel gives HTTPS by default; cookies are `Secure` in production and helmet sends HSTS. | Step 15 guide | production-mode cookie test |
| 5.10 | **`Cache-Control: no-store` on every API response** | On a shared computer the Back button (or a proxy) could show the previous person's orders after logout. | `app.js` | `hardening.test.js` |
| 5.11 | **Fail-safe configuration**: unset `NODE_ENV` means *production*; in production the app refuses placeholder/short/identical JWT secrets and a non-https `CLIENT_URL` | Forgetting one variable would otherwise leak stack traces and drop the cookie `Secure` flag; copying `.env.example` would give attackers publicly known signing keys. | `config/env.js` | `env.test.js` (starts a real child process) |
| 5.12 | **`TRUST_PROXY` hop count** | Behind a hosting proxy the server could see the proxy's IP for every user, so one attacker's 5 failed logins would lock out **everyone**; trusting too many hops would let attackers fake their IP. Set it to the real number of proxies (1 on Vercel). | `app.js`, `config/env.js` | `proxyAndLimits.test.js` |
| 5.16 | **Login-attempt counters shared in MongoDB** (`RATE_LIMIT_STORE=mongo`) | Serverless hosting runs several copies of the app. With counters in memory, each copy would allow its own 5 attempts. One atomic database step keeps a single count; only hashed keys are stored, never IPs or emails. The general 600-request flood guard stays in memory, so it is per copy. | `middleware/mongoRateStore.js` | `mongoRateStore.test.js` |
| 5.13 | **Security log + admin audit trail** (one JSON line per event) | Without logs, a brute-force attack, a 403 probe, token theft or an abused admin account leave no trace. Passwords, tokens, cookies and hashes are stripped automatically; emails appear only as a short fingerprint; newlines can't forge fake log lines. | `utils/logger.js` | `logging.test.js` |
| 5.14 | **Uploaded images are deleted** when a product is deleted or its picture replaced (only our own UUID-named files, never shared ones) | Orphan files slowly fill the disk. | `services/uploads.js` | `uploadsCleanup.test.js` |
| 5.15 | **Client refuses `../` in API paths and validates order ids** | **Client-side path traversal**: a crafted link `/orders/..%2F..%2Fadmin` would make the victim's browser call a different endpoint with their cookies. | client `api/client.js`, `hooks/useOrder.js` | client `pathSafety.test.js` |

## 6. Dependencies

- `npm audit` shows **0 vulnerabilities** in `server/` and `client/` (run again before deploying and after any `npm install`).
- Libraries were chosen to be small and well known. Native `bcrypt` was swapped for `bcryptjs` (same algorithm) to avoid build tools.

---

## What the tests would catch (mutation check)

To prove the tests are not "decoration", the admin guard in `routes/admin.js` was temporarily changed from `requireAuth, requireAdmin` to just `requireAuth`. **13 tests failed immediately.** After restoring it, all pass. Try the same experiment yourself.

## Step 14: security audit (OWASP Top 10) and what happened to each finding

A full review of the code (as an outside reviewer) found **0 Critical, 1 High, 5 Medium, 9 Low**. Each fix has its own commit and regression test.

| ID | Finding | OWASP | Status |
|---|---|---|---|
| H-1 | Rate limiter would see Vercel's IP instead of the user's (shared bucket, everyone locked out together) | A07/A04 | **Fixed**: `TRUST_PROXY` setting + per-email failed-login limit |
| M-1 | `NODE_ENV` defaulted to development (stack traces, no Secure cookies if forgotten) | A05 | **Fixed**: defaults to production |
| M-2 | Placeholder / identical / short secrets were accepted | A02/A05 | **Fixed**: rejected in production |
| M-3 | No global rate limit; refresh unthrottled | A04/A05 | **Fixed**: 600/15 min per IP globally, 30 on refresh/logout |
| M-4 | No security logging or admin audit trail | A09 | **Fixed**: `utils/logger.js` |
| M-5 | React site has no CSP / security headers | A05 | **Fixed**: strict CSP and headers in `vercel.json` |
| L-1 | Client-side path traversal via order id | A01 | **Fixed** |
| L-2 | Private API responses were cacheable | A02 | **Fixed**: `no-store` |
| L-3 | bcrypt 72-**byte** truncation not enforced | A02 | **Fixed**: byte-length check |
| L-4 | Refresh race between tabs logged the user out everywhere | A07 | **Fixed**: 10 s grace, no cookies issued |
| L-5 | Signup says "Email is already registered" (account discovery) | A07 | **Accepted**: fixing it needs email verification; rate limits slow abuse |
| L-6 | Checkout is not one database transaction (a crash at the wrong instant could lose stock) | A04 | **Accepted**: needs a MongoDB replica set (Atlas has one, local dev doesn't) |
| L-7 | Fake payment lets one account buy all stock | A04 | **Fixed**: max 5 open orders per user (soft limit) |
| L-8 | Deleted products left image files behind | A05 | **Fixed** |
| L-9 | Logout doesn't kill the current 15-minute access token | A07 | **Accepted**: normal trade-off of short-lived tokens |

## Known limitations (honest list)

Deliberate trade-offs for a demo:

- **No CSRF token.** We rely on `SameSite=Strict` + CORS. Strong in modern browsers, but if the frontend and API ever lived on different subdomains with looser cookie settings, add CSRF tokens.
- **Signup reveals registered emails** (L-5), and there is **no email verification or password reset**.
- **Checkout is not in a database transaction** (L-6).
- **Logout leaves the current access token valid for up to 15 minutes** (L-9).
- **Per-email login lock can be abused** to block one account for 15 minutes (a nuisance, not a breach).
- **Open-order cap is a soft limit** (two requests in the same millisecond can slip one extra order through).
- **Uploaded images** are stored on temporary disk on the free hosting, so they disappear after a while. They are not re-encoded. Files uploaded but never attached to a product are not cleaned up.
- **The general flood guard is per copy of the app** on serverless hosting (login, signup and refresh limits are shared).
- **Logs go to stdout only** (no alerting). Someone has to read them.
- The demo accounts (`user@blinkopen.test`, `admin@blinkopen.test`) have **published passwords**. Never seed them anywhere real.

## Pre-deployment checklist

- [ ] `NODE_ENV=production`, two **different** random `JWT_*` secrets (48+ random bytes each), real `MONGO_URI`, `CLIENT_URL` = your site's exact https URL (the app refuses to start otherwise)
- [ ] `TRUST_PROXY=1` and `RATE_LIMIT_STORE=mongo` on Vercel. **Verify** after deploying that the `ip` in the login log line is the visitor's own address
- [ ] `.env` is not in git (`git ls-files | grep .env` shows only `.env.example`)
- [ ] `npm audit` clean in both folders
- [ ] `npm test` passes in both folders
- [ ] Do **not** run the seed against production data (or set `ALLOW_SEED=true` consciously for a demo database, then change/delete the demo accounts)
- [ ] Browser shows the padlock (HTTPS) and the cookies show `Secure; HttpOnly; SameSite=Strict` in dev tools, Application tab

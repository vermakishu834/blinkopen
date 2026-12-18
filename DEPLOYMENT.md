# Deploying BlinkOpen for free

**Frontend → Vercel · API → Render · Database → MongoDB Atlas** (all have free tiers; no card needed for these plans).

> Websites change their buttons from time to time. If a label below is slightly different on screen, look for the closest match; the *settings* are what matter.

**Time needed:** about 45 minutes the first time.

```
 Your browser ──► Vercel (website + security headers)
                    │  /api/* and /uploads/*  (forwarded, so the browser sees ONE site)
                    ▼
                  Render (Express API) ──► MongoDB Atlas (database)
```

**Why it is built this way:** the login cookies are `SameSite=Strict`, which browsers only send to the *same site*. Vercel forwards `/api` to Render so the browser thinks everything lives on the Vercel address. Do not skip the `vercel.json` step (Step 5).

---

## Step 0: Before you start

1. Make sure everything passes and is clean:
   ```powershell
   cd server; npm test; npm audit; cd ..
   cd client; npm test; npm audit; cd ..
   ```
   (Expect 212 + 64 passing tests and `found 0 vulnerabilities`.)
2. Make sure no secret is in git. This must list **only** the two `.env.example` files:
   ```powershell
   git ls-files | Select-String "\.env"
   ```
3. Create three free accounts (use "Sign in with GitHub" where offered): **GitHub**, **MongoDB Atlas**, **Render**, **Vercel**.

## Step 1: Put the code on GitHub

1. On GitHub: **New repository** → name it `blinkopen` → keep it empty (no README/license).
2. In your project folder:
   ```powershell
   git remote add origin https://github.com/YOUR-USERNAME/blinkopen.git
   git branch -M main
   git push -u origin main
   ```
3. Refresh the GitHub page and check that `server/.env` is **not** there.

## Step 2: Database (MongoDB Atlas)

1. Atlas → **Create** a project → **Build a Database** → choose **M0 Free**.
2. **Provider/region:** pick a region close to where you will put Render (for example both in Singapore if you are in India).
3. **Security Quickstart / Database Access** → create a database user:
   - Username: `blinkopen_app`
   - Password: click **Autogenerate**, **copy it now**.
   - Privileges: **Read and write to any database** is fine for a demo (or restrict to the `blinkopen` database).
4. **Network Access → Add IP Address → "Allow access from anywhere" (`0.0.0.0/0`)**.
   Free Render servers have no fixed IP address, so Atlas cannot be restricted to one. This is acceptable **because** the database still needs the long random password. Never reuse that password anywhere.
5. **Database → Connect → Drivers** → copy the connection string. It looks like:
   `mongodb+srv://blinkopen_app:<password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority`
6. Edit it:
   - replace `<password>` with your password (if it contains symbols like `@ : / ?`, [URL-encode them](https://www.urlencoder.org/) or regenerate a simpler one),
   - add the database name **before** the `?`: `.../blinkopen?retryWrites=...`

   Final result (keep it secret): `mongodb+srv://blinkopen_app:PASSWORD@cluster0.xxxxx.mongodb.net/blinkopen?retryWrites=true&w=majority`

> **Shortcut for Steps 3, 4 and 5.** In your own terminal run `cd server; npm run setup:online`. It asks for the Atlas
> string (hidden while you paste), loads the demo data, and saves the secrets Render needs in `server/.env.render`
> (ignored by git, never share it). Then in Render choose **New -> Blueprint**, pick this repo, and copy
> `MONGO_URI`, `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` from that file. `render.yaml` fills in every other setting.
> The manual steps below do the same thing by hand.

## Step 3: Generate your secrets

Run this **twice** to get two *different* values (each is 96 characters):

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Save them in a password manager or a private note as `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`. (The API refuses to start in production if they are short, identical or look like placeholders.)

## Step 4: Put the demo data into Atlas (from your own computer)

This **wipes** the collections in that database and inserts 80 products and the demo accounts. Only run it on a database you just created.

Choose a **private** admin password (12+ characters). The seed script refuses to use the public demo admin password on any online database, because otherwise *every visitor of your site could log in as admin*.

```powershell
cd server
$env:MONGO_URI = "mongodb+srv://blinkopen_app:PASSWORD@cluster0.xxxxx.mongodb.net/blinkopen?retryWrites=true&w=majority"
$env:SEED_ADMIN_PASSWORD = "choose-a-long-private-password"
npm run seed
Remove-Item Env:MONGO_URI; Remove-Item Env:SEED_ADMIN_PASSWORD
cd ..
```

You should see `Seeded: { categories: 6, products: 80, users: 2 }`.
(Shell variables take priority over your local `.env`, so this does **not** touch your local database.)

- The demo **customer** stays public: `user@blinkopen.test` / `Demo@1234` (safe: it is an ordinary account).
- The **admin** uses your private password. Share it only with people you choose (for example, tell a recruiter "admin access on request").

## Step 5: API on Render

1. Render → **New → Web Service** → connect your GitHub repo.
2. Settings:

   | Setting | Value |
   |---|---|
   | Name | `blinkopen-api` (this becomes `blinkopen-api.onrender.com`) |
   | Region | same area as Atlas |
   | **Root Directory** | `server` |
   | Runtime | Node |
   | Build Command | `npm install` |
   | Start Command | `npm start` |
   | Instance Type | **Free** |
   | Health Check Path | `/api/health` |

3. **Environment variables** (Advanced → Add Environment Variable):

   | Key | Value |
   |---|---|
   | `NODE_ENV` | `production` |
   | `NODE_VERSION` | `22` |
   | `MONGO_URI` | your Atlas string from Step 2 |
   | `JWT_ACCESS_SECRET` | secret #1 |
   | `JWT_REFRESH_SECRET` | secret #2 (different!) |
   | `CLIENT_URL` | `https://blinkopen-demo.vercel.app` for now (you will correct it in Step 7) |
   | `TRUST_PROXY` | `2` (Vercel + Render = two proxies in front of the API) |

   Do **not** set `PORT` (Render sets it).

4. **Create Web Service.** Wait for "Live". Then open
   `https://YOUR-API-NAME.onrender.com/api/health`: you should see `{"status":"ok","app":"BlinkOpen API"}`.

   *If the deploy fails*, open **Logs**. A message like `Invalid environment variables: - JWT_ACCESS_SECRET: ...` tells you exactly what to fix (that is the safety check working).

## Step 6: Website on Vercel

1. **Edit `client/vercel.json`**: replace `YOUR-API-NAME` with your real Render name in **both** places (the `/api` rule and the `/uploads` rule):
   ```json
   { "source": "/api/:path*", "destination": "https://blinkopen-api.onrender.com/api/:path*" },
   { "source": "/uploads/:path*", "destination": "https://blinkopen-api.onrender.com/uploads/:path*" },
   ```
2. Commit and push:
   ```powershell
   git add client/vercel.json
   git commit -m "Point Vercel rewrites at the Render API"
   git push
   ```
3. Vercel → **Add New → Project** → import the repo → settings:

   | Setting | Value |
   |---|---|
   | **Root Directory** | `client` |
   | Framework Preset | Vite (auto-detected) |
   | Build Command | `npm run build` |
   | Output Directory | `dist` |
   | Environment Variables | none needed |

4. **Deploy.** When it finishes, copy your site address (for example `https://blinkopen-xyz.vercel.app`).

## Step 7: Tell the API the real website address

Render → your service → **Environment** → set `CLIENT_URL` to your **exact** Vercel address, for example `https://blinkopen-xyz.vercel.app` (no path; a trailing `/` is tolerated). Save: Render redeploys by itself.

The API only accepts browser calls from this one address (CORS). A wrong value is the #1 cause of "it works locally but not online".

## Step 8: Check that it all works (and is secure)

Open your Vercel address. **The first load can take up to a minute** (the free Render server was asleep). Tip: open the `/api/health` link first to wake it.

**Functional check**
- [ ] Home page shows categories and bestsellers
- [ ] Set a pincode (for example `400001`) → "Delivery in 13 mins"
- [ ] Log in as `user@blinkopen.test` / `Demo@1234`, add items, open the cart, check out with **Pay (Demo)**, watch the tracking countdown
- [ ] Log in with your **private** admin password → Admin panel works → add a product

**Security check**
- [ ] Browser address bar shows the padlock (HTTPS)
- [ ] DevTools → **Application → Cookies**: both `access_token` and `refresh_token` show **HttpOnly ✓, Secure ✓, SameSite = Strict**, and the refresh cookie path is `/api/auth`
- [ ] DevTools → **Network** → click the page request → Response headers include `Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options: DENY`
- [ ] Check headers from the command line:
  ```powershell
  curl.exe -I https://YOUR-SITE.vercel.app/
  curl.exe -I https://YOUR-SITE.vercel.app/api/categories    # also shows Cache-Control: no-store
  ```
- [ ] **TRUST_PROXY check (important).** Log in from your computer, then from your phone on mobile data. In Render → **Logs** find the two `auth.login.success` lines. The `"ip"` values must be **two different addresses, and the first must be your own public IP** (search "what is my IP"). If both lines show the same address, or an address that is not yours, the proxy count is wrong: change `TRUST_PROXY` (try `1` or `2`) and re-test. (If it is wrong, all your users share one rate-limit bucket and 5 failed logins would lock out everybody.)
- [ ] Try 6 wrong passwords in a row → the 6th says "Too many login attempts"

## Troubleshooting

| What you see | Likely cause and fix |
|---|---|
| Home page says "Could not load the store" / "Cannot reach the server" | The free API is waking up. Wait ~1 minute, press Retry. Also check `/api/health` directly. |
| Blank page or `404` on `/api/...` | `vercel.json` still contains `YOUR-API-NAME`, or you forgot to push it. Fix, push, redeploy. |
| Login works, but you appear logged out right away / cookies missing | `CLIENT_URL` on Render is not exactly your Vercel address, or you opened the Render URL instead of the Vercel URL. Always use the Vercel one. |
| Browser console: CORS error | Same cause: `CLIENT_URL`. Note: Vercel *preview* URLs (for branches) have different addresses and will be blocked. Use the main production address. |
| Everyone gets "Too many requests/attempts" | `TRUST_PROXY` too low (all users look like one IP). Set it to `2` (see the TRUST_PROXY check above). |
| Render log: `Invalid environment variables` | Read the lines: weak/short/placeholder/identical secrets, non-https `CLIENT_URL`, missing `MONGO_URI`. |
| Render log: `MongooseServerSelectionError` | Atlas Network Access does not allow `0.0.0.0/0`, wrong password, or the database name is missing from the connection string. |
| Seed says "Refusing to seed a non-local database..." | Set `SEED_ADMIN_PASSWORD` (12+ characters) as in Step 4. This is on purpose. |
| Products you added with an uploaded picture lose the picture later | Free Render has a temporary disk (see below). |

## Things to know about the free tiers

- **Cold starts:** Render's free web service sleeps after ~15 minutes without traffic; the next visit waits up to a minute. (The website's request timeout is set to 60 seconds for this reason.) Mention it in your README so visitors are not surprised. Tell a recruiter to open the link a minute before a demo.
- **Images uploaded in the admin panel do not last.** Render's free disk is wiped on every restart/redeploy. The 80 seeded products use built-in illustrations that live on Vercel, so they are unaffected. For permanent uploads you would add a storage service (for example Cloudinary or an S3-compatible bucket), a good follow-up project. For a demo, upload a picture during the demo, or leave products on placeholders.
- **Atlas M0** has 512 MB of storage: plenty for this demo.
- **Costs:** none on these plans. (Check each provider's current free limits; they change.)

## Day-2: keeping it healthy

- **Deploying changes:** `git push` → Vercel and Render redeploy automatically. Run `npm test` and `npm audit` first.
- **Rotating secrets:** change `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` on Render. Everyone is logged out once. Do it if you ever think a secret leaked (for example it was pasted somewhere public).
- **Reading the security log:** Render → Logs. Search for `auth.login.failure`, `ratelimit.exceeded`, `access.forbidden`, `auth.refresh.reuse_detected` and `admin.` to see what happened and who did it.
- **Never** run `npm run seed` against the live database again unless you want to erase all orders and users.
- **Custom domain:** if you add one on Vercel, update `CLIENT_URL` on Render to the new address. Keep the frontend and API behind the **same** Vercel domain (the rewrite does this) so `SameSite=Strict` keeps working.

# Deploying BlinkOpen for free

**Website + API -> Vercel. Database -> MongoDB Atlas.** Both have free plans.

```
Browser --> Vercel (one site)
              |- website (static files + security headers)
              |- /api/* and /uploads/*  -> Express API (serverless function, Mumbai)
                                              |--> MongoDB Atlas (Mumbai)
```

The website and API share one address, so the `SameSite=Strict` login cookies work.

## 1. Database (Atlas)

1. Create a **Free (M0)** cluster, region Mumbai.
2. Create a database user and copy the password.
3. **Network Access -> Add IP Address -> Allow access from anywhere** (`0.0.0.0/0`). Vercel has no fixed address, so the long random password is what protects the database.
4. In your own terminal, run the setup. It asks for the connection string (hidden while you paste), loads the demo shop and saves your secrets in `server/.env.render` (ignored by git, never share it):
   ```
   cd server
   npm.cmd run setup:online
   ```
   The live admin login is `admin@blinkopen.test` with the private `ADMIN_PASSWORD` from that file. The public demo admin password does not work online.

## 2. Vercel

Create a project for this repo with the **Root Directory left as the repo root**. `vercel.json` sets everything else. Add these Production environment variables:

| Key | Value |
|---|---|
| `NODE_ENV` | `production` |
| `MONGO_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | from `server/.env.render` |
| `CLIENT_URL` | your exact site address, e.g. `https://blinkopen.vercel.app` |
| `TRUST_PROXY` | `1` |
| `RATE_LIMIT_STORE` | `mongo` |
| `UPLOAD_DIR` | `/tmp/uploads` |
| `NODEJS_HELPERS` | `0` (Express reads requests itself) |

Deploy from a **clean copy** of the repo (`git archive`, or the GitHub import), so private `.env` files can never be uploaded.

## 3. Check it

- [ ] `/api/health` shows `{"status":"ok"}` and the home page shows products
- [ ] Log in as `user@blinkopen.test` / `Demo@1234`, add items, **Pay (Demo)**, watch tracking
- [ ] DevTools -> Application -> Cookies: HttpOnly, Secure, SameSite=Strict
- [ ] The 6th wrong password in a row says "Too many login attempts"
- [ ] Vercel -> Logs: the `ip` in `auth.login.success` is your own public address

## Troubleshooting

| What you see | Fix |
|---|---|
| "Could not load the store" | Open `/api/health`. If it says the store is starting up, check Atlas Network Access and `MONGO_URI`. |
| API returns a 500 crash page | Vercel -> Logs: `Invalid environment variables` lists what is missing. |
| Setup says it cannot reach the database | Add `0.0.0.0/0` in Network Access and wait a minute. |
| Windows says running scripts is disabled | Use `npm.cmd` instead of `npm`. |

## Good to know

- Admin-uploaded images are temporary on this free setup. The seeded products use built-in pictures and are not affected.
- Changing the JWT secrets logs everyone out once. Do it if a secret ever leaks.
- Running `setup:online` again reloads the demo data. It asks first if there are real customers or orders.

# Anomea.vip

An invitation-only membership site built with Next.js, Drizzle ORM and PostgreSQL.

## Features

- Landing page with invite-code registration and sign-in
- Member dashboard with a download area, subscription card and update log
- HWID binding for the desktop loader: the first loader login binds the machine, another PC gets `403 HWID_MISMATCH` until the binding is reset in the dashboard or by the owner
- Server-side DLL storage: the owner uploads the loader DLL in the admin panel (tab «DLL»); the file is stored in PostgreSQL, encrypted at rest (AES-256-GCM) when `DLL_STORAGE_KEY` is set, and served only to signed-in subscribers with a matching `X-HWID`
- "Купить подписку" modal with 1 / 3 / 12 month plans (demo checkout, see `src/app/api/subscription/buy`)
- Update log (апдейт-лог): only the admin `ShowYT` can add or delete entries; all members can read them
- Separate admin panel at `/admin` (tabs: invites, members, update log, subscriptions, DLL)
- JWT cookie sessions (7 days); API clients (the loader) may also use `Authorization: Bearer <token>`

## Admin account

The admin account is created automatically on first use (schema + tables too),
so there is no manual setup step. Default credentials:

- Username: `ShowYT`
- Password: `?????????????????`

They can be overridden with the `ADMIN_USERNAME` / `ADMIN_PASSWORD`
environment variables. If the account already exists with a different password,
it is synced back to the configured one.

## Environment variables

| Variable          | Required | Description                                            |
| ----------------- | -------- | ----------------------------------------------------- |
| `DATABASE_URL`    | yes      | PostgreSQL connection string (e.g. Vercel Postgres)   |
| `JWT_SECRET`      | recommended | Secret used to sign session cookies              |
| `DLL_STORAGE_KEY` | recommended | 32-byte key (base64) or any passphrase used to encrypt DLL files in the database (AES-256-GCM) |
| `ADMIN_USERNAME`  | no       | Admin username (default `ShowYT`)                     |
| `ADMIN_PASSWORD`  | no       | Admin password (default `ghj123`)                     |

## Loader API

The desktop loader authenticates like a browser (cookie) or with
`Authorization: Bearer <token>` returned by login. Loader requests must send
the machine's HWID in the `X-HWID` header (16–64 hex characters).

| Method and path | Description |
| --- | --- |
| `POST /api/auth/login` | Body `{ username, password, hwid }`. `hwid` is optional for the website; the loader always sends it. First login binds the machine, a different HWID is rejected with `403 HWID_MISMATCH` (`400 HWID_INVALID` for malformed values). |
| `GET /api/hwid` | Current HWID binding of the logged-in account. |
| `DELETE /api/hwid` | Reset your own HWID binding (dashboard → «HWID» card). |
| `GET /api/loader/dll?meta=1` | Metadata of the active DLL: `{ dll: { filename, version, size, sha256, createdAt } }`. |
| `GET /api/loader/dll` | The active DLL binary with `X-Dll-Filename`, `X-Dll-Version`, `X-Dll-Sha256`, `X-Dll-Size` headers. Requires a valid session, a matching `X-HWID` and an active subscription (the owner `ShowYT` always has access). |
| `DELETE /api/admin/hwid` | Owner only, body `{ userId }` — resets a member's HWID binding (admin panel → «Участники»). |
| `GET` / `PATCH` / `DELETE /api/admin/dll` | Owner only — list releases, activate a release (`{ id }`), delete a release (`{ id }`). |
| `POST /api/admin/dll/upload` | Owner only — chunked upload: `{ uploadId?, filename, version?, size, totalChunks, index, data(base64) }`, 2.5 MiB per chunk, up to 64 MiB. The uploaded release becomes the active one. |

## Deployment

The site works **out of the box with zero configuration**: if no
`DATABASE_URL` is set, it automatically uses an embedded PostgreSQL database
(PGLite) stored in `.data/pglite`, so anyone can deploy and use it
immediately — registration stays invite-only.

For production with persistent data, connect a real database:

1. Create a PostgreSQL database (Vercel Postgres, Neon, Supabase, …).
2. Add the `DATABASE_URL`, `JWT_SECRET` and `DLL_STORAGE_KEY` environment variables in
   your hosting project settings.
3. Deploy. Tables and the admin account are created automatically on the first
   login request — no migration step is required.

The database layer is initialized lazily, so the site builds and renders even
before `DATABASE_URL` is configured.

## Local development

```bash
npm install
export DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5432/app_db"
npm run dev
```

## Scripts

```bash
npm run dev       # start dev server
npm run build     # production build
npm run start     # serve production build
npm run typecheck # TypeScript check
npm run test      # in-memory DB + auth flow checks
```

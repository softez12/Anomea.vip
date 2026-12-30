# Anomea.vip

An invitation-only membership site built with Next.js, Drizzle ORM and PostgreSQL.

## Features

- Landing page with invite-code registration and sign-in
- Member dashboard with a download area, subscription card and update log
- "Купить подписку" modal with 1 / 3 / 12 month plans (demo checkout, see `src/app/api/subscription/buy`)
- Update log (апдейт-лог): only the admin `ShowYT` can add or delete entries; all members can read them
- Separate admin panel at `/admin` (tabs: invites, members, update log, subscriptions)
- JWT cookie sessions (7 days)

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
| `ADMIN_USERNAME`  | no       | Admin username (default `ShowYT`)                     |
| `ADMIN_PASSWORD`  | no       | Admin password (default `ghj123`)                     |

## Deployment

The site works **out of the box with zero configuration**: if no
`DATABASE_URL` is set, it automatically uses an embedded PostgreSQL database
(PGLite) stored in `.data/pglite`, so anyone can deploy and use it
immediately — registration stays invite-only.

For production with persistent data, connect a real database:

1. Create a PostgreSQL database (Vercel Postgres, Neon, Supabase, …).
2. Add the `DATABASE_URL` (and ideally `JWT_SECRET`) environment variables in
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

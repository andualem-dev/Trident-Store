# Trident Stores — Gear Rental Management

An **internal, staff-only** tool for renting photography/videography gear. No public site, no client self-booking, no online payments — staff handle every booking, check-out, check-in, and payment and log it here.

Built to the spec in [`Trident-Stores-Requirements.md`](./Trident-Stores-Requirements.md).

## Stack

- **Frontend:** Next.js 14 (App Router) + Tailwind CSS + shadcn-style UI
- **Backend:** Next.js Route Handlers + Server Actions
- **Database:** PostgreSQL via Prisma (local dev via Docker Compose)
- **Auth:** NextAuth.js (credentials provider, bcrypt password hashes)
- **File uploads:** local `public/uploads/items/` (served by Next.js)
- **PDF invoices:** `pdf-lib`
- **Design priority:** operator simplicity — a rental can be created in under 60 seconds with almost no typing, optimized for a tablet at the counter (see §4.5 of the spec)

## What's included

- **Today** (landing page): a to-do list of what's going out today, due back today, and overdue — each with one-tap Check Out / Check In / Add Payment actions, plus a small revenue snapshot.
- **New Rental:** a single screen — search/add a client, tap gear to add it, pick dates, see the live total, confirm. Overlapping dates are blocked visually and enforced at the database level.
- **Inventory:** photo grid with search-as-you-type, add/edit/delete (admin), maintenance toggle.
- **Bookings:** filterable list + detail view with items, payments, audit trail, and a printable PDF invoice.
- **Clients:** list with outstanding-balance badges + detail with full rental history.
- **Reports:** outstanding balances by client, most-rented items, revenue by date range.
- **Settings (admin):** business info for invoices + staff account management.

## Roles

- **Admin** — full access: inventory CRUD, pricing, staff accounts, settings, reports.
- **Staff** — create bookings, check gear out/in, record payments, view inventory & clients. Enforced server-side via session role checks.

## Hard rule: no double-booking

Enforced at the **database level** with a PostgreSQL `EXCLUDE USING gist` constraint on `booking_items` — the same item cannot have two active reservations with overlapping date ranges. The UI also pre-greys-out conflicting gear, but the DB is the source of truth.

## Prerequisites

You need on your machine:

1. **Node.js 18+** (built and tested on Node 20+)
2. **Docker Desktop** — required to run the local PostgreSQL database

## First-time setup

```bash
# 1. install JS dependencies (also runs prisma generate via postinstall)
npm install

# 2. copy env vars if needed (defaults are in .env.local)
cp .env.example .env.local

# 3. start PostgreSQL
npm run db:up

# 4. apply migrations + seed sample data (gear, clients, two staff users)
npm run db:migrate
npm run db:seed
```

**Hosted database (optional):** skip Docker and point `DATABASE_URL` at a free [Neon](https://neon.tech) or Supabase **database-only** connection string, then run `npm run db:migrate` and `npm run db:seed`.

## Run the app

```bash
npm run dev
# open http://127.0.0.1:3000
```

### Seeded login accounts

| Role  | Email              | Password      |
|-------|--------------------|---------------|
| Admin | admin@trident.test | password123   |
| Staff | staff@trident.test | password123   |

## Day-to-day commands

```bash
npm run dev              # start the app
npm run db:up            # start PostgreSQL (after Docker is running)
npm run db:migrate       # apply pending Prisma migrations
npm run db:seed          # re-seed sample data
npm run typecheck        # tsc --noEmit
npm run lint             # next lint
npm run build            # production build
```

## Project structure

```
src/
  app/
    (app)/               # protected app (behind login) — sidebar shell
      page.tsx           # Today (landing)
      layout.tsx
    api/
      auth/[...nextauth]/  # NextAuth route
      uploads/             # item photo uploads
    bookings/            # list, detail, new, invoice PDF route
    clients/             # list + detail
    inventory/           # list + actions
    reports/             # reports page
    settings/            # admin settings
    login/               # login page
  components/
    ui/                  # shadcn-style primitives
    inventory/, clients/, bookings/, reports/, settings/
  hooks/use-toast.ts
  lib/
    prisma.ts, auth.ts, session.ts, db.ts, types.ts
    utils.ts
middleware.ts            # NextAuth route protection
prisma/
  schema.prisma
  migrations/            # schema, overlap constraint, triggers
  seed.ts                # sample gear, clients, bookings, staff users
docker-compose.yml       # local PostgreSQL
public/uploads/items/    # uploaded item photos
```

## Going to production (later)

Provision a managed PostgreSQL database, set `DATABASE_URL`, `NEXTAUTH_URL`, and a strong `NEXTAUTH_SECRET` in your hosting env vars (e.g. Vercel), run `npm run db:migrate`, and deploy. The schema and overlap constraint carry over unchanged.

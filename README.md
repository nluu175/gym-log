# Gym log

A phone-first web app for logging workouts. Start a workout, pick a day (Push, Legs, …), and log each set: the weight is filled in from the last time you did that exercise. Past days are on a calendar, where any set can be changed.

- **Next.js 16** (App Router) on Vercel
- **Neon** (Postgres) through **Prisma 7**
- One **passcode** keeps strangers out

How it works: [docs/design.md](docs/design.md). Screens: [docs/mockups/](docs/mockups/). The first version, on Google Sheets: [docs/design-legacy.md](docs/design-legacy.md).

## Setup

You need Node.js 22.12 or later, a Vercel account and a Neon account (you can create the Neon account during step 1).

### 1. Create the Neon database

Pick one of the two ways.

**A. Through Vercel (recommended).** Vercel creates the database and fills in the connection settings for you.

1. Open the Vercel project for this app (or import the repo first: **Add New → Project**).
2. Go to [vercel.com/marketplace/neon](https://vercel.com/marketplace/neon) and click **Install**. Create a Neon account or use an existing one, pick your team, a region close to you and the Free plan, then **Create**.
3. **Connect** the new database to this project, for the Production, Preview and Development environments.
   Optional: under *Create database branch for deployment*, tick **Preview** (not Production). Each preview deployment then gets its own copy of the data, so trying a branch never touches your real log.

   Vercel now has `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED` (direct) for the project.

**B. Directly at Neon.**

1. Sign in at [console.neon.tech](https://console.neon.tech) and create a project (any name, a region close to you).
2. Click **Connect**. Copy the connection string with **Connection pooling** on (its host has `-pooler`): this is `DATABASE_URL`. Turn pooling off and copy again: this is `DATABASE_URL_UNPOOLED`.
3. In Vercel, **Settings → Environment Variables**, add both.

### 2. A database for local development

Don't point local development at your real log. In the Neon console (with option A, open it from Vercel: **Storage → your database → Open in Neon**), go to **Branches → New branch**, name it `dev`, and copy its two connection strings as in 1B.

Then:

```bash
cp .env.example .env.local
```

Fill in `.env.local`:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | the `dev` branch's pooled string |
| `DATABASE_URL_UNPOOLED` | the `dev` branch's direct string |
| `APP_PASSWORD` | anything; leave it empty to skip the passcode locally |
| `GYM_TIMEZONE` | your time zone, e.g. `America/Edmonton`; it decides what "today" is |

Next.js and the Prisma commands both read `.env.local`. It is git-ignored; never commit it.

No internet? `npx prisma dev` runs a throwaway Postgres on your machine and prints a `postgres://…` URL; put that in `DATABASE_URL` and leave `DATABASE_URL_UNPOOLED` empty.

### 3. Create the tables and add your exercises

```bash
npm install          # also generates the Prisma client
npm run db:migrate   # creates the Exercise and Log tables
npm run db:seed      # adds the preset days and their exercises
npm run dev
```

Open <http://localhost:3000>. Running the seed again is safe: it only adds exercises that don't exist yet.

To fill the **production** database, run the same two commands once with the production branch's connection strings (Neon console, **Connect**, branch `production`) in place of the `dev` ones, then switch `.env.local` back. Migrations also run on every Vercel deploy (below); the seed does not.

### 4. Deploy

1. In Vercel, **Settings → Environment Variables**, add `APP_PASSWORD` (required: without it the app refuses to sign anyone in) and `GYM_TIMEZONE`.
2. Push to GitHub. Vercel runs `npm run vercel-build`, which applies any new migrations and then builds.
3. Seed production once if you haven't (step 3).
4. On your iPhone, open the site in Safari, sign in with the passcode, then **Share → Add to Home Screen**.

## Everyday use

**Log a workout.** On Today, tap **Start workout** for the suggested day, or **Change day** to pick another (or an empty workout, or a different date). Each exercise opens with the weight from your last set of it; tap **Log set** for every set, changing the weight between sets as you go. **Add exercise** brings in anything from your list, or a new one-off exercise (**Something new?**), which stays off your list unless you turn on **Keep in my exercise list**.

**Review or fix a day.** **History** shows a calendar. Tap a day, then **Open**: tap any set to change or delete it, **+** to add a set, or the day's name to change which preset it was.

**Change the preset days.** There is no settings screen yet; edit the `Exercise` table with Prisma Studio (`npm run db:studio`) or Neon's **Tables** view:

| To… | Change |
| --- | --- |
| add an exercise to a day | add the day's exact name to its `days` list |
| create a new day | put a new name in the `days` of its exercises |
| reorder | `position`: lower comes first |
| set a starting weight | `startWeight` (lb), used until you log it once |
| hide an exercise from search | `hidden` = true (its past sets stay) |

## Changing the database

Edit [prisma/schema.prisma](prisma/schema.prisma), then with the `dev` branch in `.env.local`:

```bash
npx prisma migrate dev --name what-changed
```

Commit the new folder under `prisma/migrations/`; the next Vercel deploy applies it to production.

## Project layout

| Path | What |
| --- | --- |
| `app/gym-app.tsx` | the app shell; screens are chosen from the URL hash (`#history`, `#day/2026-12-19`, …) |
| `app/components/` | one file per screen, plus shared UI |
| `app/api/` | JSON routes: `home`, `day`, `month`, `sets`, `exercises`, `login` |
| `lib/data.ts` | every database query |
| `lib/db.ts` | the Prisma client (Neon driver for Neon, node-postgres otherwise) |
| `prisma/` | schema, migrations, seed |
| `proxy.ts`, `lib/auth.ts` | the passcode check |

## Troubleshooting

- **"DATABASE_URL isn't set"** or **"Couldn't reach the database"**: check `.env.local` locally, or the environment variables in Vercel, then restart `npm run dev` or redeploy.
- **`prisma migrate` hangs or fails with a prepared-statement error**: it is using the pooled string. Set `DATABASE_URL_UNPOOLED` to the direct one.
- **The first request after a while is slow**: Neon's free tier pauses the database when idle; it wakes in about a second.
- **"Today" is the wrong day**: set `GYM_TIMEZONE`.

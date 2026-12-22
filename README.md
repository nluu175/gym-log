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

1. Sign in at [console.neon.tech](https://console.neon.tech) and create a project: any name, Postgres version left as is, a region close to you (Neon Auth off: the app has its own passcode). The project starts with one branch, `production`.
2. Click **Connect** (database `neondb`, role `neondb_owner` are fine), then **Show password**. Copy the string with **Connection pooling** on (its host has `-pooler`): this is `DATABASE_URL`. Turn pooling off and copy again: this is `DATABASE_URL_UNPOOLED`. You need both.
3. In Vercel, **Settings → Environment Variables**, add both as **Secret**, environment **Production**. Paste only the `postgresql://…` text: no quotes, no line breaks.

Tip: Vercel runs functions in Washington, D.C. by default. If your database is elsewhere (e.g. Oregon), set the function region to match under **Settings → Functions**.

### 2. A database for local development

Don't point local development at your real log. In the Neon console (with option A, open it from Vercel: **Storage → your database → Open in Neon**), click **Create child branch** (or **Branches → New branch**):

- **Name** `dev`, **Parent branch** `production`, **Branch data and schema**.
- **Auto-delete: Never.** The default deletes the branch after a day, and everything that uses it stops working.

Copy its two connection strings as in 1B (pooled and direct).

With option B, also add them in Vercel as `DATABASE_URL` and `DATABASE_URL_UNPOOLED` for the **Preview** environment. Preview deployments (every pushed branch) then use `dev`, and their build can run migrations. Without them a preview build fails at the migration step. (With option A and preview branching on, Vercel handles this.)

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
| `GYM_TIMEZONE` | optional, defaults to `America/Edmonton`; the time zone that decides what "today" is |

Next.js and the Prisma commands both read `.env.local`. It is git-ignored; never commit it.

No internet? `npx prisma dev` runs a throwaway Postgres on your machine and prints a `postgres://…` URL; put that in `DATABASE_URL` and leave `DATABASE_URL_UNPOOLED` empty.

### 3. Create the tables and add your exercises

```bash
npm install          # also generates the Prisma client
npm run db:migrate   # creates the Exercise and Log tables
npm run db:seed      # adds the five preset days and their exercises
npm run dev
```

Open <http://localhost:3000>. Running the seed again is safe: it only adds what's missing and never overwrites your changes.

**Production** gets its tables on the first deploy (step 4), but the exercise list has to be seeded once by hand. Use the production branch's direct string for that one command; `.env.local` stays on `dev`:

```bash
DATABASE_URL='<production direct string>' npm run db:seed
```

### 4. Deploy

1. In Vercel, **Settings → Environment Variables**, add `APP_PASSWORD` for Production and Preview (required: without it the app refuses to sign anyone in). `GYM_TIMEZONE` only if you're not in `America/Edmonton`'s time zone.
2. **Settings → Build and Deployment → Build Command**: turn **Override** on and enter `npm run vercel-build`, then **Save**. That script runs `prisma migrate deploy` and then `next build`, so every deploy applies new migrations first (production deploys to `production`, previews to `dev`). It only applies migrations that haven't run, so it is safe on every deploy.
3. Push to GitHub. In the deployment's **Build Logs**, `prisma migrate deploy` should report the migrations applied (or none pending) before the build starts.
4. Seed production once if you haven't (step 3).
5. On your iPhone, open the site in Safari, sign in with the passcode, then **Share → Add to Home Screen**.

## Everyday use

**Log a workout.** On Today, tap **Start workout** for the suggested day, or **Change day** to pick another (or an empty workout, or a different date). Each exercise opens with the weight from your last set of it; tap **Log set** for every set, changing the weight between sets as you go. **Add exercise** brings in anything from your list, or a new one-off exercise (**Something new?**), which stays off your list unless you turn on **Keep in my exercise list**.

**Review or fix a day.** **History** shows a calendar. Tap a day, then **Open**: tap any set to change or delete it, **+** to add a set, or the day's name to change which preset it was.

**Change your exercises and days.** The **Exercises** tab lists each day's exercises in order:

- Drag the handle on the left of a row to reorder a day.
- Tap an exercise to change its name, type (weight × reps or just mark done), target, start weight and which days it's on. Turn off **Show in search** to retire it; its past sets stay. Only an exercise with no logged sets can be deleted.
- **New** creates an exercise; **Add an exercise to …** puts an existing one on the day.
- **Edit day** renames the day (past workouts with that name follow), moves it earlier or later in the day list, or deletes it. **+ Day** creates a new, empty day.
- **All** lists every exercise A to Z; **Hidden** lists the retired and one-off ones.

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
| `app/api/` | JSON routes: `home`, `day`, `month`, `sets`, `exercises`, `days`, `login` |
| `lib/data.ts` | every database query |
| `lib/db.ts` | the Prisma client (Neon driver for Neon, node-postgres otherwise) |
| `prisma/` | schema, migrations, seed |
| `proxy.ts`, `lib/auth.ts` | the passcode check |

## Troubleshooting

- **"DATABASE_URL isn't set"** or **"Couldn't reach the database"**: check `.env.local` locally, or the environment variables in Vercel, then restart `npm run dev` or redeploy.
- **`prisma migrate` hangs or fails with a prepared-statement error**: it is using the pooled string. Set `DATABASE_URL_UNPOOLED` to the direct one.
- **The first request after a while is slow**: Neon's free tier pauses the database when idle; it wakes in about a second.
- **"Today" is the wrong day**: set `GYM_TIMEZONE`.
- **A preview build fails at `prisma migrate deploy`**: the Preview environment has no `DATABASE_URL` / `DATABASE_URL_UNPOOLED` (step 2).
- **A connection string leaked** (pasted somewhere, in a screenshot): in Neon, pick the branch, **Roles → neondb_owner → Reset password**. For `production`, update both variables in Vercel (secret values can't be edited: delete and add again), then **Deployments → latest → ⋯ → Redeploy**. For `dev`, update `.env.local` and the Preview variables. Each branch has its own password, but a new branch starts with its parent's.

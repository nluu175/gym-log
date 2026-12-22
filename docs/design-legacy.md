# Gym log: legacy design (Google Sheets)

> **Legacy.** This describes the original version, which used a Google Sheet as its database. The app is moving to Neon (Postgres) on the `neon-migration` branch; keep this for reference only.

A small phone-first web app for logging workouts into a Google Sheet. Pick today's session, step through its exercises, set the weight and tap **Log**: each tap adds a row to the sheet.

- **Next.js** (App Router) on Vercel
- **Google Sheets** as the database, through a service account
- A single **passcode** keeps strangers out, since the app can write to your sheet

## The sheet

The app expects two tabs:

| Tab | Columns |
| --- | --- |
| `Exercises` | Session, Exercise, Target, Type (`weight` or `done`), Notes, Start (lb) |
| `Log` | Date, Session, Exercise, Weight (lb), Sets x reps, Notes |

Each exercise starts at the last weight you logged for it, or at its `Start (lb)` value.

A blank copy of the sheet with these tabs is in [Gym Log.xlsx](Gym%20Log.xlsx).

## Run it locally

```bash
npm install
cp .env.example .env.local   # optional: without Google values it runs on sample data
npm run dev
```

## Connect your sheet

1. In [Google Cloud Console](https://console.cloud.google.com/), create a project (or pick one) and enable the **Google Sheets API**.
2. Go to **IAM & Admin → Service accounts**, create a service account, then **Keys → Add key → JSON**. This downloads a key file.
3. Open your Gym Log sheet, click **Share**, and add the service account's email (`…@….iam.gserviceaccount.com`) as an **Editor**.
4. Set these environment variables (in `.env.local`, and in Vercel under **Settings → Environment Variables**):
   - `GOOGLE_SHEET_ID`: the id from the sheet's URL
   - `GOOGLE_SERVICE_ACCOUNT_JSON`: the whole key file, pasted as is (simplest), **or** both of:
     - `GOOGLE_SERVICE_ACCOUNT_EMAIL`: `client_email` from the key file
     - `GOOGLE_PRIVATE_KEY`: `private_key` from the key file, including the `\n` sequences
   - `APP_PASSWORD`: a passcode of your choice

   A `DECODER routines::unsupported` error means the key arrived mangled, most often with quotes around it. The app strips stray quotes, but pasting the whole file into `GOOGLE_SERVICE_ACCOUNT_JSON` avoids the problem.

Never commit the key file or `.env.local` (`.gitignore` already excludes `.env*` files).

## Deploy

Import the repo in Vercel, add the environment variables above and deploy. On your iPhone, open the site in Safari and use **Share → Add to Home Screen**.

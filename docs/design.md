# Gym log: design

How the Neon version works and why. Setup is in the [README](../README.md); the screens are in [mockups/](mockups/).

## Goals

- Log a workout on a phone quickly: start, tap, done. Reviewing past days comes second.
- Several sets of one exercise in a day, each with its own weight.
- Every past set can be changed.
- One person, one passcode. No accounts.

## Data model

Two tables ([prisma/schema.prisma](../prisma/schema.prisma)).

**Exercise**: everything you can log.

| Column | Notes |
| --- | --- |
| `name` | unique, case-insensitive when creating custom exercises |
| `kind` | `weight` (weight × reps) or `done` (warm up, cardio, planks) |
| `target` | free text, e.g. `3 x 12`; the reps after the `x` pre-fill the reps field |
| `startWeight` | lb, used until the exercise has been logged once |
| `days` | the preset days it belongs to; a day exists as long as one visible exercise names it |
| `position` | order within a day |
| `hidden` | one-off custom exercises: kept for their sets, left out of search |

**Log**: one row per set.

| Column | Notes |
| --- | --- |
| `date` | the workout's calendar day (Postgres `DATE`) in `GYM_TIMEZONE` |
| `day` | the preset chosen for the workout, `""` for an empty one; the same on every row of a date |
| `exerciseId` | the exercise; an exercise with sets can't be deleted |
| `weight`, `reps` | null for `done` exercises |
| `note` | optional |

A workout is simply all the sets on one date. There is no workout table: one workout per day is enough for this app, and it keeps edits simple (changing a day's preset updates its rows; deleting a workout deletes them).

## Rules

- **Pre-filled weight and reps** for the next set: the last set of that exercise on the same day; else the last set of its most recent earlier workout; else `startWeight` and the target's reps.
- **Up next**: the preset done least recently; one never done counts as oldest. **Change day** overrides it.
- **A started workout with nothing logged** lives only in the browser (`localStorage`), so nothing is written until the first set.
- **One-off exercises** are real `Exercise` rows with `hidden = true`. Creating one with the name of an existing exercise reuses that exercise.
- **Order inside a day** comes from `position`. An exercise in two days has one position, so it can sit out of place in one of them. A third table (day, exercise, position) would fix this if it starts to matter.

## App structure

- One client page (`app/gym-app.tsx`). Screens are picked from the URL hash (`#start`, `#change/<date>`, `#day/<date>`, `#history/<yyyy-mm>`), so the phone's back gesture works and there's no server rendering to wait on.
- The day screen has two modes: **today** (live logging, preset exercises listed with a stepper) and **any other day** (review: every set as a chip, tap to edit).
- JSON route handlers under `app/api/`; all queries in `lib/data.ts`. Each route checks the passcode cookie; `proxy.ts` sends signed-out visitors to `/login`.
- Prisma 7 with a driver adapter: Neon's serverless driver when the URL is a Neon host, node-postgres otherwise (a local Postgres or `prisma dev`).
- Migrations run on every Vercel deploy (`vercel-build`); the seed runs by hand.

## Not built (yet)

- A screen to edit preset days; for now, Prisma Studio or Neon's table view (see the README).
- Importing the old Google Sheet's log.
- Charts or progress over time.
- kg.

import { db } from "@/lib/db";
import { addDays, fromDbDate, todayISO, toDbDate, weekStartISO } from "@/lib/dates";
import { Prisma } from "@/lib/generated/prisma/client";
import type { DayData, DaySummary, ExerciseFields, ExerciseInfo, Home, NewSet, Preset, SetEntry } from "@/lib/types";

/** An error the API turns into this status and message. */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Turns "unique name already taken" into a 409. */
async function uniqueName<T>(what: string, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new HttpError(409, `There's already ${what} with that name`);
    }
    throw err;
  }
}

type LogRow = { id: number; date: Date; day: string; exerciseId: number; weight: number | null; reps: number | null; note: string };

const toSet = (l: LogRow): SetEntry => ({
  id: l.id,
  date: fromDbDate(l.date),
  day: l.day,
  exerciseId: l.exerciseId,
  weight: l.weight,
  reps: l.reps,
  note: l.note,
});

function summarize(rows: { date: Date; day: string; exerciseId: number }[]): DaySummary[] {
  const byDate = new Map<string, DaySummary>();
  const ids = new Map<string, Set<number>>();
  for (const r of rows) {
    const date = fromDbDate(r.date);
    const s = byDate.get(date) ?? { date, day: r.day, exercises: 0, sets: 0 };
    const seen = ids.get(date) ?? new Set<number>();
    seen.add(r.exerciseId);
    ids.set(date, seen);
    s.sets++;
    s.exercises = seen.size;
    byDate.set(date, s);
  }
  return [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date));
}

export async function getHome(): Promise<Home> {
  const prisma = db();
  const today = todayISO();

  const [days, exercises, setCounts, lastByDay, lastByExercise, weekRows, recentDates] = await Promise.all([
    prisma.day.findMany({
      orderBy: [{ position: "asc" }, { id: "asc" }],
      include: { exercises: { orderBy: [{ position: "asc" }, { exerciseId: "asc" }], select: { exerciseId: true } } },
    }),
    prisma.exercise.findMany({ orderBy: { name: "asc" } }),
    prisma.log.groupBy({ by: ["exerciseId"], _count: { _all: true } }),
    prisma.log.groupBy({ by: ["day"], _max: { date: true } }),
    prisma.log.groupBy({ by: ["exerciseId"], where: { date: { lt: toDbDate(today) } }, _max: { date: true } }),
    prisma.log.findMany({
      where: { date: { gte: toDbDate(weekStartISO(today)), lte: toDbDate(today) } },
      select: { date: true },
      distinct: ["date"],
    }),
    prisma.log.groupBy({ by: ["date"], orderBy: { date: "desc" }, take: 5 }),
  ]);

  // The sets of each exercise's most recent earlier workout.
  const pairs = lastByExercise.filter((g) => g._max.date).map((g) => ({ exerciseId: g.exerciseId, date: g._max.date! }));
  const [previousRows, recentRows] = await Promise.all([
    pairs.length
      ? prisma.log.findMany({ where: { OR: pairs }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] })
      : Promise.resolve([] as LogRow[]),
    recentDates.length
      ? prisma.log.findMany({
          where: { date: { in: recentDates.map((d) => d.date) } },
          select: { date: true, day: true, exerciseId: true },
        })
      : Promise.resolve([]),
  ]);

  const previous = new Map<number, ExerciseInfo["previous"]>();
  for (const l of previousRows) {
    const p = previous.get(l.exerciseId) ?? { date: fromDbDate(l.date), sets: [] };
    p.sets.push({ weight: l.weight, reps: l.reps });
    previous.set(l.exerciseId, p);
  }

  const hidden = new Set(exercises.filter((e) => e.hidden).map((e) => e.id));
  const lastDate = new Map(lastByDay.map((g) => [g.day, g._max.date ? fromDbDate(g._max.date) : null]));
  const presets: Preset[] = days.map((d) => {
    const exerciseIds = d.exercises.map((x) => x.exerciseId);
    return { id: d.id, name: d.name, exerciseIds, count: exerciseIds.filter((id) => !hidden.has(id)).length, lastDate: lastDate.get(d.name) ?? null };
  });

  const dayNames = new Map<number, string[]>();
  for (const p of presets) for (const id of p.exerciseIds) dayNames.set(id, [...(dayNames.get(id) ?? []), p.name]);
  const counts = new Map(setCounts.map((g) => [g.exerciseId, g._count._all]));

  // Up next: the preset done least recently (never done counts as oldest); earlier presets win ties.
  const upNext =
    presets
      .filter((p) => p.count > 0)
      .reduce<Preset | null>((best, p) => {
        if (!best) return p;
        if (best.lastDate === null) return best;
        if (p.lastDate === null || p.lastDate < best.lastDate) return p;
        return best;
      }, null)?.name ?? null;

  return {
    today,
    presets,
    upNext,
    week: weekRows.map((r) => fromDbDate(r.date)).sort(),
    recent: summarize(recentRows),
    exercises: exercises.map((ex) => ({
      id: ex.id,
      name: ex.name,
      kind: ex.kind,
      target: ex.target,
      startWeight: ex.startWeight,
      hidden: ex.hidden,
      days: dayNames.get(ex.id) ?? [],
      sets: counts.get(ex.id) ?? 0,
      previous: previous.get(ex.id) ?? null,
    })),
  };
}

export async function getDay(date: string): Promise<DayData> {
  const rows = await db().log.findMany({ where: { date: toDbDate(date) }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
  return { date, day: rows[0]?.day ?? null, sets: rows.map(toSet) };
}

/** One summary per day with sets in the given month (yyyy-mm). */
export async function getMonth(month: string): Promise<DaySummary[]> {
  const first = `${month}-01`;
  const next = addDays(first, 32).slice(0, 7) + "-01"; // first of the next month
  const rows = await db().log.findMany({
    where: { date: { gte: toDbDate(first), lt: toDbDate(next) } },
    select: { date: true, day: true, exerciseId: true },
  });
  return summarize(rows);
}

// ---- Sets and workouts ----

export async function addSet(s: NewSet): Promise<SetEntry> {
  const row = await db().log.create({
    data: { date: toDbDate(s.date), day: s.day, exerciseId: s.exerciseId, weight: s.weight, reps: s.reps, note: s.note },
  });
  return toSet(row);
}

export async function updateSet(id: number, data: { weight?: number | null; reps?: number | null; note?: string }): Promise<SetEntry> {
  return toSet(await db().log.update({ where: { id }, data }));
}

export async function deleteSet(id: number): Promise<void> {
  await db().log.delete({ where: { id } });
}

/** Changes which day a workout on `date` was (every set that day). */
export async function setWorkoutDay(date: string, day: string): Promise<void> {
  await db().log.updateMany({ where: { date: toDbDate(date) }, data: { day } });
}

export async function deleteWorkout(date: string): Promise<void> {
  await db().log.deleteMany({ where: { date: toDbDate(date) } });
}

// ---- Exercises ----

const bareInfo = (ex: { id: number; name: string; kind: "weight" | "done"; target: string; startWeight: number | null; hidden: boolean }): ExerciseInfo => ({
  ...ex,
  days: [],
  sets: 0,
  previous: null,
});

/**
 * A custom exercise added during a workout. If one with that name exists it is reused (and shown again
 * when `keep` is set); otherwise it is created, hidden from search unless `keep` is set.
 */
export async function quickExercise(name: string, kind: "weight" | "done", keep: boolean): Promise<ExerciseInfo> {
  const prisma = db();
  const existing = await prisma.exercise.findFirst({ where: { name: { equals: name, mode: "insensitive" } } });
  if (!existing) return bareInfo(await prisma.exercise.create({ data: { name, kind, hidden: !keep } }));
  if (keep && existing.hidden) return bareInfo(await prisma.exercise.update({ where: { id: existing.id }, data: { hidden: false } }));
  return bareInfo(existing);
}

/** Puts an exercise on exactly these days; a day it joins gets it at the end. */
async function setExerciseDays(tx: Prisma.TransactionClient, exerciseId: number, dayIds: number[]) {
  await tx.dayExercise.deleteMany({ where: { exerciseId, dayId: { notIn: dayIds } } });
  const current = new Set((await tx.dayExercise.findMany({ where: { exerciseId }, select: { dayId: true } })).map((d) => d.dayId));
  for (const dayId of dayIds) {
    if (current.has(dayId)) continue;
    const last = await tx.dayExercise.aggregate({ where: { dayId }, _max: { position: true } });
    await tx.dayExercise.create({ data: { dayId, exerciseId, position: (last._max.position ?? -1) + 1 } });
  }
}

export async function createExercise(f: ExerciseFields): Promise<{ id: number }> {
  return uniqueName("an exercise", () =>
    db().$transaction(async (tx) => {
      const ex = await tx.exercise.create({
        data: { name: f.name, kind: f.kind, target: f.target, startWeight: f.startWeight, hidden: f.hidden },
      });
      await setExerciseDays(tx, ex.id, f.days);
      return { id: ex.id };
    }),
  );
}

export async function updateExercise(id: number, f: ExerciseFields): Promise<void> {
  await uniqueName("an exercise", () =>
    db().$transaction(async (tx) => {
      await tx.exercise.update({
        where: { id },
        data: { name: f.name, kind: f.kind, target: f.target, startWeight: f.startWeight, hidden: f.hidden },
      });
      await setExerciseDays(tx, id, f.days);
    }),
  );
}

/** Only exercises with no logged sets can be deleted; the others can be hidden. */
export async function deleteExercise(id: number): Promise<void> {
  const prisma = db();
  if (await prisma.log.count({ where: { exerciseId: id } })) {
    throw new HttpError(409, "It has logged sets, so it can only be hidden");
  }
  await prisma.exercise.delete({ where: { id } });
}

// ---- Days ----

export async function createDay(name: string): Promise<{ id: number }> {
  const prisma = db();
  const last = await prisma.day.aggregate({ _max: { position: true } });
  return uniqueName("a day", () =>
    prisma.day.create({ data: { name, position: (last._max.position ?? -1) + 1 }, select: { id: true } }),
  );
}

/** Renames a day, and the past workouts that carry its name. */
export async function renameDay(id: number, name: string): Promise<void> {
  await uniqueName("a day", () =>
    db().$transaction(async (tx) => {
      const day = await tx.day.findUniqueOrThrow({ where: { id } });
      if (day.name === name) return;
      await tx.day.update({ where: { id }, data: { name } });
      await tx.log.updateMany({ where: { day: day.name }, data: { day: name } });
    }),
  );
}

/** Moves a day one place earlier (-1) or later (1) in the day list. */
export async function moveDay(id: number, by: -1 | 1): Promise<void> {
  await db().$transaction(async (tx) => {
    const days = await tx.day.findMany({ orderBy: [{ position: "asc" }, { id: "asc" }], select: { id: true } });
    const i = days.findIndex((d) => d.id === id);
    const j = i + by;
    if (i < 0 || j < 0 || j >= days.length) return;
    [days[i], days[j]] = [days[j], days[i]];
    for (const [position, d] of days.entries()) await tx.day.update({ where: { id: d.id }, data: { position } });
  });
}

/** Deletes a day. Its exercises stay; past workouts keep its name. */
export async function deleteDay(id: number): Promise<void> {
  await db().day.delete({ where: { id } });
}

/** Sets a day's exercises and their order. */
export async function setDayExercises(dayId: number, exerciseIds: number[]): Promise<void> {
  await db().$transaction([
    db().dayExercise.deleteMany({ where: { dayId } }),
    db().dayExercise.createMany({ data: [...new Set(exerciseIds)].map((exerciseId, position) => ({ dayId, exerciseId, position })) }),
  ]);
}

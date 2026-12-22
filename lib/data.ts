import { db } from "@/lib/db";
import { addDays, fromDbDate, todayISO, toDbDate, weekStartISO } from "@/lib/dates";
import type { DayData, DaySummary, ExerciseInfo, Home, NewSet, Preset, SetEntry } from "@/lib/types";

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

  const [exercises, lastByDay, lastByExercise, weekRows, recentDates] = await Promise.all([
    prisma.exercise.findMany({ orderBy: [{ position: "asc" }, { id: "asc" }] }),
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

  // Presets: every day named on a visible exercise, in the order of their first exercise.
  const presetMap = new Map<string, Preset>();
  const lastDate = new Map(lastByDay.map((g) => [g.day, g._max.date ? fromDbDate(g._max.date) : null]));
  for (const ex of exercises) {
    if (ex.hidden) continue;
    for (const day of ex.days) {
      const p = presetMap.get(day) ?? { name: day, count: 0, lastDate: lastDate.get(day) ?? null };
      p.count++;
      presetMap.set(day, p);
    }
  }
  const presets = [...presetMap.values()];

  // Up next: the preset done least recently (never done counts as oldest); earlier presets win ties.
  const upNext =
    presets.reduce<Preset | null>((best, p) => {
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
      days: ex.days,
      position: ex.position,
      hidden: ex.hidden,
      startWeight: ex.startWeight,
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

/** Renames the workout on a date (every set that day). */
export async function renameDay(date: string, day: string): Promise<void> {
  await db().log.updateMany({ where: { date: toDbDate(date) }, data: { day } });
}

export async function deleteDay(date: string): Promise<void> {
  await db().log.deleteMany({ where: { date: toDbDate(date) } });
}

/**
 * A custom exercise. If one with that name exists it is reused (and shown again when `keep` is set);
 * otherwise it is created, hidden from the picker unless `keep` is set.
 */
export async function createExercise(name: string, kind: "weight" | "done", keep: boolean): Promise<ExerciseInfo> {
  const prisma = db();
  const existing = await prisma.exercise.findFirst({ where: { name: { equals: name, mode: "insensitive" } } });
  const ex = existing
    ? keep && existing.hidden
      ? await prisma.exercise.update({ where: { id: existing.id }, data: { hidden: false } })
      : existing
    : await prisma.exercise.create({
        data: { name, kind, hidden: !keep, position: ((await prisma.exercise.aggregate({ _max: { position: true } }))._max.position ?? 0) + 1 },
      });
  return {
    id: ex.id,
    name: ex.name,
    kind: ex.kind,
    target: ex.target,
    days: ex.days,
    position: ex.position,
    hidden: ex.hidden,
    startWeight: ex.startWeight,
    previous: null,
  };
}

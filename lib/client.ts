// Browser-side helpers shared by the screens.
import type { ExerciseInfo, SetEntry } from "@/lib/types";

/** fetch + JSON with the API's error messages; a 401 sends you to the login page. */
export async function api<T>(path: string, init?: { method?: string; json?: unknown }): Promise<T> {
  const res = await fetch(path, {
    method: init?.method ?? "GET",
    cache: "no-store",
    headers: init?.json !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: init?.json !== undefined ? JSON.stringify(init.json) : undefined,
  });
  if (res.status === 401) {
    window.location.replace(new URL("/login", window.location.href));
    throw new Error("Not signed in");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Something went wrong");
  return data as T;
}

const fmt = (iso: string, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(undefined, { ...opts, timeZone: "UTC" }).format(new Date(iso + "T00:00:00Z"));

export const longDate = (iso: string) => fmt(iso, { weekday: "long", month: "short", day: "numeric" });
export const shortDate = (iso: string) => fmt(iso, { weekday: "short", month: "short", day: "numeric" });
export const monthLabel = (month: string) => fmt(month + "-01", { month: "long", year: "numeric" });
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
export const dayName = (day: string | null | undefined) => day || "Workout";

/** The reps a target like "3 x 12" asks for. */
export function targetReps(target: string): number | null {
  const m = /x\s*(\d+)/i.exec(target);
  return m ? Number(m[1]) : null;
}

/**
 * What to pre-fill for the next set: the last set of this exercise on the day being edited,
 * else its most recent earlier workout, else its start weight and target reps.
 */
export function prefill(ex: ExerciseInfo, daySets: SetEntry[]): { weight: number | null; reps: number | null } {
  const same = daySets.filter((s) => s.exerciseId === ex.id);
  const last = same.at(-1) ?? ex.previous?.sets.at(-1);
  if (ex.kind === "done") return { weight: null, reps: null };
  return {
    weight: last?.weight ?? ex.startWeight ?? 0,
    reps: last?.reps ?? targetReps(ex.target),
  };
}

/** "115, 120, 120" */
export const weightsText = (sets: { weight: number | null }[]) =>
  sets.map((s) => (s.weight === null ? "done" : String(s.weight))).join(", ");

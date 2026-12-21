"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Exercise, LogEntry, Plan } from "@/lib/types";

const STEP = 5; // lb per tap
const SESSION_KEY = "gym-log:session";

export default function GymApp() {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sessionIdx, setSessionIdx] = useState(0);
  // Which exercise is expanded, per session. Unset means "the first one not logged today".
  const [openPick, setOpenPick] = useState<{ session: string; exercise: string | null } | null>(null);
  const [weights, setWeights] = useState<Record<string, number>>({});
  const [reps, setReps] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [noteOpen, setNoteOpen] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState<string | null>(null);

  const router = useRouter();

  const load = useCallback(async () => {
    setError(null);
    const res = await fetch("/api/plan", { cache: "no-store" });
    if (res.status === 401) return router.replace("/login");
    const data = await res.json();
    if (!res.ok) return setError(data.error ?? "Couldn't load your plan");
    try {
      const saved = Number(localStorage.getItem(SESSION_KEY));
      if (Number.isInteger(saved) && saved >= 0) setSessionIdx(saved);
    } catch {}
    setPlan(data);
  }, [router]);

  useEffect(() => {
    // Fetching on mount; state is set after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const session = plan?.sessions[Math.min(sessionIdx, plan.sessions.length - 1)];

  const doneEntry = useCallback(
    (ex: Exercise): LogEntry | undefined =>
      plan?.todayLog.findLast((e) => e.session === session?.name && e.exercise === ex.name),
    [plan, session],
  );

  const open =
    openPick && openPick.session === session?.name
      ? openPick.exercise
      : (session?.exercises.find((ex) => !doneEntry(ex))?.name ?? null);
  const setOpen = (exercise: string | null) => session && setOpenPick({ session: session.name, exercise });

  const doneCount = useMemo(() => session?.exercises.filter((ex) => doneEntry(ex)).length ?? 0, [session, doneEntry]);

  function pickSession(i: number) {
    setSessionIdx(i);
    try {
      localStorage.setItem(SESSION_KEY, String(i));
    } catch {}
  }

  async function log(ex: Exercise) {
    if (!plan || !session) return;
    const weight = ex.kind === "weight" ? (weights[ex.name] ?? ex.last ?? 0) : null;
    const entry = { session: session.name, exercise: ex.name, weight, reps: reps[ex.name] ?? ex.target, note: notes[ex.name] ?? "" };
    setSaving(ex.name);
    setError(null);
    try {
      const res = await fetch("/api/log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(entry),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't save");
      const sessions = plan.sessions.map((s) => ({
        ...s,
        exercises: s.exercises.map((e) => (e.name === ex.name && weight !== null ? { ...e, last: weight } : e)),
      }));
      const firstToday = plan.todayLog.length === 0;
      setPlan({
        ...plan,
        sessions,
        todayLog: [...plan.todayLog, data as LogEntry],
        daysThisWeek: plan.daysThisWeek + (firstToday ? 1 : 0),
      });
      setNotes({ ...notes, [ex.name]: "" });
      setNoteOpen({ ...noteOpen, [ex.name]: false });
      // Move on to the next exercise that isn't logged yet.
      const i = session.exercises.indexOf(ex);
      const next = [...session.exercises.slice(i + 1), ...session.exercises.slice(0, i)].find(
        (e) => !plan.todayLog.some((t) => t.session === session.name && t.exercise === e.name),
      );
      setOpen(next?.name ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save");
    } finally {
      setSaving(null);
    }
  }

  if (!plan) {
    return (
      <main className="flex flex-1 items-center justify-center p-6 text-zinc-400">
        {error ? (
          <div className="text-center">
            <p className="mb-4">{error}</p>
            <button onClick={load} className="rounded-full bg-zinc-800 px-5 py-2.5 text-zinc-100">
              Try again
            </button>
          </div>
        ) : (
          "Loading your plan…"
        )}
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pb-10 pt-[max(1.25rem,env(safe-area-inset-top))]">
      <header className="mb-5 flex items-end justify-between">
        <div>
          <p className="text-sm text-zinc-400">{formatDay(plan.today)}</p>
          <h1 className="text-2xl font-semibold tracking-tight">Gym log</h1>
        </div>
        <p className="text-right text-sm text-zinc-400">
          <span className="text-lg font-semibold text-lime-300">{plan.daysThisWeek}</span>{" "}
          {plan.daysThisWeek === 1 ? "day" : "days"} this week
        </p>
      </header>

      <nav className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {plan.sessions.map((s, i) => (
          <button
            key={s.name}
            onClick={() => pickSession(i)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition ${
              s === session ? "bg-lime-300 text-zinc-950" : "bg-zinc-900 text-zinc-300 active:bg-zinc-800"
            }`}
          >
            {s.name}
          </button>
        ))}
      </nav>

      {session && (
        <>
          <div className="mb-3 flex items-center justify-between text-sm text-zinc-400">
            <span>
              {doneCount} of {session.exercises.length} done today
            </span>
            <div className="flex gap-1" aria-hidden>
              {session.exercises.map((ex) => (
                <span key={ex.name} className={`h-1.5 w-4 rounded-full ${doneEntry(ex) ? "bg-lime-300" : "bg-zinc-800"}`} />
              ))}
            </div>
          </div>

          <ul className="flex flex-col gap-2">
            {session.exercises.map((ex) => {
              const done = doneEntry(ex);
              const isOpen = open === ex.name;
              const weight = weights[ex.name] ?? ex.last ?? 0;
              return (
                <li key={ex.name} className={`rounded-2xl ${isOpen ? "bg-zinc-900 ring-1 ring-zinc-700" : "bg-zinc-900/60"}`}>
                  <button
                    onClick={() => setOpen(isOpen ? null : ex.name)}
                    className="flex w-full items-center gap-3 px-4 py-3.5 text-left"
                    aria-expanded={isOpen}
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs ${
                        done ? "border-lime-300 bg-lime-300 text-zinc-950" : "border-zinc-600"
                      }`}
                      aria-label={done ? "Done" : "Not done"}
                    >
                      {done ? "✓" : ""}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate font-medium ${done ? "text-zinc-400" : ""}`}>{ex.name}</span>
                      <span className="block text-sm text-zinc-500">
                        {ex.target || "No weight"}
                        {ex.kind === "weight" && ex.last !== null ? ` · last ${ex.last} lb` : ""}
                      </span>
                      {done?.note && <span className="mt-0.5 block truncate text-sm italic text-zinc-400">{done.note}</span>}
                    </span>
                    {done && (
                      <span className="text-sm font-medium text-lime-300">{done.weight !== null ? `${done.weight} lb` : "Done"}</span>
                    )}
                  </button>

                  {isOpen && (
                    <div className="flex flex-col gap-3 px-4 pb-4">
                      {ex.kind === "weight" && (
                        <div className="flex items-center gap-3">
                          <Stepper label="Less weight" onClick={() => setWeights({ ...weights, [ex.name]: Math.max(0, weight - STEP) })}>
                            −
                          </Stepper>
                          <label className="flex flex-1 items-baseline justify-center gap-1 rounded-xl bg-zinc-950 py-2">
                            <input
                              type="number"
                              inputMode="decimal"
                              value={weight}
                              onChange={(e) => setWeights({ ...weights, [ex.name]: Math.max(0, Number(e.target.value) || 0) })}
                              className="w-20 bg-transparent text-center text-3xl font-semibold tabular-nums outline-none"
                              aria-label="Weight in lb"
                            />
                            <span className="text-zinc-500">lb</span>
                          </label>
                          <Stepper label="More weight" onClick={() => setWeights({ ...weights, [ex.name]: weight + STEP })}>
                            +
                          </Stepper>
                        </div>
                      )}
                      {noteOpen[ex.name] ? (
                        <input
                          autoFocus
                          value={notes[ex.name] ?? ""}
                          onChange={(e) => setNotes({ ...notes, [ex.name]: e.target.value })}
                          placeholder="40 / 45 / 50, last set to failure"
                          aria-label="Note"
                          maxLength={300}
                          className="rounded-xl bg-zinc-950 px-4 py-3 text-zinc-200 outline-none placeholder:text-zinc-600 focus:ring-1 focus:ring-zinc-600"
                        />
                      ) : (
                        <button
                          onClick={() => setNoteOpen({ ...noteOpen, [ex.name]: true })}
                          className="self-start py-1 text-sm text-zinc-400 underline-offset-4 active:text-zinc-200 hover:underline"
                        >
                          + Add note
                        </button>
                      )}
                      <div className="flex gap-2">
                        <input
                          value={reps[ex.name] ?? ex.target}
                          onChange={(e) => setReps({ ...reps, [ex.name]: e.target.value })}
                          placeholder="Sets x reps"
                          aria-label="Sets x reps"
                          className="w-32 rounded-xl bg-zinc-950 px-3 text-center text-zinc-300 outline-none focus:ring-1 focus:ring-zinc-600"
                        />
                        <button
                          onClick={() => log(ex)}
                          disabled={saving !== null}
                          className="flex-1 rounded-xl bg-lime-300 py-3 font-semibold text-zinc-950 active:bg-lime-400 disabled:opacity-60"
                        >
                          {saving === ex.name ? "Saving…" : ex.kind === "weight" ? `Log ${weight} lb` : "Done"}
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          {doneCount === session.exercises.length && (
            <p className="mt-6 text-center text-zinc-400">{session.name} done. Nice work.</p>
          )}
        </>
      )}

      {error && (
        <p role="alert" className="fixed inset-x-4 bottom-6 mx-auto max-w-md rounded-xl bg-red-950 px-4 py-3 text-sm text-red-200">
          {error}
        </p>
      )}
    </main>
  );
}

function Stepper({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className="h-12 w-12 shrink-0 rounded-full bg-zinc-800 text-2xl text-zinc-100 active:bg-zinc-700"
    >
      {children}
    </button>
  );
}

function formatDay(iso: string) {
  return new Intl.DateTimeFormat(undefined, { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" }).format(
    new Date(iso + "T00:00:00Z"),
  );
}

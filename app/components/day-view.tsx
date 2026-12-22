"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, dayName, prefill, shortDate, weightsText } from "@/lib/client";
import type { DayData, ExerciseInfo, Home, SetEntry } from "@/lib/types";
import { AddExercise } from "./add-exercise";
import { SetSheet, type SetValues } from "./set-sheet";
import { BackIcon, CheckIcon, DownIcon, EditIcon, ErrorToast, PlusIcon, Stepper } from "./ui";

type SheetState = { exerciseId: number; set: SetEntry | null } | null;
type Draft = { weight: number | null; reps: number | null; note: string; noteOpen: boolean };

/**
 * One day's workout. Today it is the live logging screen (preset exercises with a weight stepper);
 * any other day it is the review screen, where every set can be changed.
 */
export function DayView({
  date,
  home,
  activeDay,
  onChanged,
}: {
  date: string;
  home: Home;
  /** The preset picked for a workout started today with nothing logged yet. */
  activeDay: string | null;
  /** Called after any change, so the home screen can refresh. */
  onChanged: () => void;
}) {
  const live = date === home.today;
  const [data, setData] = useState<DayData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [custom, setCustom] = useState<ExerciseInfo[]>([]); // exercises made on this screen
  const [extras, setExtras] = useState<number[]>([]); // added to this workout, nothing logged yet
  const [openPick, setOpenPick] = useState<number | null | undefined>(undefined); // undefined = first not done
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const [sheet, setSheet] = useState<SheetState>(null);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await api<DayData>(`/api/day?date=${date}`));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't load this day");
    }
  }, [date]);

  useEffect(() => {
    // Fetching on mount; state is set after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const sets = useMemo(() => data?.sets ?? [], [data]);
  const day = data?.day ?? (live ? activeDay : null) ?? "";
  const exercises = useMemo(() => [...home.exercises, ...custom.filter((c) => !home.exercises.some((e) => e.id === c.id))], [home, custom]);
  const byId = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  const setsOf = useCallback((id: number) => sets.filter((s) => s.exerciseId === id), [sets]);

  // Live: the preset's exercises first. Then anything logged that day, then exercises just added.
  const order = useMemo(() => {
    const ids: number[] = [];
    if (live && day) {
      const preset = home.presets.find((p) => p.name === day);
      for (const id of preset?.exerciseIds ?? []) if (!byId.get(id)?.hidden) ids.push(id);
    }
    for (const s of sets) ids.push(s.exerciseId);
    ids.push(...extras);
    return [...new Set(ids)].filter((id) => byId.has(id)).map((id) => byId.get(id)!);
  }, [live, day, home, sets, extras, byId]);

  const open = openPick === undefined ? (order.find((ex) => setsOf(ex.id).length === 0)?.id ?? null) : openPick;
  const doneCount = order.filter((ex) => setsOf(ex.id).length > 0).length;

  function draftFor(ex: ExerciseInfo): Draft {
    return drafts[ex.id] ?? { ...prefill(ex, sets), note: "", noteOpen: false };
  }
  const setDraft = (ex: ExerciseInfo, d: Partial<Draft>) => setDrafts((all) => ({ ...all, [ex.id]: { ...draftFor(ex), ...d } }));

  async function run(action: () => Promise<void>) {
    setSaving(true);
    setError(null);
    try {
      await action();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save");
    } finally {
      setSaving(false);
    }
  }

  const addSet = (ex: ExerciseInfo, v: SetValues) =>
    run(async () => {
      const created = await api<SetEntry>("/api/sets", {
        method: "POST",
        json: { date, day, exerciseId: ex.id, weight: ex.kind === "weight" ? v.weight : null, reps: ex.kind === "weight" ? v.reps : null, note: v.note },
      });
      setData((d) => ({ date, day: d?.day ?? day, sets: [...(d?.sets ?? []), created] }));
      setExtras((x) => x.filter((id) => id !== ex.id));
      // Next set starts from this one; a "done" exercise moves on to the next.
      setDrafts((all) => {
        const rest = { ...all };
        delete rest[ex.id];
        return rest;
      });
      if (live) setOpenPick(ex.kind === "done" ? undefined : ex.id);
      setSheet(null);
    });

  const saveSet = (set: SetEntry, v: SetValues) =>
    run(async () => {
      const updated = await api<SetEntry>(`/api/sets/${set.id}`, { method: "PATCH", json: v });
      setData((d) => d && { ...d, sets: d.sets.map((s) => (s.id === set.id ? updated : s)) });
      setSheet(null);
    });

  const removeSet = (set: SetEntry) =>
    run(async () => {
      await api(`/api/sets/${set.id}`, { method: "DELETE" });
      setData((d) => d && { ...d, sets: d.sets.filter((s) => s.id !== set.id) });
      setSheet(null);
    });

  const removeDay = () => {
    if (!confirm(`Delete the whole workout on ${shortDate(date)}? This can’t be undone.`)) return;
    run(async () => {
      await api(`/api/day?date=${date}`, { method: "DELETE" });
      window.location.hash = "#history";
    });
  };

  function picked(ex: ExerciseInfo, created: boolean) {
    if (created) setCustom((c) => [...c, ex]);
    setAdding(false);
    if (!order.some((o) => o.id === ex.id)) setExtras((x) => [...x, ex.id]);
    if (live) setOpenPick(ex.id);
    else setSheet({ exerciseId: ex.id, set: null });
  }

  const sheetEx = sheet ? byId.get(sheet.exerciseId) : undefined;
  const sheetSets = sheet ? setsOf(sheet.exerciseId) : [];

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3.5 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-10">
      <header className="flex items-center gap-2">
        <a href={live ? "#" : "#history"} aria-label={live ? "Back to today" : "Back to history"} className="-ml-2 flex h-11 w-11 items-center justify-center">
          <BackIcon className="h-5.5 w-5.5" />
        </a>
        <div className="min-w-0 flex-1">
          <h1>
            <a href={`#change/${date}`} className="inline-flex items-center gap-1 text-xl font-semibold tracking-tight">
              {dayName(day)}
              <DownIcon className="h-4 w-4 text-zinc-400" />
              <span className="sr-only">, change day</span>
            </a>
          </h1>
          <p className="text-sm text-zinc-400">
            {shortDate(date)} · {live && day ? `${doneCount} of ${order.length} done · ` : ""}
            {sets.length} {sets.length === 1 ? "set" : "sets"}
          </p>
        </div>
        {live && (
          <a href="#" className="flex h-10 items-center rounded-full bg-zinc-800 px-4 font-semibold">
            Finish
          </a>
        )}
      </header>

      {!data && !error && <p className="py-10 text-center text-zinc-400">Loading…</p>}
      {data && !live && <p className="text-sm text-zinc-400">{sets.length ? "Tap a set to change it." : "Nothing logged on this day yet."}</p>}

      {data && (
        <ul className="flex flex-col gap-2">
          {order.map((ex) => {
            const mine = setsOf(ex.id);
            const isOpen = live && open === ex.id;
            const d = draftFor(ex);
            const lastNote = mine.findLast((s) => s.note)?.note;

            if (!live) {
              return (
                <li key={ex.id} className="flex flex-col gap-2.5 rounded-[18px] bg-zinc-900 px-3.5 pt-3.5 pb-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold">{ex.name}</span>
                    {lastNote && <span className="max-w-40 truncate text-sm text-zinc-400 italic">{lastNote}</span>}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {mine.map((s, i) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSheet({ exerciseId: ex.id, set: s })}
                        aria-label={`Edit set ${i + 1}`}
                        className="flex h-10 items-center rounded-xl bg-zinc-950 px-2.5 text-[15px] font-semibold tabular-nums active:bg-zinc-800"
                      >
                        {s.weight === null ? "Done" : `${s.weight} × ${s.reps ?? "–"}`}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setSheet({ exerciseId: ex.id, set: null })}
                      aria-label={`Add a set to ${ex.name}`}
                      className="h-10 min-w-11 rounded-xl border border-dashed border-zinc-700 px-3 text-lg text-zinc-400"
                    >
                      +
                    </button>
                  </div>
                </li>
              );
            }

            const done = mine.length > 0;
            return (
              <li key={ex.id} className={`rounded-[18px] ${isOpen ? "bg-zinc-900 ring-1 ring-zinc-700" : "bg-zinc-900/60"}`}>
                <button
                  type="button"
                  onClick={() => setOpenPick(isOpen ? null : ex.id)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-left"
                >
                  {ex.kind === "done" || !done ? (
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${done ? "bg-lime-300 text-zinc-950" : "border-[1.5px] border-zinc-600"}`}
                      aria-label={done ? "Done" : "Not started"}
                    >
                      {done && <CheckIcon className="h-3.5 w-3.5" />}
                    </span>
                  ) : (
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-lime-300 text-xs font-bold text-lime-300"
                      aria-label={`${mine.length} sets logged`}
                    >
                      {mine.length}
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate font-medium ${done && !isOpen ? "text-zinc-300" : ""} ${isOpen ? "font-semibold" : ""}`}>{ex.name}</span>
                    <span className="block truncate text-sm text-zinc-400">
                      {[
                        ex.target && (isOpen ? `Target ${ex.target}` : ex.target),
                        ex.kind === "weight" &&
                          (isOpen && ex.previous ? `last time ${weightsText(ex.previous.sets)}` : !done && d.weight ? `${ex.previous ? "last" : "start"} ${d.weight} lb` : ""),
                      ]
                        .filter(Boolean)
                        .join(" · ") || (ex.kind === "done" && !done ? "Mark when done" : "")}
                    </span>
                  </span>
                  {done && !isOpen && ex.kind === "done" && <span className="text-sm font-medium text-lime-300">Done</span>}
                  {done && !isOpen && ex.kind === "weight" && (
                    // One column per set: weight over reps, so each pair reads at a glance.
                    <span className="flex shrink-0 gap-2.5 tabular-nums">
                      <span className="sr-only">{mine.map((s) => `${s.weight ?? 0} lb × ${s.reps ?? "–"}`).join(", ")}</span>
                      {mine.map((s) => (
                        <span key={s.id} className="flex flex-col items-end leading-tight" aria-hidden>
                          <span className="text-sm font-medium text-lime-300">{s.weight ?? 0}</span>
                          <span className="text-xs text-zinc-400">{s.reps ?? "–"}</span>
                        </span>
                      ))}
                    </span>
                  )}
                </button>

                {isOpen && (
                  <div className="flex flex-col gap-3 px-4 pb-4">
                    {mine.length > 0 && (
                      <ol className="flex flex-col gap-1">
                        {mine.map((s, i) => (
                          <li key={s.id}>
                            <button
                              type="button"
                              onClick={() => setSheet({ exerciseId: ex.id, set: s })}
                              className="flex min-h-10 w-full items-center gap-3 rounded-xl bg-zinc-950 px-3 text-left text-[15px] active:bg-zinc-800"
                            >
                              <span className="w-10 text-sm text-zinc-400">Set {i + 1}</span>
                              <span className="min-w-0 flex-1 truncate font-semibold tabular-nums">
                                {s.weight === null ? "Done" : `${s.weight} lb`}
                                {s.reps !== null && <span className="font-normal text-zinc-400"> × {s.reps}</span>}
                                {s.note && <span className="font-normal text-zinc-400 italic"> · {s.note}</span>}
                              </span>
                              <EditIcon className="h-4 w-4 text-zinc-400" />
                              <span className="sr-only">Edit</span>
                            </button>
                          </li>
                        ))}
                      </ol>
                    )}

                    {ex.kind === "weight" && (
                      <Stepper label="weight" unit="lb" step={5} decimal value={d.weight} onChange={(weight) => setDraft(ex, { weight })} />
                    )}

                    {d.noteOpen ? (
                      <input
                        autoFocus
                        value={d.note}
                        onChange={(e) => setDraft(ex, { note: e.target.value })}
                        placeholder="Felt easy, go up next time"
                        aria-label="Note"
                        maxLength={300}
                        className="h-12 rounded-xl bg-zinc-950 px-4 outline-none placeholder:text-zinc-500 focus:ring-1 focus:ring-zinc-600"
                      />
                    ) : null}

                    {(ex.kind === "weight" || !done) && (
                      <div className="flex gap-2">
                        {ex.kind === "weight" && (
                          <label className="flex h-13 w-26 shrink-0 items-center justify-center gap-1 rounded-2xl bg-zinc-950">
                            <span className="text-zinc-400">×</span>
                            <input
                              type="number"
                              inputMode="numeric"
                              value={d.reps ?? ""}
                              onChange={(e) => setDraft(ex, { reps: e.target.value === "" ? null : Math.max(0, Math.round(Number(e.target.value)) || 0) })}
                              aria-label="Reps"
                              className="w-9 bg-transparent text-center text-xl font-semibold outline-none"
                            />
                            <span className="text-sm text-zinc-400">reps</span>
                          </label>
                        )}
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => addSet(ex, d)}
                          className="h-13 flex-1 rounded-2xl bg-lime-300 text-[17px] font-semibold text-zinc-950 active:bg-lime-400 disabled:opacity-60"
                        >
                          {saving ? "Saving…" : ex.kind === "weight" ? `Log set ${mine.length + 1} · ${d.weight ?? 0} lb` : "Mark done"}
                        </button>
                      </div>
                    )}

                    {!d.noteOpen && (
                      <button type="button" onClick={() => setDraft(ex, { noteOpen: true })} className="self-start py-1 text-sm text-zinc-400 active:text-zinc-200">
                        + Add note
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {data && (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-dashed border-zinc-700 font-medium text-zinc-300 active:bg-zinc-900"
        >
          <PlusIcon className="h-4 w-4" />
          {live ? "Add exercise" : "Add exercise to this day"}
        </button>
      )}

      {live && day && order.length > 0 && doneCount === order.length && (
        <p className="mt-4 text-center text-zinc-400">{dayName(day)} done. Nice work.</p>
      )}

      {data && !live && sets.length > 0 && (
        <button type="button" onClick={removeDay} disabled={saving} className="mt-6 min-h-11 text-sm font-medium text-red-400">
          Delete this workout
        </button>
      )}

      {adding && <AddExercise exercises={exercises} exclude={new Set(order.map((o) => o.id))} onPick={picked} onClose={() => setAdding(false)} />}

      {sheet && sheetEx && (
        <SetSheet
          key={sheet.set?.id ?? `new-${sheet.exerciseId}`}
          exercise={sheetEx}
          date={date}
          editing={sheet.set !== null}
          setNumber={sheet.set ? sheetSets.indexOf(sheet.set) + 1 : sheetSets.length + 1}
          setCount={sheetSets.length}
          initial={sheet.set ? { weight: sheet.set.weight, reps: sheet.set.reps, note: sheet.set.note } : { ...prefill(sheetEx, sets), note: "" }}
          saving={saving}
          onSave={(v) => (sheet.set ? saveSet(sheet.set, v) : addSet(sheetEx, v))}
          onDelete={sheet.set ? () => removeSet(sheet.set!) : undefined}
          onClose={() => setSheet(null)}
        />
      )}

      <ErrorToast message={error} />
    </main>
  );
}

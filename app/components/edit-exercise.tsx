"use client";

import { useState } from "react";
import { api, plural, shortDate } from "@/lib/client";
import type { ExerciseInfo, Home, Kind } from "@/lib/types";
import { BackIcon, CheckIcon, ErrorToast } from "./ui";

/** Create an exercise (no `exercise`) or edit one: name, type, target, start weight, days, hidden. */
export function EditExercise({
  home,
  exercise,
  startDayId,
  onChanged,
}: {
  home: Home;
  exercise: ExerciseInfo | null;
  /** For a new exercise: the day it was created from. */
  startDayId: number | null;
  onChanged: () => Promise<void>;
}) {
  const inDays = exercise
    ? home.presets.filter((p) => p.exerciseIds.includes(exercise.id)).map((p) => p.id)
    : startDayId !== null
      ? [startDayId]
      : [];
  const [name, setName] = useState(exercise?.name ?? "");
  const [kind, setKind] = useState<Kind>(exercise?.kind ?? "weight");
  const [target, setTarget] = useState(exercise?.target ?? (exercise ? "" : "3 x 12"));
  const [startWeight, setStartWeight] = useState(exercise?.startWeight != null ? String(exercise.startWeight) : "");
  const [days, setDays] = useState<number[]>(inDays);
  const [hidden, setHidden] = useState(exercise?.hidden ?? false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const back = () => {
    if (window.history.length > 1) window.history.back();
    else window.location.hash = "#exercises";
  };

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      await onChanged();
      back();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save");
      setBusy(false);
    }
  }

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError("Give the exercise a name");
    const json = { name, kind, target, startWeight: startWeight.trim() === "" ? null : Number(startWeight), hidden, days };
    run(async () => {
      if (exercise) await api(`/api/exercises/${exercise.id}`, { method: "PUT", json });
      else await api("/api/exercises", { method: "POST", json: { ...json, full: true } });
    });
  };

  const remove = () => {
    if (!exercise || !confirm(`Delete “${exercise.name}”? This can’t be undone.`)) return;
    run(() => api(`/api/exercises/${exercise.id}`, { method: "DELETE" }));
  };

  const last = exercise?.previous;
  const lastWeight = last?.sets.at(-1)?.weight;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-10">
      <form onSubmit={save} className="flex flex-col gap-4.5">
        <header className="flex items-center justify-between">
          <button type="button" onClick={back} className="-ml-1.5 flex min-h-11 items-center gap-0.5 font-medium text-lime-300">
            <BackIcon className="h-5.5 w-5.5" />
            Exercises
          </button>
          <button disabled={busy} className="flex h-10 items-center rounded-full bg-lime-300 px-4.5 font-semibold text-zinc-950 disabled:opacity-60">
            {busy ? "Saving…" : "Save"}
          </button>
        </header>

        <label className="flex flex-col gap-2">
          <span className="text-sm text-zinc-400">Name</span>
          <input
            autoFocus={!exercise}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            placeholder="e.g. Incline Bench Press"
            className="h-12 rounded-2xl bg-zinc-900 px-3.5 text-[17px] font-semibold outline-none placeholder:font-normal placeholder:text-zinc-500 focus:ring-1 focus:ring-zinc-600"
          />
        </label>

        <div className="flex flex-col gap-2">
          <span className="text-sm text-zinc-400">Tracks</span>
          <div role="radiogroup" aria-label="Tracks" className="grid grid-cols-2 gap-1.5 rounded-2xl bg-zinc-900 p-1">
            {(
              [
                ["weight", "Weight × reps"],
                ["done", "Just mark done"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={kind === k}
                onClick={() => setKind(k)}
                className={`h-10 rounded-xl text-sm ${kind === k ? "bg-zinc-700 font-semibold" : "font-medium text-zinc-400"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="flex flex-col gap-2">
            <span className="text-sm text-zinc-400">Target</span>
            <input
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              maxLength={40}
              placeholder={kind === "done" ? "e.g. 15 min" : "e.g. 3 x 12"}
              className="h-12 min-w-0 rounded-2xl bg-zinc-900 px-3.5 outline-none placeholder:text-zinc-500 focus:ring-1 focus:ring-zinc-600"
            />
          </label>
          {kind === "weight" && (
            <label className="flex flex-col gap-2">
              <span className="text-sm text-zinc-400">Start weight</span>
              <span className="flex h-12 items-center gap-1 rounded-2xl bg-zinc-900 px-3.5 focus-within:ring-1 focus-within:ring-zinc-600">
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  value={startWeight}
                  onChange={(e) => setStartWeight(e.target.value)}
                  placeholder="none"
                  aria-label="Start weight in lb"
                  className="w-full min-w-0 bg-transparent outline-none placeholder:text-zinc-500"
                />
                <span className="text-sm text-zinc-400">lb</span>
              </span>
            </label>
          )}
        </div>
        {kind === "weight" && (
          <p className="-mt-2 text-sm text-zinc-400">
            Start weight is used until the first set.
            {last && lastWeight != null ? ` Last logged: ${lastWeight} lb on ${shortDate(last.date)}.` : ""}
          </p>
        )}

        <div className="flex flex-col gap-2">
          <span className="text-sm text-zinc-400">Days</span>
          <div className="flex flex-wrap gap-2">
            {home.presets.map((p) => {
              const on = days.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setDays(on ? days.filter((d) => d !== p.id) : [...days, p.id])}
                  className={`flex h-10 items-center gap-1.5 rounded-full px-3.5 text-sm ${
                    on ? "bg-lime-300 font-semibold text-zinc-950" : "border border-zinc-700 font-medium text-zinc-300"
                  }`}
                >
                  {on && <CheckIcon className="h-3.5 w-3.5" />}
                  {p.name}
                </button>
              );
            })}
            {home.presets.length === 0 && <p className="text-sm text-zinc-400">No days yet.</p>}
          </div>
        </div>

        <label className="flex min-h-12 items-center gap-3 rounded-2xl bg-zinc-900 px-3.5 py-2">
          <span className="flex-1">
            <span className="block text-[15px]">Show in search</span>
            <span className="block text-sm text-zinc-400">Off hides it; its past sets stay</span>
          </span>
          <input type="checkbox" checked={!hidden} onChange={(e) => setHidden(!e.target.checked)} className="peer sr-only" />
          <span aria-hidden className="flex h-7 w-12 rounded-full bg-zinc-700 p-0.75 transition peer-checked:bg-lime-300 peer-focus-visible:ring-2 peer-focus-visible:ring-zinc-400">
            <span className={`h-5.5 w-5.5 rounded-full transition ${hidden ? "bg-zinc-100" : "translate-x-5 bg-zinc-950"}`} />
          </span>
        </label>
      </form>

      {exercise && (
        <div className="mt-8 flex flex-col items-center gap-0.5">
          <button type="button" onClick={remove} disabled={busy || exercise.sets > 0} className="min-h-11 font-medium text-red-400 disabled:text-zinc-500">
            Delete exercise
          </button>
          <p className="text-center text-sm text-zinc-400">
            {exercise.sets > 0 ? `It has ${plural(exercise.sets, "logged set")}, so hide it instead.` : "Only exercises with no logged sets can be deleted."}
          </p>
        </div>
      )}

      <ErrorToast message={error} />
    </main>
  );
}

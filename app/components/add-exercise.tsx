"use client";

import { useState } from "react";
import { api, prefill } from "@/lib/client";
import type { ExerciseInfo, Kind } from "@/lib/types";
import { PlusIcon, SearchIcon } from "./ui";

/** Pick any exercise from the list, or make up a new one. */
export function AddExercise({
  exercises,
  exclude,
  onPick,
  onClose,
  forDay,
}: {
  /** Adding to a preset day from the Exercises tab: new exercises are always kept. */
  forDay?: string;
  exercises: ExerciseInfo[];
  exclude: Set<number>;
  onPick: (ex: ExerciseInfo, created: boolean) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [name, setName] = useState("");
  const [kind, setKind] = useState<Kind>("weight");
  const [keep, setKeep] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const q = query.trim().toLowerCase();
  const matches = exercises
    .filter((ex) => !ex.hidden && !exclude.has(ex.id) && (!q || ex.name.toLowerCase().includes(q)))
    .sort((a, b) => a.name.localeCompare(b.name));

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim() || query.trim();
    if (!n) return setError("Give it a name");
    setBusy(true);
    setError(null);
    try {
      onPick(await api<ExerciseInfo>("/api/exercises", { method: "POST", json: { name: n, kind, keep: keep || !!forDay } }), true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save");
      setBusy(false);
    }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Add exercise" className="fixed inset-0 z-30 overflow-y-auto bg-zinc-950">
      <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-10">
        <header className="flex items-center justify-between">
          <h1 className="text-[22px] font-semibold tracking-tight">{forDay ? `Add to ${forDay}` : "Add exercise"}</h1>
          <button type="button" onClick={onClose} className="min-h-11 font-medium text-lime-300">
            Cancel
          </button>
        </header>

        <label className="flex h-12 shrink-0 items-center gap-2.5 rounded-2xl bg-zinc-900 px-3.5 ring-1 ring-zinc-700">
          <SearchIcon className="h-4.5 w-4.5 text-zinc-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search exercises"
            aria-label="Search exercises"
            className="flex-1 bg-transparent text-[17px] outline-none placeholder:text-zinc-500"
          />
          {q && <span className="text-sm text-zinc-400">{matches.length} found</span>}
        </label>

        <ul className="flex flex-col">
          {matches.map((ex) => {
            const w = prefill(ex, []).weight;
            return (
              <li key={ex.id}>
                <button
                  type="button"
                  onClick={() => onPick(ex, false)}
                  className="flex min-h-15 w-full items-center gap-3 border-b border-zinc-900 px-1 text-left active:bg-zinc-900"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{ex.name}</span>
                    <span className="block text-sm text-zinc-400">{ex.days.join(", ") || "Your exercise"}</span>
                  </span>
                  {ex.kind === "weight" && w ? <span className="font-semibold text-zinc-300 tabular-nums">{w} lb</span> : null}
                  <PlusIcon className="h-5 w-5 text-lime-300" />
                </button>
              </li>
            );
          })}
          {matches.length === 0 && <li className="py-3 text-sm text-zinc-400">Nothing in your list matches.</li>}
        </ul>

        <form onSubmit={create} className="flex flex-col gap-3 rounded-[18px] bg-zinc-900 p-4">
          <div>
            <h2 className="font-semibold">Something new?</h2>
            <p className="text-sm text-zinc-400">{forDay ? "Create an exercise and add it to this day." : "Log an exercise that isn’t in your list."}</p>
          </div>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={query.trim() || "e.g. Sled push"}
            aria-label="Exercise name"
            maxLength={80}
            className="h-12 rounded-2xl bg-zinc-950 px-3.5 outline-none placeholder:text-zinc-500 focus:ring-1 focus:ring-zinc-600"
          />
          <div role="radiogroup" aria-label="Tracks" className="grid grid-cols-2 gap-1.5 rounded-2xl bg-zinc-950 p-1">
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
                className={`h-10 rounded-xl text-sm ${kind === k ? "bg-zinc-800 font-semibold" : "font-medium text-zinc-400"}`}
              >
                {label}
              </button>
            ))}
          </div>
          {!forDay && (
            <label className="flex min-h-11 items-center gap-3">
              <span className="flex-1">
                <span className="block text-[15px]">Keep in my exercise list</span>
                <span className="block text-sm text-zinc-400">{keep ? "Shows up when you search next time" : "Off: only on this workout"}</span>
              </span>
              <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} className="peer sr-only" />
              <span aria-hidden className="flex h-7 w-12 rounded-full bg-zinc-700 p-0.75 transition peer-checked:bg-lime-300 peer-focus-visible:ring-2 peer-focus-visible:ring-zinc-400">
                <span className={`h-5.5 w-5.5 rounded-full bg-zinc-100 transition ${keep ? "translate-x-5" : ""}`} />
              </span>
            </label>
          )}
          {error && <p className="text-sm text-red-400">{error}</p>}
          <button disabled={busy} className="h-12 rounded-2xl bg-lime-300 font-semibold text-zinc-950 active:bg-lime-400 disabled:opacity-60">
            {busy ? "Adding…" : forDay ? `Add to ${forDay}` : "Add to workout"}
          </button>
        </form>
      </div>
    </div>
  );
}

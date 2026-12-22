"use client";

import { useState } from "react";
import { shortDate } from "@/lib/client";
import type { ExerciseInfo } from "@/lib/types";
import { CloseIcon, Sheet, Stepper } from "./ui";

export type SetValues = { weight: number | null; reps: number | null; note: string };

/** Add a set to, or edit a set of, any day. */
export function SetSheet({
  exercise,
  date,
  setNumber,
  setCount,
  initial,
  editing,
  saving,
  onSave,
  onDelete,
  onClose,
}: {
  exercise: ExerciseInfo;
  date: string;
  setNumber: number;
  setCount: number;
  initial: SetValues;
  editing: boolean;
  saving: boolean;
  onSave: (v: SetValues) => void;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const [v, setV] = useState(initial);
  const isWeight = exercise.kind === "weight";

  return (
    <Sheet onClose={onClose} label={editing ? "Edit set" : "Add set"}>
      <form
        className="flex flex-col gap-4.5"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(v);
        }}
      >
        <header className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">{exercise.name}</h2>
            <p className="text-sm text-zinc-400">
              {editing ? `Set ${setNumber} of ${setCount}` : `New set ${setNumber}`} · {shortDate(date)}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="-mt-2 -mr-2.5 flex h-11 w-11 items-center justify-center text-zinc-400">
            <CloseIcon />
          </button>
        </header>

        {isWeight && (
          <>
            <div className="flex flex-col gap-2">
              <span className="text-sm text-zinc-400">Weight</span>
              <Stepper label="weight" unit="lb" step={5} decimal value={v.weight} onChange={(weight) => setV({ ...v, weight })} />
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-sm text-zinc-400">Reps</span>
              <Stepper label="reps" step={1} value={v.reps} onChange={(reps) => setV({ ...v, reps })} />
            </div>
          </>
        )}

        <label className="flex flex-col gap-2">
          <span className="text-sm text-zinc-400">Note</span>
          <input
            value={v.note}
            maxLength={300}
            onChange={(e) => setV({ ...v, note: e.target.value })}
            placeholder="Optional"
            className="h-12 rounded-2xl bg-zinc-950 px-3.5 outline-none placeholder:text-zinc-500 focus:ring-1 focus:ring-zinc-600"
          />
        </label>

        <button
          disabled={saving}
          className="h-13 rounded-2xl bg-lime-300 text-[17px] font-semibold text-zinc-950 active:bg-lime-400 disabled:opacity-60"
        >
          {saving ? "Saving…" : editing ? "Save changes" : isWeight ? `Add set · ${v.weight ?? 0} lb` : "Mark done"}
        </button>
        {onDelete && (
          <button type="button" disabled={saving} onClick={onDelete} className="min-h-11 font-medium text-red-400 disabled:opacity-60">
            Delete this set
          </button>
        )}
      </form>
    </Sheet>
  );
}

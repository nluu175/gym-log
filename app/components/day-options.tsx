"use client";

import { useState } from "react";
import { api, plural } from "@/lib/client";
import type { Preset } from "@/lib/types";
import { CloseIcon, DownIcon, Sheet } from "./ui";

/** Rename, reorder or delete a day; or, with no day, create one. */
export function DayOptions({
  day,
  index,
  total,
  onClose,
  onChanged,
}: {
  day: Preset | null;
  index: number;
  total: number;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const [creating, setCreating] = useState(day === null);
  const [name, setName] = useState(day?.name ?? "");
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save");
    } finally {
      setBusy(false);
    }
  }

  const rename = (e: React.FormEvent) => {
    e.preventDefault();
    if (!day) return;
    run(async () => {
      if (name.trim() && name.trim() !== day.name) await api(`/api/days/${day.id}`, { method: "PATCH", json: { name } });
      await onChanged();
      onClose();
    });
  };

  const move = (by: -1 | 1) =>
    day &&
    run(async () => {
      await api(`/api/days/${day.id}`, { method: "PATCH", json: { move: by } });
      await onChanged();
    });

  const create = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      const { id } = await api<{ id: number }>("/api/days", { method: "POST", json: { name: newName } });
      await onChanged();
      onClose();
      window.location.hash = `#exercises/${id}`;
    });
  };

  const remove = () => {
    if (!day || !confirm(`Delete the day “${day.name}”? Its exercises stay in your list, and past workouts keep their sets.`)) return;
    run(async () => {
      await api(`/api/days/${day.id}`, { method: "DELETE" });
      await onChanged();
      onClose();
      window.location.hash = "#exercises";
    });
  };

  return (
    <Sheet onClose={onClose} label={creating ? "New day" : "Edit day"}>
      <div className="flex flex-col gap-4.5">
        <header className="flex items-start justify-between">
          <div>
            <h2 className="text-xl font-semibold">{creating ? "New day" : "Edit day"}</h2>
            {!creating && day && (
              <p className="text-sm text-zinc-400">
                {day.name} · {plural(day.count, "exercise")}
              </p>
            )}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="-mt-2 -mr-2.5 flex h-11 w-11 items-center justify-center text-zinc-400">
            <CloseIcon />
          </button>
        </header>

        {creating ? (
          <form onSubmit={create} className="flex flex-col gap-4">
            <label className="flex flex-col gap-2">
              <span className="text-sm text-zinc-400">Name</span>
              <input
                autoFocus
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Upper body"
                maxLength={80}
                className="h-12 rounded-2xl bg-zinc-950 px-3.5 text-[17px] font-semibold outline-none placeholder:font-normal placeholder:text-zinc-500 focus:ring-1 focus:ring-zinc-600"
              />
              <span className="text-sm text-zinc-400">It starts empty: add exercises to it from its list.</span>
            </label>
            {error && <p className="text-sm text-red-400">{error}</p>}
            <button disabled={busy || !newName.trim()} className="h-13 rounded-2xl bg-lime-300 text-[17px] font-semibold text-zinc-950 disabled:opacity-60">
              {busy ? "Creating…" : "Create day"}
            </button>
          </form>
        ) : (
          day && (
            <>
              <form onSubmit={rename} className="flex flex-col gap-4.5">
                <label className="flex flex-col gap-2">
                  <span className="text-sm text-zinc-400">Name</span>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={80}
                    className="h-12 rounded-2xl bg-zinc-950 px-3.5 text-[17px] font-semibold outline-none focus:ring-1 focus:ring-zinc-600"
                  />
                  <span className="text-sm text-zinc-400">Past workouts named {day.name} are renamed too.</span>
                </label>

                <div className="flex flex-col gap-2">
                  <span className="text-sm text-zinc-400">Order in the day list</span>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      aria-label="Move earlier"
                      disabled={busy || index <= 0}
                      onClick={() => move(-1)}
                      className="flex h-12 w-12 items-center justify-center rounded-full bg-zinc-800 disabled:text-zinc-600"
                    >
                      <DownIcon className="h-5 w-5 rotate-180" />
                    </button>
                    <span className="flex h-12 flex-1 items-center justify-center rounded-2xl bg-zinc-950 font-semibold">
                      {index + 1} of {total}
                    </span>
                    <button
                      type="button"
                      aria-label="Move later"
                      disabled={busy || index >= total - 1}
                      onClick={() => move(1)}
                      className="flex h-12 w-12 items-center justify-center rounded-full bg-zinc-800 disabled:text-zinc-600"
                    >
                      <DownIcon className="h-5 w-5" />
                    </button>
                  </div>
                </div>

                {error && <p className="text-sm text-red-400">{error}</p>}
                <button disabled={busy} className="h-13 rounded-2xl bg-lime-300 text-[17px] font-semibold text-zinc-950 disabled:opacity-60">
                  {busy ? "Saving…" : "Save"}
                </button>
              </form>

              <div className="flex flex-col gap-1 border-t border-zinc-800 pt-3.5">
                <button type="button" onClick={() => setCreating(true)} className="min-h-11 font-medium">
                  + Add a new day
                </button>
                <button type="button" onClick={remove} disabled={busy} className="min-h-11 font-medium text-red-400 disabled:opacity-60">
                  Delete {day.name}
                </button>
                <p className="text-center text-sm text-zinc-400">Its exercises stay in your list, and past workouts keep their sets.</p>
              </div>
            </>
          )
        )}
      </div>
    </Sheet>
  );
}

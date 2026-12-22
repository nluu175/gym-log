"use client";

import { useState } from "react";
import { api, plural } from "@/lib/client";
import type { ExerciseInfo, Home, Preset } from "@/lib/types";
import { AddExercise } from "./add-exercise";
import { DayOptions } from "./day-options";
import { EditIcon, ErrorToast, GripIcon, NextIcon, PlusIcon, TabBar } from "./ui";

/** What the list shows: a day by id, every exercise, or the hidden ones. */
export type ExerciseTab = number | "all" | "hidden";

function describe(ex: ExerciseInfo): string {
  if (ex.kind === "done") return ex.target || "Mark done";
  const last = ex.previous?.sets.at(-1)?.weight;
  const w = last != null ? `last ${last} lb` : ex.startWeight != null ? `start ${ex.startWeight} lb` : "";
  return [ex.target, w].filter(Boolean).join(" · ") || "Weight × reps";
}

export function ExercisesView({ home, tab, onChanged }: { home: Home; tab: ExerciseTab; onChanged: () => Promise<void> }) {
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [dayOptions, setDayOptions] = useState<"edit" | "new" | null>(null);
  // While a new order is being saved, show it instead of the one in `home`.
  const [pending, setPending] = useState<{ dayId: number; ids: number[] } | null>(null);
  const [drag, setDrag] = useState<{ id: number; from: number; to: number; startY: number; dy: number; rowH: number } | null>(null);

  const byId = new Map(home.exercises.map((e) => [e.id, e]));
  const day: Preset | undefined = typeof tab === "number" ? home.presets.find((p) => p.id === tab) : undefined;
  const isDay = !!day;

  const dayIds = day ? (pending?.dayId === day.id ? pending.ids : day.exerciseIds) : [];
  const visibleDayIds = dayIds.filter((id) => byId.has(id) && !byId.get(id)!.hidden);
  const rows: ExerciseInfo[] = isDay
    ? visibleDayIds.map((id) => byId.get(id)!)
    : home.exercises.filter((e) => (tab === "hidden" ? e.hidden : !e.hidden));

  // Live order while dragging.
  const shown = [...rows];
  if (drag) {
    const [moved] = shown.splice(drag.from, 1);
    shown.splice(drag.to, 0, moved);
  }

  async function saveOrder(dayId: number, ids: number[]) {
    setPending({ dayId, ids });
    setError(null);
    try {
      await api(`/api/days/${dayId}`, { method: "PATCH", json: { exerciseIds: ids } });
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save the order");
    } finally {
      setPending(null);
    }
  }

  function startDrag(e: React.PointerEvent<HTMLButtonElement>, id: number, index: number) {
    const li = e.currentTarget.closest("li");
    if (!li) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const gap = 6;
    setDrag({ id, from: index, to: index, startY: e.clientY, dy: 0, rowH: li.getBoundingClientRect().height + gap });
  }

  function moveDrag(e: React.PointerEvent) {
    if (!drag) return;
    const dy = e.clientY - drag.startY;
    const to = Math.max(0, Math.min(rows.length - 1, drag.from + Math.round(dy / drag.rowH)));
    setDrag({ ...drag, dy, to });
  }

  function endDrag() {
    if (!drag || !day) return setDrag(null);
    const { from, to } = drag;
    setDrag(null);
    if (from === to) return;
    // Keep hidden exercises where they were, after the visible ones.
    const visible = shown.map((e) => e.id);
    const hiddenIds = dayIds.filter((id) => !visible.includes(id));
    saveOrder(day.id, [...visible, ...hiddenIds]);
  }

  async function addToDay(ex: ExerciseInfo) {
    if (!day) return;
    setAdding(false);
    await saveOrder(day.id, [...dayIds.filter((id) => id !== ex.id), ex.id]);
  }

  const chip = (key: string, label: string, href: string, on: boolean) => (
    <a
      key={key}
      href={href}
      aria-current={on ? "page" : undefined}
      className={`flex h-9 shrink-0 items-center rounded-full px-3.5 text-sm ${on ? "bg-lime-300 font-semibold text-zinc-950" : "bg-zinc-900 font-medium text-zinc-300"}`}
    >
      {label}
    </a>
  );

  const hiddenCount = home.exercises.filter((e) => e.hidden).length;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3.5 px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-28">
      <header className="flex items-end justify-between px-1">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight">Exercises</h1>
          <p className="text-sm text-zinc-400">
            {plural(home.exercises.length - hiddenCount, "exercise")} · {plural(home.presets.length, "day")}
          </p>
        </div>
        <a
          href={`#exercise/new${day ? `/${day.id}` : ""}`}
          className="flex h-10 items-center gap-1.5 rounded-full bg-lime-300 px-3.5 font-semibold text-zinc-950 active:bg-lime-400"
        >
          <PlusIcon className="h-4 w-4" />
          New
        </a>
      </header>

      <nav aria-label="Days" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {home.presets.map((p) => chip(String(p.id), p.name, `#exercises/${p.id}`, tab === p.id))}
        {chip("all", "All", "#exercises/all", tab === "all")}
        {hiddenCount > 0 && chip("hidden", "Hidden", "#exercises/hidden", tab === "hidden")}
        <button
          type="button"
          onClick={() => setDayOptions("new")}
          className="flex h-9 shrink-0 items-center gap-1 rounded-full border border-dashed border-zinc-700 px-3.5 text-sm font-medium text-zinc-300"
        >
          <PlusIcon className="h-3.5 w-3.5" />
          Day
        </button>
      </nav>

      <div className="flex min-h-9 items-center justify-between px-1">
        <p className="text-sm text-zinc-400">
          {isDay
            ? rows.length
              ? `${plural(rows.length, "exercise")} · drag to reorder`
              : "No exercises yet"
            : tab === "all"
              ? `${plural(rows.length, "exercise")}, A to Z`
              : "Kept for their logged sets, not shown in search"}
        </p>
        {isDay && (
          <button type="button" onClick={() => setDayOptions("edit")} className="flex min-h-9 items-center gap-1 text-sm font-medium text-lime-300">
            <EditIcon className="h-4 w-4" />
            Edit day
          </button>
        )}
      </div>

      <ul className="flex flex-col gap-1.5" onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag}>
        {shown.map((ex, i) => {
          const dragging = drag?.id === ex.id;
          const offset = dragging ? drag.dy - (drag.to - drag.from) * drag.rowH : 0;
          return (
            <li
              key={ex.id}
              style={dragging ? { transform: `translateY(${offset}px)` } : undefined}
              className={`flex items-center rounded-2xl bg-zinc-900 ${dragging ? "relative z-10 shadow-lg ring-1 ring-lime-300" : ""}`}
            >
              {isDay && (
                <button
                  type="button"
                  aria-label={`Drag to reorder ${ex.name}`}
                  onPointerDown={(e) => startDrag(e, ex.id, i)}
                  className="flex h-13 w-10 shrink-0 cursor-grab touch-none items-center justify-center text-zinc-500"
                >
                  <GripIcon className="h-4.5 w-4.5" />
                </button>
              )}
              <a href={`#exercise/${ex.id}`} className={`flex min-h-13 min-w-0 flex-1 items-center gap-2.5 pr-3.5 ${isDay ? "" : "pl-4"}`}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{ex.name}</span>
                  <span className="block truncate text-sm text-zinc-400">
                    {isDay ? describe(ex) : tab === "hidden" ? plural(ex.sets, "logged set") : ex.days.join(", ") || "Not in any day"}
                  </span>
                </span>
                <NextIcon className="h-4.5 w-4.5 text-zinc-400" />
              </a>
            </li>
          );
        })}
      </ul>

      {isDay && (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-dashed border-zinc-700 font-medium text-zinc-300 active:bg-zinc-900"
        >
          <PlusIcon className="h-4 w-4" />
          Add an exercise to {day.name}
        </button>
      )}

      {adding && day && (
        <AddExercise
          forDay={day.name}
          exercises={home.exercises}
          exclude={new Set(visibleDayIds)}
          onClose={() => setAdding(false)}
          onPick={(ex) => addToDay(ex)}
        />
      )}

      {dayOptions && (
        <DayOptions
          key={dayOptions}
          day={dayOptions === "edit" ? (day ?? null) : null}
          index={day ? home.presets.indexOf(day) : -1}
          total={home.presets.length}
          onClose={() => setDayOptions(null)}
          onChanged={onChanged}
        />
      )}

      <ErrorToast message={error} />
      <TabBar current="exercises" />
    </main>
  );
}

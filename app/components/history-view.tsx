"use client";

import { useEffect, useMemo, useState } from "react";
import { addDays } from "@/lib/dates";
import { api, dayName, longDate, monthLabel, weightsText } from "@/lib/client";
import type { DayData, DaySummary, Home } from "@/lib/types";
import { BackIcon, ErrorToast, NextIcon, TabBar } from "./ui";

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

function shiftMonth(month: string, by: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return d.toISOString().slice(0, 7);
}

export function HistoryView({ home, month }: { home: Home; month: string }) {
  const [days, setDays] = useState<{ month: string; list: DaySummary[] } | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [detail, setDetail] = useState<DayData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stale = false;
    api<DaySummary[]>(`/api/month?month=${month}`)
      .then((list) => !stale && setDays({ month, list }))
      .catch((err) => !stale && setError(err.message));
    return () => {
      stale = true;
    };
  }, [month]);

  const list = useMemo(() => (days?.month === month ? days.list : []), [days, month]);
  const byDate = useMemo(() => new Map(list.map((d) => [d.date, d])), [list]);
  // Selected day: the one you tapped, else the latest workout this month.
  const selected = picked?.startsWith(month) ? picked : (list[0]?.date ?? null);

  useEffect(() => {
    if (!selected) return;
    let stale = false;
    api<DayData>(`/api/day?date=${selected}`)
      .then((d) => !stale && setDetail(d))
      .catch((err) => !stale && setError(err.message));
    return () => {
      stale = true;
    };
  }, [selected]);

  const first = `${month}-01`;
  const lead = (new Date(first + "T00:00:00Z").getUTCDay() + 6) % 7;
  const count = Number(addDays(shiftMonth(month, 1) + "-01", -1).slice(8));
  const cells = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => addDays(first, i))];
  const atCurrent = month >= home.today.slice(0, 7);

  const summary = selected ? byDate.get(selected) : undefined;
  const lines = useMemo(() => {
    if (!detail || detail.date !== selected) return [];
    const names = new Map(home.exercises.map((e) => [e.id, e.name]));
    const grouped = new Map<number, { weight: number | null }[]>();
    for (const s of detail.sets) grouped.set(s.exerciseId, [...(grouped.get(s.exerciseId) ?? []), s]);
    return [...grouped].map(([id, sets]) => ({ name: names.get(id) ?? "Custom exercise", text: weightsText(sets) }));
  }, [detail, selected, home]);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4.5 px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-28">
      <header className="flex items-end justify-between px-1">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight">History</h1>
          <p className="text-sm text-zinc-400">
            {days?.month === month ? `${list.length} ${list.length === 1 ? "workout" : "workouts"} in ${monthLabel(month).split(" ")[0]}` : "Loading…"}
          </p>
        </div>
        <div className="flex items-center">
          <a href={`#history/${shiftMonth(month, -1)}`} aria-label="Previous month" className="flex h-11 w-11 items-center justify-center">
            <BackIcon />
          </a>
          <span className="min-w-24 text-center font-semibold">{monthLabel(month).replace(/(\w{3})\w*/, "$1")}</span>
          {atCurrent ? (
            <span className="flex h-11 w-11 items-center justify-center text-zinc-700" aria-hidden>
              <NextIcon />
            </span>
          ) : (
            <a href={`#history/${shiftMonth(month, 1)}`} aria-label="Next month" className="flex h-11 w-11 items-center justify-center">
              <NextIcon />
            </a>
          )}
        </div>
      </header>

      <section aria-label={monthLabel(month)} className="flex flex-col gap-1.5">
        <div className="grid grid-cols-7 gap-1">
          {WEEKDAYS.map((d, i) => (
            <span key={i} className="pb-1 text-center text-xs text-zinc-400">
              {d}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((date, i) => {
            if (!date) return <span key={`blank-${i}`} className="h-12" />;
            const s = byDate.get(date);
            const isSel = date === selected;
            const future = date > home.today;
            return (
              <button
                key={date}
                type="button"
                disabled={future}
                onClick={() => setPicked(date)}
                aria-label={`${longDate(date)}${s ? `, ${dayName(s.day)}` : ""}`}
                aria-pressed={isSel}
                className={`flex h-12 flex-col items-center justify-center gap-1 rounded-[14px] text-[15px] font-semibold tabular-nums ${
                  isSel
                    ? "bg-lime-300 text-zinc-950"
                    : date === home.today
                      ? "text-zinc-100 ring-2 ring-lime-300 ring-inset"
                      : s
                        ? "bg-zinc-900 text-zinc-100"
                        : future
                          ? "text-zinc-600"
                          : "text-zinc-400"
                }`}
              >
                {Number(date.slice(8))}
                <span className={`h-1.25 w-1.25 rounded-full ${s ? (isSel ? "bg-zinc-950" : "bg-lime-300") : ""}`} />
              </button>
            );
          })}
        </div>
      </section>

      {selected && (
        <a href={`#day/${selected}`} className="flex flex-col gap-3 rounded-[20px] bg-zinc-900 p-4 active:bg-zinc-800">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-zinc-400">{longDate(selected)}</p>
              <p className="text-lg font-semibold">{summary ? dayName(summary.day) : "Rest day"}</p>
            </div>
            <span className="flex items-center gap-1 font-medium text-lime-300">
              {summary ? "Open" : "Log a workout"}
              <NextIcon className="h-4 w-4" />
            </span>
          </div>
          {lines.length > 0 && (
            <ul className="flex flex-col gap-1.5">
              {lines.map((l) => (
                <li key={l.name} className="flex justify-between gap-3 text-sm">
                  <span className="truncate text-zinc-300">{l.name}</span>
                  <span className="shrink-0 text-zinc-400 tabular-nums">{l.text}</span>
                </li>
              ))}
            </ul>
          )}
        </a>
      )}

      <ErrorToast message={error} />
      <TabBar current="history" />
    </main>
  );
}

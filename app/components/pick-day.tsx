import { plural, shortDate } from "@/lib/client";
import type { Preset } from "@/lib/types";
import { CloseIcon, NextIcon, PlusIcon } from "./ui";

/** Choose a preset for a new workout, or change the preset of an existing one. */
export function PickDay({
  presets,
  upNext,
  date,
  today,
  changing,
  onDate,
  onPick,
  onClose,
}: {
  presets: Preset[];
  upNext: string | null;
  date: string;
  today: string;
  changing: boolean;
  onDate: (date: string) => void;
  onPick: (day: string) => void;
  onClose: () => void;
}) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-8">
      <header className="flex items-center justify-between">
        <button type="button" onClick={onClose} aria-label="Close" className="-ml-2.5 flex h-11 w-11 items-center justify-center">
          <CloseIcon className="h-5.5 w-5.5" />
        </button>
        {changing ? (
          <span className="rounded-full bg-zinc-900 px-3.5 py-2 text-sm font-medium">{shortDate(date)}</span>
        ) : (
          <label className="flex h-9 items-center gap-1.5 rounded-full bg-zinc-900 px-3.5 text-sm font-medium">
            <span className="sr-only">Workout date</span>
            <input
              type="date"
              value={date}
              max={today}
              onChange={(e) => e.target.value && onDate(e.target.value)}
              className="bg-transparent text-zinc-100 outline-none [color-scheme:dark]"
            />
          </label>
        )}
      </header>

      <div>
        <h1 className="text-[26px] font-semibold tracking-tight">{changing ? "Change the day" : "What are you training?"}</h1>
        <p className="mt-1.5 text-[15px] text-zinc-400">
          {changing ? "Your logged sets stay; only the day’s name changes." : "Pick a day to load its exercises. You can add others as you go."}
        </p>
      </div>

      <ul className="flex flex-col gap-2.5">
        {presets.map((p) => (
          <li key={p.name}>
            <button
              type="button"
              onClick={() => onPick(p.name)}
              className={`flex w-full items-center gap-3 rounded-[18px] bg-zinc-900 px-4.5 py-4 text-left active:bg-zinc-800 ${
                p.name === upNext && !changing ? "ring-[1.5px] ring-lime-300 ring-inset" : ""
              }`}
            >
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="text-[17px] font-semibold">{p.name}</span>
                  {p.name === upNext && !changing && (
                    <span className="rounded-full bg-lime-300 px-2 py-0.5 text-xs font-semibold text-zinc-950">Up next</span>
                  )}
                </span>
                <span className="mt-0.5 block text-sm text-zinc-400">
                  {plural(p.count, "exercise")} · {p.lastDate ? `last ${shortDate(p.lastDate)}` : "not done yet"}
                </span>
              </span>
              <NextIcon className="h-4.5 w-4.5 text-zinc-400" />
            </button>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={() => onPick("")}
        className="flex min-h-13 items-center justify-center gap-2 rounded-2xl border border-dashed border-zinc-700 font-medium text-zinc-300 active:bg-zinc-900"
      >
        <PlusIcon className="h-4 w-4" />
        {changing ? "No preset" : "Empty workout"}
      </button>
    </main>
  );
}

import { addDays, weekStartISO } from "@/lib/dates";
import { dayName, longDate, plural, shortDate } from "@/lib/client";
import type { Home } from "@/lib/types";
import { NextIcon, PlusIcon, TabBar } from "./ui";

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

export function HomeView({ home, activeDay, onStart }: { home: Home; activeDay: string | null; onStart: (day: string) => void }) {
  const monday = weekStartISO(home.today);
  const trained = new Set(home.week);
  const todaySummary = home.recent.find((r) => r.date === home.today);
  // A workout is under way when something is logged today, or one was started today.
  const current = todaySummary ? todaySummary.day : activeDay;
  const upNext = home.presets.find((p) => p.name === home.upNext);
  const past = home.recent.filter((r) => r.date !== home.today);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-28">
      <header className="flex items-end justify-between">
        <div>
          <p className="text-sm text-zinc-400">{longDate(home.today)}</p>
          <h1 className="text-[26px] font-semibold tracking-tight">Gym log</h1>
        </div>
        <p className="text-sm text-zinc-400">
          <span className="text-xl font-semibold text-lime-300">{home.week.length}</span> {home.week.length === 1 ? "day" : "days"} this week
        </p>
      </header>

      <section aria-label="This week" className="grid grid-cols-7 gap-1.5">
        {WEEKDAYS.map((label, i) => {
          const date = addDays(monday, i);
          const isToday = date === home.today;
          return (
            <div key={date} className="flex flex-col items-center gap-1.5">
              <span className="text-xs text-zinc-400">{label}</span>
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold ${
                  trained.has(date)
                    ? "bg-lime-300 text-zinc-950"
                    : isToday
                      ? "border-2 border-lime-300"
                      : "bg-zinc-900 text-zinc-400"
                }`}
              >
                {Number(date.slice(8))}
              </span>
            </div>
          );
        })}
      </section>

      <section className="flex flex-col gap-3.5 rounded-[20px] bg-zinc-900 p-5">
        {current !== null ? (
          <>
            <div>
              <p className="text-sm text-zinc-400">Today’s workout</p>
              <p className="mt-1 text-lg font-semibold">{dayName(current)}</p>
              <p className="text-sm text-zinc-400">
                {todaySummary ? `${plural(todaySummary.exercises, "exercise")} · ${plural(todaySummary.sets, "set")} so far` : "Nothing logged yet"}
              </p>
            </div>
            <a
              href={`#day/${home.today}`}
              className="flex h-13 items-center justify-center rounded-2xl bg-lime-300 text-[17px] font-semibold text-zinc-950 active:bg-lime-400"
            >
              Continue workout
            </a>
          </>
        ) : (
          <>
            <div>
              <p className="text-sm text-zinc-400">No workout yet today</p>
              <p className="mt-1 text-lg font-semibold">{upNext ? `Up next: ${upNext.name}` : "Ready when you are"}</p>
              {upNext && (
                <p className="text-sm text-zinc-400">
                  {upNext.lastDate ? `Last done ${shortDate(upNext.lastDate)}` : "Not done yet"} · {plural(upNext.count, "exercise")}
                </p>
              )}
            </div>
            <div className="flex gap-2">
              {upNext && (
                <button
                  type="button"
                  onClick={() => onStart(upNext.name)}
                  className="flex h-13 flex-1 items-center justify-center gap-2 rounded-2xl bg-lime-300 text-[17px] font-semibold text-zinc-950 active:bg-lime-400"
                >
                  <PlusIcon className="h-4.5 w-4.5" />
                  Start workout
                </button>
              )}
              <a
                href="#start"
                className={`flex h-13 items-center justify-center rounded-2xl px-4.5 text-base font-medium ${
                  upNext ? "bg-zinc-800 text-zinc-100" : "flex-1 bg-lime-300 font-semibold text-zinc-950"
                }`}
              >
                {upNext ? "Change day" : "Start workout"}
              </a>
            </div>
          </>
        )}
      </section>

      <section className="flex flex-col gap-2.5">
        <div className="flex items-baseline justify-between">
          <h2 className="font-semibold">Recent</h2>
          <a href="#history" className="text-sm text-lime-300">
            Calendar
          </a>
        </div>
        {past.length === 0 && <p className="text-sm text-zinc-400">Your past workouts show up here.</p>}
        {past.map((r) => (
          <a key={r.date} href={`#day/${r.date}`} className="flex items-center gap-3.5 rounded-2xl bg-zinc-900 px-4 py-3.5 active:bg-zinc-800">
            <span className="flex w-11 flex-col items-center leading-tight">
              <span className="text-xs text-zinc-400">{shortDate(r.date).split(",")[0]}</span>
              <span className="text-xl font-semibold">{Number(r.date.slice(8))}</span>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{dayName(r.day)}</span>
              <span className="block text-sm text-zinc-400">
                {plural(r.exercises, "exercise")} · {plural(r.sets, "set")}
              </span>
            </span>
            <NextIcon className="h-4.5 w-4.5 text-zinc-400" />
          </a>
        ))}
      </section>

      <TabBar current="today" />
    </main>
  );
}

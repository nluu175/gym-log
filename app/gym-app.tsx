"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { isISODate } from "@/lib/dates";
import { api } from "@/lib/client";
import type { Home } from "@/lib/types";
import { DayView } from "./components/day-view";
import { EditExercise } from "./components/edit-exercise";
import { ExercisesView, type ExerciseTab } from "./components/exercises-view";
import { HistoryView } from "./components/history-view";
import { HomeView } from "./components/home-view";
import { PickDay } from "./components/pick-day";

// Screens live in the URL hash so the phone's back gesture works:
//   ""                  today (home)
//   #start              pick a day for a new workout
//   #change/<date>      change the preset of a day's workout
//   #day/<date>         a day's workout (live today, review otherwise)
//   #history[/<yyyy-mm>] calendar
//   #exercises[/<dayId>|all|hidden]  the exercise list
//   #exercise/<id> | #exercise/new[/<dayId>]  edit or create an exercise
const subscribe = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};
const useHash = () => useSyncExternalStore(subscribe, () => decodeURIComponent(window.location.hash.slice(1)), () => "");

// The workout started today before anything is logged: { date, day }.
const ACTIVE_KEY = "gym-log:active";
type Active = { date: string; day: string };

export default function GymApp() {
  const hash = useHash();
  const [home, setHome] = useState<Home | null>(null);
  const [active, setActiveState] = useState<Active | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [startDate, setStartDate] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await api<Home>("/api/home");
      try {
        const saved = JSON.parse(localStorage.getItem(ACTIVE_KEY) ?? "null") as Active | null;
        setActiveState(saved?.date === data.today ? saved : null);
      } catch {}
      setHome(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't load");
    }
  }, []);

  useEffect(() => {
    // Fetching on mount; state is set after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const setActive = (a: Active | null) => {
    setActiveState(a);
    try {
      if (a) localStorage.setItem(ACTIVE_KEY, JSON.stringify(a));
      else localStorage.removeItem(ACTIVE_KEY);
    } catch {}
  };

  const go = (h: string, replace = false) => {
    if (replace) window.history.replaceState(null, "", h ? `#${h}` : window.location.pathname);
    else window.location.hash = h;
    // replaceState doesn't fire hashchange.
    if (replace) window.dispatchEvent(new HashChangeEvent("hashchange"));
  };

  if (!home) {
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
          "Loading…"
        )}
      </main>
    );
  }

  const [route, arg = ""] = hash.split(/\/(.*)/);
  const activeDay = active?.date === home.today ? active.day : null;

  if (route === "start" || (route === "change" && isISODate(arg))) {
    const changing = route === "change";
    const date = changing ? arg : (startDate ?? home.today);
    return (
      <PickDay
        presets={home.presets}
        upNext={home.upNext}
        date={date}
        today={home.today}
        changing={changing}
        onDate={setStartDate}
        onClose={() => window.history.back()}
        onPick={async (day) => {
          if (date === home.today) setActive({ date, day });
          if (changing) {
            try {
              await api("/api/day", { method: "PATCH", json: { date, day } });
            } catch (err) {
              return setError(err instanceof Error ? err.message : "Couldn't save");
            }
          }
          setStartDate(null);
          await load();
          go(`day/${date}`, true);
        }}
      />
    );
  }

  if (route === "day" && isISODate(arg)) {
    return <DayView key={arg} date={arg} home={home} activeDay={activeDay} onChanged={load} />;
  }

  if (route === "history") {
    const month = /^\d{4}-\d{2}$/.test(arg) ? arg : home.today.slice(0, 7);
    return <HistoryView key={month} home={home} month={month} />;
  }

  if (route === "exercises") {
    const tab: ExerciseTab =
      arg === "all" || arg === "hidden"
        ? arg
        : home.presets.some((p) => String(p.id) === arg)
          ? Number(arg)
          : (home.presets[0]?.id ?? "all");
    return <ExercisesView home={home} tab={tab} onChanged={load} />;
  }

  if (route === "exercise") {
    const [first, second] = arg.split("/");
    const exercise = home.exercises.find((e) => String(e.id) === first) ?? null;
    if (first === "new" || exercise) {
      const startDayId = first === "new" && home.presets.some((p) => String(p.id) === second) ? Number(second) : null;
      return <EditExercise key={arg} home={home} exercise={exercise} startDayId={startDayId} onChanged={load} />;
    }
  }

  return (
    <HomeView
      home={home}
      activeDay={activeDay}
      onStart={(day) => {
        setActive({ date: home.today, day });
        go(`day/${home.today}`);
      }}
    />
  );
}

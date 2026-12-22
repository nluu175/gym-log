export type Kind = "weight" | "done";

export type SetEntry = {
  id: number;
  date: string; // yyyy-mm-dd
  day: string; // preset name, "" for an empty workout
  exerciseId: number;
  weight: number | null;
  reps: number | null;
  note: string;
};

export type ExerciseInfo = {
  id: number;
  name: string;
  kind: Kind;
  target: string;
  startWeight: number | null;
  hidden: boolean;
  /** Names of the days it belongs to, in day order. */
  days: string[];
  /** How many sets have ever been logged (an exercise with sets can't be deleted). */
  sets: number;
  /** Sets from the most recent workout before today that had this exercise. */
  previous: { date: string; sets: { weight: number | null; reps: number | null }[] } | null;
};

/** A preset day, e.g. Push. */
export type Preset = {
  id: number;
  name: string;
  /** Its exercises in order, hidden ones included. */
  exerciseIds: number[];
  /** Visible exercises. */
  count: number;
  lastDate: string | null;
};

export type DaySummary = {
  date: string;
  day: string;
  exercises: number;
  sets: number;
};

export type Home = {
  today: string;
  presets: Preset[];
  upNext: string | null;
  /** Dates this week (Monday start) with at least one set. */
  week: string[];
  recent: DaySummary[];
  exercises: ExerciseInfo[];
};

export type DayData = {
  date: string;
  day: string | null; // null when nothing is logged that day
  sets: SetEntry[];
};

/** Fields of an exercise you can edit; `days` are day ids. */
export type ExerciseFields = {
  name: string;
  kind: Kind;
  target: string;
  startWeight: number | null;
  hidden: boolean;
  days: number[];
};

export type NewSet = {
  date: string;
  day: string;
  exerciseId: number;
  weight: number | null;
  reps: number | null;
  note: string;
};

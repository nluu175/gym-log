export type Kind = "weight" | "done";

export type Exercise = {
  name: string;
  target: string;
  kind: Kind;
  /** Last logged weight in lb, or the sheet's "Start (lb)" value, or null. */
  last: number | null;
};

export type Session = {
  name: string;
  exercises: Exercise[];
};

export type LogEntry = {
  date: string; // yyyy-mm-dd
  session: string;
  exercise: string;
  weight: number | null;
  reps: string;
  note: string;
};

export type Plan = {
  today: string;
  sessions: Session[];
  /** Entries logged today, oldest first. */
  todayLog: LogEntry[];
  /** Distinct days with at least one entry this week (Monday start). */
  daysThisWeek: number;
};

export type NewEntry = {
  session: string;
  exercise: string;
  weight: number | null;
  reps: string;
  note: string;
};

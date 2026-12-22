const TZ = process.env.GYM_TIMEZONE || "America/Edmonton";

/** Today's date as yyyy-mm-dd in the gym's time zone. */
export function todayISO(now = new Date()): string {
  // en-CA formats dates as yyyy-mm-dd.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Monday of the week that contains `iso`, as yyyy-mm-dd. */
export function weekStartISO(iso: string): string {
  const d = new Date(iso + "T00:00:00Z");
  const offset = (d.getUTCDay() + 6) % 7; // Monday = 0
  d.setUTCDate(d.getUTCDate() - offset);
  return d.toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** A yyyy-mm-dd string as the Date Postgres stores in a DATE column (UTC midnight). */
export function toDbDate(iso: string): Date {
  return new Date(iso + "T00:00:00Z");
}

export function fromDbDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function isISODate(v: unknown): v is string {
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v + "T00:00:00Z"));
}

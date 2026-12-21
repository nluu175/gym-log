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

/** Normalises the date strings a sheet can hold ("2026-12-14", "12/14/2026", ...) to yyyy-mm-dd. */
export function toISO(value: string): string | null {
  const v = value.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
  // A date cell without a date format comes back as a serial number: days since 1899-12-30.
  if (/^\d{5}(\.\d+)?$/.test(v)) {
    return new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(v)) * 86400000).toISOString().slice(0, 10);
  }
  const parsed = new Date(v);
  return isNaN(parsed.getTime()) ? null : todayISO(parsed);
}

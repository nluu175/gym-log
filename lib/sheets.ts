import { JWT } from "google-auth-library";
import { toISO, todayISO, weekStartISO } from "./dates";
import { MOCK_EXERCISES } from "./mock";
import type { LogEntry, NewEntry, Plan, Session } from "./types";

// Server-only: reads and writes the Gym Log spreadsheet with a Google service account.
// Without the env vars below it falls back to an in-memory copy of the plan, so the app
// runs locally with no setup.

const SHEET_ID = process.env.GOOGLE_SHEET_ID?.trim();

// Credentials: either the whole key file in GOOGLE_SERVICE_ACCOUNT_JSON,
// or GOOGLE_SERVICE_ACCOUNT_EMAIL plus GOOGLE_PRIVATE_KEY.
function credentials(): { email?: string; key?: string } {
  const json = process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim();
  if (json) {
    const parsed = JSON.parse(json.startsWith("{") ? json : Buffer.from(json, "base64").toString("utf8"));
    return { email: parsed.client_email, key: parsed.private_key };
  }
  return { email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim(), key: process.env.GOOGLE_PRIVATE_KEY };
}

/** Undo what pasting into a dashboard tends to do to a PEM key: quotes, a trailing comma, literal \n. */
function cleanKey(raw?: string): string | undefined {
  if (!raw) return undefined;
  let key = raw.trim().replace(/,$/, "");
  if ((key.startsWith('"') && key.endsWith('"')) || (key.startsWith("'") && key.endsWith("'"))) key = key.slice(1, -1);
  return key.replace(/\\n/g, "\n").trim() + "\n";
}

const { email: EMAIL, key: RAW_KEY } = credentials();
const KEY = cleanKey(RAW_KEY);
const API = "https://sheets.googleapis.com/v4/spreadsheets";

export const usingMock = !(SHEET_ID && EMAIL && KEY);

let client: JWT | null = null;

async function google(path: string, init?: RequestInit) {
  client ??= new JWT({
    email: EMAIL,
    key: KEY,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  const { token } = await client.getAccessToken();
  const res = await fetch(`${API}/${SHEET_ID}${path}`, {
    ...init,
    headers: { ...init?.headers, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Google Sheets ${res.status}: ${await res.text()}`);
  return res.json();
}

type Rows = string[][];
const mockLog: Rows = [];

async function readRows(): Promise<{ exercises: Rows; log: Rows }> {
  if (usingMock) return { exercises: MOCK_EXERCISES, log: mockLog };
  const q = new URLSearchParams();
  q.append("ranges", "Exercises!A2:F200");
  q.append("ranges", "Log!A2:F");
  const data = await google(`/values:batchGet?${q}`);
  const [exercises, log] = data.valueRanges as { values?: Rows }[];
  return { exercises: exercises.values ?? [], log: log.values ?? [] };
}

const num = (v: string | undefined) => {
  const n = parseFloat(String(v ?? "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : null;
};

export async function getPlan(): Promise<Plan> {
  const { exercises, log } = await readRows();
  const today = todayISO();
  const weekStart = weekStartISO(today);

  const entries: LogEntry[] = log.flatMap((r) => {
    const date = toISO(r[0] ?? "");
    const exercise = (r[2] ?? "").trim();
    if (!date || !exercise) return [];
    return [{ date, session: (r[1] ?? "").trim(), exercise, weight: num(r[3]), reps: r[4] ?? "", note: r[5] ?? "" }];
  });

  const last = new Map<string, number>();
  for (const e of entries) if (e.weight !== null) last.set(e.exercise, e.weight);

  const sessions: Session[] = [];
  for (const r of exercises) {
    const sessionName = (r[0] ?? "").trim();
    const name = (r[1] ?? "").trim();
    if (!sessionName || !name) continue;
    let s = sessions.find((x) => x.name === sessionName);
    if (!s) sessions.push((s = { name: sessionName, exercises: [] }));
    const kind = /done/i.test(r[3] ?? "") ? "done" : "weight";
    s.exercises.push({
      name,
      target: (r[2] ?? "").trim() || (kind === "weight" ? "3 x 12" : ""),
      kind,
      last: last.get(name) ?? num(r[5]),
    });
  }

  const days = new Set(entries.filter((e) => e.date >= weekStart && e.date <= today).map((e) => e.date));
  return { today, sessions, todayLog: entries.filter((e) => e.date === today), daysThisWeek: days.size };
}

export async function addEntry(entry: NewEntry): Promise<LogEntry> {
  const row: LogEntry = { date: todayISO(), ...entry };
  // USER_ENTERED turns text starting with = + @ into a formula; a leading ' keeps it text.
  const text = (s: string) => (/^[=+@]/.test(s) ? `'${s}` : s);
  const values = [[row.date, text(row.session), text(row.exercise), row.weight ?? "", text(row.reps), text(row.note)]];
  if (usingMock) {
    mockLog.push(values[0].map(String));
  } else {
    await google(`/values/${encodeURIComponent("Log!A:F")}:append?valueInputOption=USER_ENTERED&insertDataOption=OVERWRITE`, {
      method: "POST",
      body: JSON.stringify({ values }),
    });
  }
  return row;
}

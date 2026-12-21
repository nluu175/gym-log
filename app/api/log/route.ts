import type { NextRequest } from "next/server";
import { COOKIE, isAuthorized } from "@/lib/auth";
import { addEntry } from "@/lib/sheets";

export async function POST(request: NextRequest) {
  if (!(await isAuthorized(request.cookies.get(COOKIE)?.value))) {
    return Response.json({ error: "Not signed in" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const session = String(body?.session ?? "").trim().slice(0, 80);
  const exercise = String(body?.exercise ?? "").trim().slice(0, 80);
  const reps = String(body?.reps ?? "").trim().slice(0, 30);
  const note = String(body?.note ?? "").trim().slice(0, 300);
  const weight = body?.weight === null || body?.weight === undefined || body?.weight === "" ? null : Number(body.weight);

  if (!session || !exercise || (weight !== null && (!Number.isFinite(weight) || weight < 0 || weight > 2000))) {
    return Response.json({ error: "Missing or invalid fields" }, { status: 400 });
  }

  try {
    return Response.json(await addEntry({ session, exercise, weight, reps, note }));
  } catch (err) {
    console.error(err);
    return Response.json({ error: "Couldn't write to your sheet" }, { status: 502 });
  }
}

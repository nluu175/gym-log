import type { NextRequest } from "next/server";
import { fail, guarded, readJson, text } from "@/lib/api";
import { deleteWorkout, getDay, setWorkoutDay } from "@/lib/data";
import { isISODate } from "@/lib/dates";

// GET /api/day?date=yyyy-mm-dd: every set logged that day.
export async function GET(request: NextRequest) {
  return guarded(request, async () => {
    const date = request.nextUrl.searchParams.get("date");
    if (!isISODate(date)) return fail("Invalid date", 400);
    return Response.json(await getDay(date));
  });
}

// PATCH { date, day }: change which preset a past workout was.
export async function PATCH(request: NextRequest) {
  return guarded(request, async () => {
    const body = await readJson(request);
    if (!isISODate(body?.date)) return fail("Invalid date", 400);
    await setWorkoutDay(body.date, text(body.day, 80));
    return Response.json({ ok: true });
  });
}

// DELETE /api/day?date=yyyy-mm-dd: remove the whole workout.
export async function DELETE(request: NextRequest) {
  return guarded(request, async () => {
    const date = request.nextUrl.searchParams.get("date");
    if (!isISODate(date)) return fail("Invalid date", 400);
    await deleteWorkout(date);
    return Response.json({ ok: true });
  });
}

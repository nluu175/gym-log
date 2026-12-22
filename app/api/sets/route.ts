import type { NextRequest } from "next/server";
import { fail, guarded, optionalNumber, readJson, text } from "@/lib/api";
import { addSet } from "@/lib/data";
import { isISODate } from "@/lib/dates";

// POST { date, day, exerciseId, weight, reps, note }: log one set.
export async function POST(request: NextRequest) {
  return guarded(request, async () => {
    const body = await readJson(request);
    const exerciseId = Number(body?.exerciseId);
    const weight = optionalNumber(body?.weight, 2000);
    const reps = optionalNumber(body?.reps, 1000, true);
    if (!isISODate(body?.date) || !Number.isInteger(exerciseId) || weight === undefined || reps === undefined) {
      return fail("Missing or invalid fields", 400);
    }
    const set = await addSet({ date: body.date, day: text(body.day, 80), exerciseId, weight, reps, note: text(body.note, 300) });
    return Response.json(set);
  });
}

import type { NextRequest } from "next/server";
import { fail, guarded, readJson, text } from "@/lib/api";
import { createExercise, quickExercise } from "@/lib/data";
import { exerciseFields } from "@/lib/exercise-input";

// POST { name, kind, keep }: a custom exercise added during a workout, kept in search only when `keep` is true.
// POST { full: true, name, kind, target, startWeight, hidden, days }: a new exercise from the Exercises tab.
export async function POST(request: NextRequest) {
  return guarded(request, async () => {
    const body = await readJson(request);
    if (body?.full === true) {
      const f = exerciseFields(body);
      if (typeof f === "string") return fail(f, 400);
      return Response.json(await createExercise(f));
    }
    const name = text(body?.name, 80);
    const kind = body?.kind === "done" ? "done" : "weight";
    if (!name) return fail("Give the exercise a name", 400);
    return Response.json(await quickExercise(name, kind, body?.keep === true));
  });
}

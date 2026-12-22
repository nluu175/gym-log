import type { NextRequest } from "next/server";
import { fail, guarded, readJson, text } from "@/lib/api";
import { createExercise } from "@/lib/data";

// POST { name, kind, keep }: a custom exercise, kept in the list only when `keep` is true.
export async function POST(request: NextRequest) {
  return guarded(request, async () => {
    const body = await readJson(request);
    const name = text(body?.name, 80);
    const kind = body?.kind === "done" ? "done" : "weight";
    if (!name) return fail("Give the exercise a name", 400);
    return Response.json(await createExercise(name, kind, body?.keep === true));
  });
}

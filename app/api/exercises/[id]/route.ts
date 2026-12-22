import type { NextRequest } from "next/server";
import { fail, guarded, idParam, readJson } from "@/lib/api";
import { deleteExercise, updateExercise } from "@/lib/data";
import { exerciseFields } from "@/lib/exercise-input";

// PUT { name, kind, target, startWeight, hidden, days }: save an exercise.
export async function PUT(request: NextRequest, ctx: RouteContext<"/api/exercises/[id]">) {
  return guarded(request, async () => {
    const id = idParam((await ctx.params).id);
    if (!id) return fail("Invalid id", 400);
    const f = exerciseFields(await readJson(request));
    if (typeof f === "string") return fail(f, 400);
    await updateExercise(id, f);
    return Response.json({ ok: true });
  });
}

// DELETE: only when it has no logged sets (409 otherwise).
export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/exercises/[id]">) {
  return guarded(request, async () => {
    const id = idParam((await ctx.params).id);
    if (!id) return fail("Invalid id", 400);
    await deleteExercise(id);
    return Response.json({ ok: true });
  });
}

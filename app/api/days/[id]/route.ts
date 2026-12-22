import type { NextRequest } from "next/server";
import { fail, guarded, idList, idParam, readJson, text } from "@/lib/api";
import { deleteDay, moveDay, renameDay, setDayExercises } from "@/lib/data";

// PATCH, with any of:
//   { name }         rename (past workouts with the old name follow)
//   { move: -1 | 1 } one place earlier or later in the day list
//   { exerciseIds }  the day's exercises, in order
export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/days/[id]">) {
  return guarded(request, async () => {
    const id = idParam((await ctx.params).id);
    const body = await readJson(request);
    if (!id || !body) return fail("Invalid request", 400);
    if ("name" in body) {
      const name = text(body.name, 80);
      if (!name) return fail("Give the day a name", 400);
      await renameDay(id, name);
    }
    if ("move" in body) {
      if (body.move !== -1 && body.move !== 1) return fail("Invalid move", 400);
      await moveDay(id, body.move);
    }
    if ("exerciseIds" in body) {
      const ids = idList(body.exerciseIds);
      if (!ids) return fail("Invalid exercises", 400);
      await setDayExercises(id, ids);
    }
    return Response.json({ ok: true });
  });
}

// DELETE: the day goes; its exercises and past workouts stay.
export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/days/[id]">) {
  return guarded(request, async () => {
    const id = idParam((await ctx.params).id);
    if (!id) return fail("Invalid id", 400);
    await deleteDay(id);
    return Response.json({ ok: true });
  });
}

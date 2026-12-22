import type { NextRequest } from "next/server";
import { fail, guarded, optionalNumber, readJson, text } from "@/lib/api";
import { deleteSet, updateSet } from "@/lib/data";

async function idOf(ctx: RouteContext<"/api/sets/[id]">) {
  const id = Number((await ctx.params).id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// PATCH { weight?, reps?, note? }: change a logged set.
export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/sets/[id]">) {
  return guarded(request, async () => {
    const id = await idOf(ctx);
    const body = await readJson(request);
    if (!id || !body) return fail("Invalid request", 400);
    const data: { weight?: number | null; reps?: number | null; note?: string } = {};
    if ("weight" in body) data.weight = optionalNumber(body.weight, 2000);
    if ("reps" in body) data.reps = optionalNumber(body.reps, 1000, true);
    if ("note" in body) data.note = text(body.note, 300);
    if (data.weight === undefined && "weight" in body) return fail("Invalid weight", 400);
    if (data.reps === undefined && "reps" in body) return fail("Invalid reps", 400);
    return Response.json(await updateSet(id, data));
  });
}

export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/sets/[id]">) {
  return guarded(request, async () => {
    const id = await idOf(ctx);
    if (!id) return fail("Invalid id", 400);
    await deleteSet(id);
    return Response.json({ ok: true });
  });
}

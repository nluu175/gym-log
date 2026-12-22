import type { NextRequest } from "next/server";
import { fail, guarded, readJson, text } from "@/lib/api";
import { createDay } from "@/lib/data";

// POST { name }: a new, empty day at the end of the list.
export async function POST(request: NextRequest) {
  return guarded(request, async () => {
    const name = text((await readJson(request))?.name, 80);
    if (!name) return fail("Give the day a name", 400);
    return Response.json(await createDay(name));
  });
}

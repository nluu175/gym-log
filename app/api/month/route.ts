import type { NextRequest } from "next/server";
import { fail, guarded } from "@/lib/api";
import { getMonth } from "@/lib/data";

// GET /api/month?month=yyyy-mm: a summary per day with sets.
export async function GET(request: NextRequest) {
  return guarded(request, async () => {
    const month = request.nextUrl.searchParams.get("month") ?? "";
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return fail("Invalid month", 400);
    return Response.json(await getMonth(month));
  });
}

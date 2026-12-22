import type { NextRequest } from "next/server";
import { guarded } from "@/lib/api";
import { getHome } from "@/lib/data";

export async function GET(request: NextRequest) {
  return guarded(request, async () => Response.json(await getHome()));
}

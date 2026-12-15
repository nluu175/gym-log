import type { NextRequest } from "next/server";
import { COOKIE, isAuthorized } from "@/lib/auth";
import { getPlan } from "@/lib/sheets";

export async function GET(request: NextRequest) {
  if (!(await isAuthorized(request.cookies.get(COOKIE)?.value))) {
    return Response.json({ error: "Not signed in" }, { status: 401 });
  }
  try {
    return Response.json(await getPlan());
  } catch (err) {
    console.error(err);
    return Response.json({ error: "Couldn't read your sheet" }, { status: 502 });
  }
}

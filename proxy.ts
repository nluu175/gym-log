import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { COOKIE, isAuthorized } from "@/lib/auth";

// Optimistic check: send signed-out visitors to /login. The API routes check again.
export async function proxy(request: NextRequest) {
  if (await isAuthorized(request.cookies.get(COOKIE)?.value)) return NextResponse.next();
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  // Everything except the login page, the API (which answers 401 itself) and static files.
  matcher: ["/((?!login|api|_next|favicon.ico|icon|apple-icon|manifest).*)"],
};

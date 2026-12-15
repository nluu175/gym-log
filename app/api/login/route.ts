import { COOKIE, expectedCookie, hashPasscode } from "@/lib/auth";

export async function POST(request: Request) {
  const expected = await expectedCookie();
  if (expected === null) {
    // No passcode set: open in local dev, closed in production.
    return process.env.NODE_ENV === "production"
      ? Response.json({ error: "APP_PASSWORD isn't set on the server" }, { status: 500 })
      : Response.json({ ok: true });
  }

  const body = await request.json().catch(() => null);
  const hash = await hashPasscode(String(body?.password ?? ""));
  if (hash !== expected) return Response.json({ error: "Wrong passcode" }, { status: 401 });

  const res = Response.json({ ok: true });
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.headers.append(
    "Set-Cookie",
    `${COOKIE}=${hash}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 365}${secure}`,
  );
  return res;
}

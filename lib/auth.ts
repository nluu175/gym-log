// A single shared passcode (APP_PASSWORD) protects the app, since it can change your workout log.
// The cookie holds a SHA-256 of the passcode, never the passcode itself.
// Uses Web Crypto so it runs both in the proxy and in route handlers.

export const COOKIE = "gym_auth";

export async function hashPasscode(passcode: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`gym-log:${passcode}`));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** The cookie value that signs you in, or null when no APP_PASSWORD is set. */
export async function expectedCookie(): Promise<string | null> {
  const password = process.env.APP_PASSWORD;
  return password ? hashPasscode(password) : null;
}

/** True when the cookie matches, or when no passcode is set outside production (local dev). */
export async function isAuthorized(cookieValue: string | undefined): Promise<boolean> {
  const expected = await expectedCookie();
  if (expected === null) return process.env.NODE_ENV !== "production";
  return cookieValue === expected;
}

import type { NextRequest } from "next/server";
import { COOKIE, isAuthorized } from "@/lib/auth";
import { HttpError } from "@/lib/data";
import { Prisma } from "@/lib/generated/prisma/client";

export const fail = (error: string, status: number) => Response.json({ error }, { status });

/** Runs `handler` for signed-in requests, turning thrown errors into a 500. */
export async function guarded(request: NextRequest, handler: () => Promise<Response>): Promise<Response> {
  if (!(await isAuthorized(request.cookies.get(COOKIE)?.value))) return fail("Not signed in", 401);
  try {
    return await handler();
  } catch (err) {
    if (err instanceof HttpError) return fail(err.message, err.status);
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") return fail("Not found", 404);
    console.error(err);
    return fail("Couldn't reach the database", 502);
  }
}

export const readJson = (request: Request) => request.json().catch(() => null) as Promise<Record<string, unknown> | null>;

/** "" / null / undefined → null; otherwise a number in [0, max], or undefined when invalid. */
export function optionalNumber(v: unknown, max: number, integer = false): number | null | undefined {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > max || (integer && !Number.isInteger(n))) return undefined;
  return n;
}

export const text = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

export function idParam(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** A list of positive integer ids, or null when it isn't one. */
export function idList(v: unknown): number[] | null {
  if (!Array.isArray(v) || v.length > 500) return null;
  const ids = v.map(Number);
  return ids.every((id) => Number.isInteger(id) && id > 0) ? ids : null;
}

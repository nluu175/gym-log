import { idList, optionalNumber, text } from "@/lib/api";
import type { ExerciseFields } from "@/lib/types";

/** Reads an exercise form from a request body, or returns an error message. */
export function exerciseFields(body: Record<string, unknown> | null): ExerciseFields | string {
  const name = text(body?.name, 80);
  const startWeight = optionalNumber(body?.startWeight, 2000);
  const days = idList(body?.days ?? []);
  if (!name) return "Give the exercise a name";
  if (startWeight === undefined) return "Invalid start weight";
  if (!days) return "Invalid days";
  return {
    name,
    kind: body?.kind === "done" ? "done" : "weight",
    target: text(body?.target, 40),
    startWeight,
    hidden: body?.hidden === true,
    days,
  };
}

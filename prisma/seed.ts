// Seeds the preset days and their exercises (the old Exercises sheet).
// Safe to run again: only what's missing is added; nothing you changed is overwritten.
// Run with: npx prisma db seed
import { config } from "dotenv";
import { db } from "../lib/db";

config({ path: [".env.local", ".env"], quiet: true });

// Day, exercise, target, kind, start weight (lb)
const PRESETS: [string, string, string, "weight" | "done", number?][] = [
  ["Push", "Warm up", "", "done"],
  ["Push", "Barbell Bench Press", "3 x 12", "weight", 115],
  ["Push", "Dumbell Incline Press", "3 x 12", "weight", 40],
  ["Push", "Overhead Shoulder Press", "3 x 12", "weight"],
  ["Push", "Lateral Raises", "3 x 12", "weight"],
  ["Push", "Pec Deck", "3 x 12", "weight", 90],
  ["Push", "Tricep Pushdowns", "3 x 12", "weight"],
  ["Push", "Back Extension", "3 x 12", "weight"],
  ["Pull + Biceps", "Warm up", "", "done"],
  ["Pull + Biceps", "Assisted Pull Ups", "3 x 12", "weight"],
  ["Pull + Biceps", "Lat Pulldown", "3 x 12", "weight", 100],
  ["Pull + Biceps", "Seated Cable Row", "3 x 12", "weight"],
  ["Pull + Biceps", "Face Pulls", "3 x 12", "weight"],
  ["Pull + Biceps", "Single-arm Dumbell Row", "3 x 12", "weight"],
  ["Pull + Biceps", "Hammer Curl", "3 x 12", "weight"],
  ["Pull + Biceps", "Preacher Curl", "3 x 12", "weight"],
  ["Legs", "Warm up", "", "done"],
  ["Legs", "Smith Machine Squat", "3 x 12", "weight"],
  ["Legs", "Romanian Deadlift", "3 x 12", "weight", 135],
  ["Legs", "Bulgarian Split Squat", "3 x 12", "weight"],
  ["Legs", "Leg Curl", "3 x 12", "weight"],
  ["Legs", "Leg Extension", "3 x 12", "weight"],
  ["Legs", "Calf Raises", "3 x 12", "weight"],
  ["Biceps + Core + Cardio", "Warm up", "", "done"],
  ["Biceps + Core + Cardio", "Dumbell Curl", "3 x 12", "weight"],
  ["Biceps + Core + Cardio", "Hammer Curl", "3 x 12", "weight"],
  ["Biceps + Core + Cardio", "Overhead Triceps Extension", "3 x 12", "weight"],
  ["Biceps + Core + Cardio", "Reverse Curl", "3 x 10-12", "weight"],
  ["Biceps + Core + Cardio", "Wrist Curl", "3 x 12-20", "weight"],
  ["Biceps + Core + Cardio", "Sit up", "3 x 12", "weight"],
  ["Biceps + Core + Cardio", "Leg Raises", "3 x 12", "weight"],
  ["Biceps + Core + Cardio", "Cable Crunches", "3 x 12", "weight"],
  ["Biceps + Core + Cardio", "Cardio", "15-20 min", "done"],
  ["Mat abs", "Dead Bug", "10 per side", "done"],
  ["Mat abs", "Reverse Crunch", "12-15", "done"],
  ["Mat abs", "Bicycle Crunch", "20 total", "done"],
  ["Mat abs", "Plank", "30-45 s", "done"],
  ["Mat abs", "Side Plank", "20-30 s per side", "done"],
];

async function main() {
  const prisma = db();
  const dayNames = [...new Set(PRESETS.map(([day]) => day))];
  const days = new Map<string, number>();
  for (const [i, name] of dayNames.entries()) {
    const day = await prisma.day.upsert({ where: { name }, create: { name, position: i }, update: {} });
    days.set(name, day.id);
  }

  // An exercise in several days (Warm up, Hammer Curl) is one row, so its last weight is shared.
  const exercises = new Map<string, number>();
  for (const [, name, target, kind, start] of PRESETS) {
    if (exercises.has(name)) continue;
    const ex = await prisma.exercise.upsert({
      where: { name },
      create: { name, target, kind, startWeight: start ?? null },
      update: {},
    });
    exercises.set(name, ex.id);
  }

  const position = new Map<string, number>();
  for (const [day, name] of PRESETS) {
    const i = position.get(day) ?? 0;
    position.set(day, i + 1);
    const key = { dayId: days.get(day)!, exerciseId: exercises.get(name)! };
    await prisma.dayExercise.upsert({ where: { dayId_exerciseId: key }, create: { ...key, position: i }, update: {} });
  }
  console.log(`Seeded ${dayNames.length} days and ${exercises.size} exercises.`);
}

main()
  .then(() => db().$disconnect())
  .catch(async (err) => {
    console.error(err);
    await db().$disconnect();
    process.exit(1);
  });

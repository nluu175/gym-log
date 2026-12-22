// Seeds the exercise list (the old Exercises sheet). Safe to run again: existing exercises are left as they are.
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
  // An exercise in several days (Warm up, Hammer Curl) becomes one row, so its last weight is shared.
  const byName = new Map<string, { name: string; target: string; kind: "weight" | "done"; startWeight: number | null; days: string[]; position: number }>();
  PRESETS.forEach(([day, name, target, kind, start], i) => {
    const found = byName.get(name);
    if (found) found.days.push(day);
    else byName.set(name, { name, target, kind, startWeight: start ?? null, days: [day], position: name === "Warm up" ? 0 : i + 1 });
  });

  const prisma = db();
  for (const ex of byName.values()) {
    await prisma.exercise.upsert({ where: { name: ex.name }, create: ex, update: {} });
  }
  console.log(`Seeded ${byName.size} exercises.`);
}

main()
  .then(() => db().$disconnect())
  .catch(async (err) => {
    console.error(err);
    await db().$disconnect();
    process.exit(1);
  });

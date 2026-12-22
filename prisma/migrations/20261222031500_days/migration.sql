-- Preset days get their own tables, so each day keeps its own exercise order.
-- Exercise.days (names) and Exercise.position move into Day and DayExercise; existing data is copied over.

-- CreateTable
CREATE TABLE "Day" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Day_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DayExercise" (
    "dayId" INTEGER NOT NULL,
    "exerciseId" INTEGER NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "DayExercise_pkey" PRIMARY KEY ("dayId","exerciseId")
);

-- CreateIndex
CREATE UNIQUE INDEX "Day_name_key" ON "Day"("name");

-- CreateIndex
CREATE INDEX "DayExercise_dayId_position_idx" ON "DayExercise"("dayId", "position");

-- AddForeignKey
ALTER TABLE "DayExercise" ADD CONSTRAINT "DayExercise_dayId_fkey" FOREIGN KEY ("dayId") REFERENCES "Day"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DayExercise" ADD CONSTRAINT "DayExercise_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Copy the days in the order the app listed them: walk the exercises by position
-- (then id), reading each one's days in array order, and keep each day's first appearance.
INSERT INTO "Day" ("name", "position")
SELECT name, (ROW_NUMBER() OVER (ORDER BY first_seen))::int - 1
FROM (
    SELECT d.name, MIN(ARRAY[e."position", e.id, d.ord::int]) AS first_seen
    FROM "Exercise" e
    CROSS JOIN LATERAL unnest(e."days") WITH ORDINALITY AS d(name, ord)
    GROUP BY d.name
) AS days;

-- Copy each day's exercises, keeping their current order.
INSERT INTO "DayExercise" ("dayId", "exerciseId", "position")
SELECT day.id, e.id, (ROW_NUMBER() OVER (PARTITION BY day.id ORDER BY e."position", e.id))::int - 1
FROM "Exercise" e
CROSS JOIN LATERAL unnest(e."days") AS d(name)
JOIN "Day" day ON day.name = d.name;

-- AlterTable
ALTER TABLE "Exercise" DROP COLUMN "days",
DROP COLUMN "position";

# Mockups

Phone screens (390 × 844) for the Neon version of the app. The live, editable canvas is at
https://claude.ai/artifact/YSA4v2rVoEKa4hUHRDUmeh (private to the owner).

These files are the canvas's source. They need the canvas runtime (`support.js`) to render, so open
the canvas to see them; Share › Export there saves PNG or PDF copies if you want images in the repo.

| File | Screen |
| --- | --- |
| `Main.dc.html` | Today: week strip, suggested day with **Change day**, recent workouts |
| `PickDay.dc.html` | Start workout: pick a preset day (or an empty workout), date can be changed |
| `Workout.dc.html` | Workout in progress: several sets per exercise, weight auto-filled from the last set |
| `AddExercise.dc.html` | Add any exercise from the list, or a one-off custom exercise |
| `History.dc.html` | Month calendar of past workouts with a summary of the selected day |
| `DayDetail.dc.html` | A past day: every set, tap to edit, add sets or exercises |
| `EditSet.dc.html` | Edit or delete one set |
| `Exercises.dc.html` | Exercises tab: pick a day (or All, Hidden), reorder its exercises, add one |
| `EditExercise.dc.html` | Edit an exercise: name, type, target, start weight, which days, hide, delete |
| `DayOptions.dc.html` | Rename, reorder, add or delete a day |

`canvas.json` holds the layout and the data-model note.

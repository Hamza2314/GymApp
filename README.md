# Gym Tracker

A phone-first workout tracker (React + Vite), installable from the browser and usable offline.

- **Today:** your round, the next day in your plan, and when you last trained each day.
- **Plan:** your days in order. Rename, reorder, duplicate and delete days; add, edit, reorder, move or copy exercises between days.
- **Workout:** log weight and reps (one weight for all sets, or per set), tick sets, rest timer, last-time hints, progression level.
- **History** and **Stats:** every finished workout, weekly streak, a 16-week calendar, and charts and bests for each exercise.

Finishing the last day of the plan completes a round and starts the next one from day 1.

Data stays in the browser on your phone. Use Settings → Export now and then to keep a backup.

```
npm install
npm run dev      # local
npm run build    # production build in dist/
```

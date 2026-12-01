import { v4 as uuid } from "uuid";
import { arrayMove } from "@dnd-kit/sortable";

/* ---------- builders ---------- */

export function newExercise(name = "", setCount = 3) {
  return {
    id: uuid(),
    name,
    level: 1,
    perSet: false,
    weight: "",
    notes: "",
    sets: Array.from({ length: setCount }, () => ({ weight: "", reps: "" })),
  };
}

export function newDay(name, exerciseNames = []) {
  return { id: uuid(), name, exercises: exerciseNames.map((n) => newExercise(n)) };
}

function cloneExercise(ex) {
  return { ...ex, id: uuid(), sets: ex.sets.map((s) => ({ ...s })) };
}

/* ---------- numbers ---------- */

export function parseNum(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

export function cleanDecimal(v) {
  let s = v.replace(",", ".").replace(/[^0-9.]/g, "");
  const dot = s.indexOf(".");
  if (dot !== -1) s = s.slice(0, dot + 1) + s.slice(dot + 1).replace(/\./g, "");
  return s.slice(0, 6);
}

export function cleanInt(v) {
  return v.replace(/[^0-9]/g, "").slice(0, 3);
}

export function fmtNum(n) {
  if (n === null || n === undefined) return "";
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
}

/* ---------- progress ---------- */

export function getNextDay(state) {
  return state.days.find((d) => d.id === state.progress.nextDayId) || state.days[0] || null;
}

function advanceFrom(state, dayId) {
  const { days, progress } = state;
  const idx = days.findIndex((d) => d.id === dayId);
  if (idx === -1 || !days.length) return progress;
  if (idx >= days.length - 1) return { nextDayId: days[0].id, round: progress.round + 1 };
  return { ...progress, nextDayId: days[idx + 1].id };
}

export function isLastDay(state, dayId) {
  const idx = state.days.findIndex((d) => d.id === dayId);
  return idx !== -1 && idx === state.days.length - 1;
}

/* ---------- actions: (state, ...args) => state, always pure ---------- */

const mapDay = (s, dayId, fn) => ({
  ...s,
  days: s.days.map((d) => (d.id === dayId ? fn(d) : d)),
});

const mapEx = (s, dayId, exId, fn) =>
  mapDay(s, dayId, (d) => ({
    ...d,
    exercises: d.exercises.map((e) => (e.id === exId ? fn(e) : e)),
  }));

export const A = {
  addDay: (s, day) => ({
    ...s,
    days: [...s.days, day],
    progress: s.progress.nextDayId ? s.progress : { ...s.progress, nextDayId: day.id },
  }),

  addDays: (s, days) => days.reduce((acc, d) => A.addDay(acc, d), s),

  renameDay: (s, dayId, name) => mapDay(s, dayId, (d) => ({ ...d, name })),

  duplicateDay: (s, dayId, name) => {
    const idx = s.days.findIndex((d) => d.id === dayId);
    if (idx === -1) return s;
    const src = s.days[idx];
    const copy = { id: uuid(), name, exercises: src.exercises.map(cloneExercise) };
    const days = [...s.days];
    days.splice(idx + 1, 0, copy);
    return { ...s, days };
  },

  deleteDay: (s, dayId) => {
    const idx = s.days.findIndex((d) => d.id === dayId);
    if (idx === -1) return s;
    const days = s.days.filter((d) => d.id !== dayId);
    let progress = s.progress;
    if (progress.nextDayId === dayId) {
      progress = { ...progress, nextDayId: (days[idx] || days[0])?.id ?? null };
    }
    return {
      ...s,
      days,
      progress,
      active: s.active?.dayId === dayId ? null : s.active,
    };
  },

  moveDay: (s, from, to) => {
    if (to < 0 || to >= s.days.length || from === to) return s;
    return { ...s, days: arrayMove(s.days, from, to) };
  },

  addExercise: (s, dayId, ex) =>
    mapDay(s, dayId, (d) => ({ ...d, exercises: [...d.exercises, ex] })),

  updateExercise: (s, dayId, exId, patch) =>
    mapEx(s, dayId, exId, (e) => ({ ...e, ...patch })),

  replaceExercise: (s, dayId, ex) => mapEx(s, dayId, ex.id, () => ex),

  updateSet: (s, dayId, exId, index, patch) =>
    mapEx(s, dayId, exId, (e) => ({
      ...e,
      sets: e.sets.map((st, i) => (i === index ? { ...st, ...patch } : st)),
    })),

  addSet: (s, dayId, exId) =>
    mapEx(s, dayId, exId, (e) => {
      const last = e.sets[e.sets.length - 1] || { weight: "", reps: "" };
      return { ...e, sets: [...e.sets, { ...last }] };
    }),

  removeSet: (s, dayId, exId) =>
    mapEx(s, dayId, exId, (e) =>
      e.sets.length > 1 ? { ...e, sets: e.sets.slice(0, -1) } : e
    ),

  deleteExercise: (s, dayId, exId) =>
    mapDay(s, dayId, (d) => ({ ...d, exercises: d.exercises.filter((e) => e.id !== exId) })),

  duplicateExercise: (s, dayId, exId) =>
    mapDay(s, dayId, (d) => {
      const idx = d.exercises.findIndex((e) => e.id === exId);
      if (idx === -1) return d;
      const exercises = [...d.exercises];
      exercises.splice(idx + 1, 0, cloneExercise(d.exercises[idx]));
      return { ...d, exercises };
    }),

  moveExercise: (s, fromDayId, exId, toDayId, copy) => {
    const src = s.days.find((d) => d.id === fromDayId)?.exercises.find((e) => e.id === exId);
    if (!src || fromDayId === toDayId) return s;
    let next = copy ? s : A.deleteExercise(s, fromDayId, exId);
    next = A.addExercise(next, toDayId, copy ? cloneExercise(src) : src);
    return next;
  },

  reorderExercise: (s, dayId, from, to) =>
    mapDay(s, dayId, (d) => {
      if (to < 0 || to >= d.exercises.length || from === to) return d;
      return { ...d, exercises: arrayMove(d.exercises, from, to) };
    }),

  startWorkout: (s, dayId, now) => ({
    ...s,
    active: { dayId, round: s.progress.round, startedAt: now, done: {} },
  }),

  toggleSet: (s, exId, index) => {
    if (!s.active) return s;
    const cur = [...(s.active.done[exId] || [])];
    cur[index] = !cur[index];
    return { ...s, active: { ...s.active, done: { ...s.active.done, [exId]: cur } } };
  },

  setExerciseDone: (s, exId, count, value) => {
    if (!s.active) return s;
    const arr = Array.from({ length: count }, () => value);
    return { ...s, active: { ...s.active, done: { ...s.active.done, [exId]: arr } } };
  },

  finishWorkout: (s, sessionId, now, markAll) => {
    const { active } = s;
    if (!active) return s;
    const day = s.days.find((d) => d.id === active.dayId);
    if (!day) return { ...s, active: null };
    const exercises = day.exercises
      .map((ex) => {
        const done = active.done[ex.id] || [];
        const sets = ex.sets
          .map((st, i) => ({
            weight: parseNum(ex.perSet ? st.weight : ex.weight),
            reps: parseNum(st.reps),
            done: markAll || !!done[i],
          }))
          .filter((st) => st.done)
          .map(({ weight, reps }) => ({ weight, reps }));
        return { id: ex.id, name: ex.name || "Exercise", level: ex.level, notes: ex.notes, sets };
      })
      .filter((e) => e.sets.length > 0);
    const session = {
      id: sessionId,
      dayId: day.id,
      dayName: day.name,
      round: active.round,
      startedAt: active.startedAt,
      finishedAt: now,
      exercises,
    };
    return {
      ...s,
      sessions: [...s.sessions, session],
      progress: advanceFrom(s, day.id),
      active: null,
    };
  },

  discardWorkout: (s) => ({ ...s, active: null }),

  skipDay: (s) => {
    const next = getNextDay(s);
    return next ? { ...s, progress: advanceFrom(s, next.id) } : s;
  },

  setProgress: (s, patch) => ({ ...s, progress: { ...s.progress, ...patch } }),

  deleteSession: (s, id) => ({ ...s, sessions: s.sessions.filter((x) => x.id !== id) }),

  updateSettings: (s, patch) => ({ ...s, settings: { ...s.settings, ...patch } }),

  replaceAll: (_s, next) => next,
};

/* ---------- history lookups ---------- */

const key = (name) => (name || "").trim().toLowerCase();

export function lastPerformance(sessions, ex) {
  for (let i = sessions.length - 1; i >= 0; i--) {
    const found =
      sessions[i].exercises.find((e) => e.id === ex.id) ||
      (ex.name ? sessions[i].exercises.find((e) => key(e.name) === key(ex.name)) : null);
    if (found) return { session: sessions[i], exercise: found };
  }
  return null;
}

export function lastSessionForDay(sessions, dayId) {
  for (let i = sessions.length - 1; i >= 0; i--) {
    if (sessions[i].dayId === dayId) return sessions[i];
  }
  return null;
}

export function formatSets(sets) {
  return sets
    .map((st) => {
      const w = st.weight !== null && st.weight !== undefined ? fmtNum(st.weight) : null;
      const r = st.reps !== null && st.reps !== undefined ? fmtNum(st.reps) : "?";
      return w !== null ? `${w}×${r}` : `${r} reps`;
    })
    .join(", ");
}

/* ---------- stats ---------- */

export function startOfDay(ts) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function startOfWeek(ts) {
  const d = new Date(startOfDay(ts));
  const dow = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - dow);
  return d.getTime();
}

const WEEK = 7 * 24 * 3600 * 1000;

export function weekStats(sessions, now = Date.now()) {
  const thisWeekStart = startOfWeek(now);
  const weeks = new Set(sessions.map((s) => startOfWeek(s.finishedAt)));
  const thisWeek = sessions.filter((s) => s.finishedAt >= thisWeekStart).length;
  let streak = 0;
  // The current week only counts once it has a workout, so a fresh Monday never breaks the streak.
  let cursor = weeks.has(thisWeekStart) ? thisWeekStart : startOfWeek(thisWeekStart - WEEK / 2);
  while (weeks.has(cursor)) {
    streak++;
    cursor = startOfWeek(cursor - WEEK / 2);
  }
  return { thisWeek, streak };
}

export const e1rm = (w, r) => (w && r ? (r === 1 ? w : w * (1 + r / 30)) : null);

export function sessionTotals(session) {
  let sets = 0;
  let volume = 0;
  for (const ex of session.exercises) {
    for (const st of ex.sets) {
      sets++;
      if (st.weight && st.reps) volume += st.weight * st.reps;
    }
  }
  return { sets, volume, exercises: session.exercises.length };
}

export function exerciseStats(sessions) {
  const map = new Map();
  for (const s of sessions) {
    for (const ex of s.exercises) {
      const k = key(ex.name);
      if (!k) continue;
      if (!map.has(k)) map.set(k, { name: ex.name, entries: [] });
      const item = map.get(k);
      item.name = ex.name;
      let best = null;
      let bestE = null;
      let maxReps = null;
      for (const st of ex.sets) {
        if (st.weight !== null && (best === null || st.weight > best)) best = st.weight;
        const e = e1rm(st.weight, st.reps);
        if (e !== null && (bestE === null || e > bestE)) bestE = e;
        if (st.reps !== null && (maxReps === null || st.reps > maxReps)) maxReps = st.reps;
      }
      item.entries.push({
        date: s.finishedAt,
        best,
        e1rm: bestE,
        maxReps,
        level: ex.level,
        sets: ex.sets,
        dayName: s.dayName,
      });
    }
  }
  return [...map.values()]
    .map((it) => {
      const weights = it.entries.map((e) => e.best).filter((x) => x !== null);
      const es = it.entries.map((e) => e.e1rm).filter((x) => x !== null);
      const reps = it.entries.map((e) => e.maxReps).filter((x) => x !== null);
      return {
        ...it,
        pr: weights.length ? Math.max(...weights) : null,
        bestE1rm: es.length ? Math.max(...es) : null,
        bestReps: reps.length ? Math.max(...reps) : null,
        last: it.entries[it.entries.length - 1],
      };
    })
    .sort((a, b) => b.last.date - a.last.date);
}

/* ---------- starter plans ---------- */

export const TEMPLATES = [
  {
    name: "Push / Pull / Legs",
    days: [
      ["Push", ["Bench Press", "Overhead Press", "Incline Dumbbell Press", "Lateral Raises", "Triceps Pushdown"]],
      ["Pull", ["Pull-Ups", "Barbell Bent-Over Row", "Lat Pulldown", "Face Pulls", "Barbell Curl"]],
      ["Legs", ["Squat", "Romanian Deadlift", "Leg Press", "Leg Curl", "Calf Raises"]],
    ],
  },
  {
    name: "Upper / Lower",
    days: [
      ["Upper", ["Bench Press", "Barbell Bent-Over Row", "Overhead Press", "Lat Pulldown", "Dumbbell Curl", "Triceps Pushdown"]],
      ["Lower", ["Squat", "Romanian Deadlift", "Leg Press", "Leg Curl", "Calf Raises"]],
    ],
  },
  {
    name: "Full body A / B",
    days: [
      ["Full body A", ["Squat", "Bench Press", "Barbell Bent-Over Row", "Lateral Raises", "Plank"]],
      ["Full body B", ["Deadlift", "Overhead Press", "Pull-Ups", "Bulgarian Split Squat", "Hanging Leg Raise"]],
    ],
  },
];

export function exerciseSummary(ex, unit) {
  const reps = ex.sets.map((s) => s.reps).filter(Boolean);
  const sameReps = reps.length === ex.sets.length && reps.every((r) => r === reps[0]);
  let text = `${ex.sets.length} × ${sameReps ? reps[0] : reps.length ? ex.sets.map((s) => s.reps || "?").join("/") : "?"}`;
  if (ex.perSet) {
    const ws = ex.sets.map((s) => parseNum(s.weight)).filter((w) => w !== null);
    if (ws.length) {
      const lo = Math.min(...ws);
      const hi = Math.max(...ws);
      text += ` · ${lo === hi ? fmtNum(lo) : `${fmtNum(lo)} to ${fmtNum(hi)}`} ${unit}`;
    }
  } else if (parseNum(ex.weight) !== null) {
    text += ` · ${fmtNum(parseNum(ex.weight))} ${unit}`;
  }
  return text;
}

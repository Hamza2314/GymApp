import { v4 as uuid } from "uuid";
import { Capacitor } from "@capacitor/core";
import { DEFAULT_ACCENT } from "./themes";

export const STORAGE_KEY = "gym-tracker-data";
export const VERSION = 2;
export const DEFAULT_SETTINGS = {
  unit: "kg",
  restSec: 90,
  autoRest: true,
  accent: DEFAULT_ACCENT,
  autoFinish: true,
  autoFinishMin: 30,
  workoutNotification: true,
  syncSameName: true,
};

export function emptyState() {
  return {
    version: VERSION,
    days: [],
    progress: { nextDayId: null, round: 1 },
    active: null,
    sessions: [],
    body: {},
    settings: { ...DEFAULT_SETTINGS },
  };
}

const str = (v) => (v === null || v === undefined ? "" : String(v));

function normalizeExercise(ex) {
  const sets = Array.isArray(ex.sets) && ex.sets.length ? ex.sets : ["", "", ""];
  return {
    id: ex.id || uuid(),
    name: ex.name || "",
    level: Number.isFinite(ex.level) && ex.level > 0 ? ex.level : 1,
    perSet: !!ex.perSet,
    weight: str(ex.weight),
    notes: ex.notes || "",
    // v1 stored sets as plain rep strings; v2 stores { weight, reps }.
    sets: sets.map((s) =>
      s !== null && typeof s === "object"
        ? { weight: str(s.weight), reps: str(s.reps) }
        : { weight: "", reps: str(s) }
    ),
  };
}

export function normalize(raw) {
  const base = emptyState();
  if (!raw || !Array.isArray(raw.days)) return base;
  const days = raw.days.map((d) => ({
    id: d.id || uuid(),
    name: d.name || "Day",
    exercises: (d.exercises || []).map(normalizeExercise),
  }));
  const progress = { ...base.progress, ...(raw.progress || {}) };
  if (!days.some((d) => d.id === progress.nextDayId)) {
    progress.nextDayId = days[0]?.id ?? null;
  }
  if (!Number.isFinite(progress.round) || progress.round < 1) progress.round = 1;
  const active =
    raw.active && days.some((d) => d.id === raw.active.dayId)
      ? { done: {}, ...raw.active }
      : null;
  return {
    version: VERSION,
    days,
    progress,
    active,
    sessions: Array.isArray(raw.sessions) ? [...raw.sessions].sort((a, b) => a.finishedAt - b.finishedAt) : [],
    body: raw.body && typeof raw.body === "object" && !Array.isArray(raw.body) ? raw.body : {},
    ...(raw.autoFinished ? { autoFinished: raw.autoFinished } : {}),
    settings: { ...DEFAULT_SETTINGS, ...(raw.settings || {}) },
  };
}

export function loadState() {
  let raw = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw);
    if (!parsed.version) {
      // Keep the old format untouched once, in case the migration ever needs redoing.
      localStorage.setItem(STORAGE_KEY + "-v1-backup", raw);
    }
    return normalize(parsed);
  } catch {
    if (raw) {
      try {
        localStorage.setItem(STORAGE_KEY + "-unreadable", raw);
      } catch {
        /* storage full or blocked */
      }
    }
    return emptyState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* storage full or blocked */
  }
}

export async function exportBackup(state) {
  const json = JSON.stringify(state, null, 2);
  const date = new Date().toISOString().slice(0, 10);
  const name = `gym-backup-${date}.json`;

  if (Capacitor.isNativePlatform()) {
    // A web download does nothing inside the app: save the file, then open the share sheet
    // so it can go to Drive, Files, email or a chat.
    const { Filesystem, Directory, Encoding } = await import("@capacitor/filesystem");
    const { Share } = await import("@capacitor/share");
    const { uri } = await Filesystem.writeFile({
      path: name,
      data: json,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    await Share.share({ title: "Gym backup", files: [uri], dialogTitle: "Save backup" });
    return;
  }

  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function readBackup(file) {
  const data = JSON.parse(await file.text());
  if (!data || !Array.isArray(data.days)) throw new Error("This file is not a Gym Tracker backup.");
  return normalize(data);
}

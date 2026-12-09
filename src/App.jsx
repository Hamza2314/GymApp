import { useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { ClipboardList, History as HistoryIcon, House, Play, TrendingUp, Weight } from "lucide-react";
import { StoreProvider, useStore, useNow } from "./hooks/useStore";
import { UIProvider, useUI } from "./components/ui";
import Today from "./screens/Today";
import Plan from "./screens/Plan";
import Workout from "./screens/Workout";
import History from "./screens/History";
import Stats from "./screens/Stats";
import Body from "./screens/Body";
import { v4 as uuid } from "uuid";
import { A, autoFinishAt } from "./lib/logic";
import { hideWorkoutNotification, showWorkoutNotification } from "./lib/native";
import { duration } from "./lib/format";
import "./App.css";

const TABS = [
  { id: "today", label: "Today", icon: House },
  { id: "plan", label: "Plan", icon: ClipboardList },
  { id: "body", label: "Body", icon: Weight },
  { id: "history", label: "History", icon: HistoryIcon },
  { id: "stats", label: "Stats", icon: TrendingUp },
];

export default function App() {
  return (
    <StoreProvider>
      <UIProvider>
        <Shell />
      </UIProvider>
    </StoreProvider>
  );
}

function Shell() {
  const { state, run } = useStore();
  const ui = useUI();
  const [tab, setTab] = useState("today");
  const [workoutOpen, setWorkoutOpen] = useState(() => !!state.active);
  useAndroidBack({ ui, workoutOpen: workoutOpen && !!state.active, setWorkoutOpen, tab, setTab });
  useAutoFinish(state, run, ui, () => setWorkoutOpen(false));
  useWorkoutNotification(state);
  const now = useNow(1000, !!state.active && !workoutOpen);
  const activeDay = state.active && state.days.find((d) => d.id === state.active.dayId);

  const startDay = (day) => {
    if (state.active) {
      setWorkoutOpen(true);
      return;
    }
    run(A.startWorkout, day.id, Date.now());
    setWorkoutOpen(true);
    window.scrollTo(0, 0);
  };

  const goTo = (id) => {
    setTab(id);
    window.scrollTo(0, 0);
  };

  return (
    <div className="app">
      <main>
        {tab === "today" && <Today startDay={startDay} openWorkout={() => setWorkoutOpen(true)} goTo={goTo} />}
        {tab === "plan" && <Plan startDay={startDay} />}
        {tab === "body" && <Body />}
        {tab === "history" && <History />}
        {tab === "stats" && <Stats />}
      </main>

      {activeDay && workoutOpen && <Workout onMinimize={() => setWorkoutOpen(false)} />}

      <div className="bottom">
        {activeDay && !workoutOpen && (
          <button className="mini-workout" onClick={() => setWorkoutOpen(true)}>
            <span className="pulse" />
            <span className="grow">
              <strong>{activeDay.name}</strong>
              <span className="muted small"> · in progress</span>
            </span>
            <span className="mono">{duration(now - state.active.startedAt)}</span>
            <Play size={16} fill="currentColor" />
          </button>
        )}
        <nav className="tabbar">
          {TABS.map((t) => (
            <button key={t.id} className={tab === t.id ? "on" : ""} onClick={() => goTo(t.id)}>
              <t.icon size={22} strokeWidth={tab === t.id ? 2.4 : 1.8} />
              <span>{t.label}</span>
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
}

/** Ends a workout that has seen no activity for the chosen number of minutes. */
function useAutoFinish(state, run, ui, closeWorkout) {
  const at = autoFinishAt(state);
  const [wake, setWake] = useState(0);

  useEffect(() => {
    if (!at) return undefined;
    const left = at - Date.now();
    if (left <= 0) {
      run(A.autoFinishWorkout, uuid());
      return undefined;
    }
    // Timers can stall while the phone sleeps; coming back to the app checks again.
    const t = setTimeout(() => setWake((n) => n + 1), Math.min(left + 500, 2 ** 31 - 1));
    return () => clearTimeout(t);
  }, [at, wake, run]);

  useEffect(() => {
    const onShow = () => document.visibilityState === "visible" && setWake((n) => n + 1);
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, []);

  const finishedId = state.autoFinished;
  useEffect(() => {
    if (!finishedId) return;
    const s = state.sessions.find((x) => x.id === finishedId);
    run(A.clearAutoFinished);
    ui.stopRest();
    closeWorkout();
    ui.toast(
      s
        ? `${s.dayName} was ended after ${state.settings.autoFinishMin} min without activity. You can fix it in History.`
        : "The forgotten workout was ended.",
      { ms: 7000 }
    );
  }, [finishedId]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Keeps the lock-screen "workout in progress" notification in step with the workout. */
function useWorkoutNotification(state) {
  const { active, settings } = state;
  const day = active && state.days.find((d) => d.id === active.dayId);
  const on = !!(day && settings.workoutNotification);
  let total = 0;
  let done = 0;
  if (day) {
    for (const e of day.exercises) {
      total += e.sets.length;
      done += e.sets.filter((_, i) => active.done[e.id]?.[i]).length;
    }
  }
  const at = autoFinishAt(state);
  const title = day ? `${day.name} · in progress` : "";
  const body = day ? `Round ${active.round} · ${done}/${total} sets done` : "";

  useEffect(() => {
    if (!on) {
      hideWorkoutNotification();
      return;
    }
    showWorkoutNotification({
      title,
      body,
      startedAt: active.startedAt,
      timeoutMs: at ? Math.max(1000, at - Date.now()) : 0,
    });
  }, [on, title, body, at, active?.startedAt]);
}

/** Android back button: close a menu, then the workout, then go to Today, then leave the app. */
function useAndroidBack(current) {
  const ref = useRef(current);
  useEffect(() => {
    ref.current = current;
  });
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return undefined;
    let handle;
    let cancelled = false;
    import("@capacitor/app").then(({ App: NativeApp }) => {
      if (cancelled) return;
      handle = NativeApp.addListener("backButton", () => {
        const { ui, workoutOpen, setWorkoutOpen, tab, setTab } = ref.current;
        if (ui.sheetOpen) ui.closeSheet();
        else if (workoutOpen) setWorkoutOpen(false);
        else if (tab !== "today") setTab("today");
        else NativeApp.minimizeApp();
      });
    });
    return () => {
      cancelled = true;
      handle?.then((h) => h.remove());
    };
  }, []);
}

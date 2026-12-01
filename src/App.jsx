import { useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { ClipboardList, History as HistoryIcon, House, Play, TrendingUp } from "lucide-react";
import { StoreProvider, useStore, useNow } from "./hooks/useStore";
import { UIProvider, useUI } from "./components/ui";
import Today from "./screens/Today";
import Plan from "./screens/Plan";
import Workout from "./screens/Workout";
import History from "./screens/History";
import Stats from "./screens/Stats";
import { A } from "./lib/logic";
import { duration } from "./lib/format";
import "./App.css";

const TABS = [
  { id: "today", label: "Today", icon: House },
  { id: "plan", label: "Plan", icon: ClipboardList },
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

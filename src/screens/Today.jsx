import { Check, Dumbbell, Flame, Play, Repeat, Settings, Shuffle, SkipForward, SlidersHorizontal, Trophy } from "lucide-react";
import { useStore, useNow } from "../hooks/useStore";
import { useUI } from "../components/ui";
import { SettingsSheet, ProgressSheet } from "../components/SettingsSheet";
import { A, TEMPLATES, getNextDay, lastSessionForDay, newDay, weekStats } from "../lib/logic";
import { duration, greeting, longDate, relativeDay } from "../lib/format";

export default function Today({ startDay, openWorkout, goTo }) {
  const { state, run } = useStore();
  const ui = useUI();
  const now = useNow(1000, !!state.active);
  const { days, progress, sessions, active } = state;

  const header = (
    <header className="screen-head">
      <div>
        <p className="eyebrow">{longDate(now)}</p>
        <h1>{greeting()}</h1>
      </div>
      <button className="icon-btn" onClick={() => ui.openSheet((close) => <SettingsSheet close={close} />)} aria-label="Settings">
        <Settings size={22} />
      </button>
    </header>
  );

  if (!days.length) {
    return (
      <div className="screen">
        {header}
        <div className="card empty-hero">
          <div className="empty-icon">
            <Dumbbell size={28} />
          </div>
          <h2>Build your plan</h2>
          <p className="muted">
            A plan is your list of training days in order. You train them one after another, and every time you finish
            the last day, a new round starts.
          </p>
        </div>
        <h4 className="section-title">Start from a template</h4>
        <div className="stack">
          {TEMPLATES.map((t) => (
            <button
              key={t.name}
              className="card template"
              onClick={() => {
                run(A.addDays, t.days.map(([name, ex]) => newDay(name, ex)));
                ui.toast(`${t.name} added. Adjust it any time in Plan.`);
              }}
            >
              <strong>{t.name}</strong>
              <span className="muted small">{t.days.map(([n]) => n).join(" · ")}</span>
            </button>
          ))}
          <button className="btn ghost block" onClick={() => goTo("plan")}>
            Start empty
          </button>
        </div>
      </div>
    );
  }

  const next = getNextDay(state);
  const nextIdx = days.findIndex((d) => d.id === next.id);
  const lastSession = sessions[sessions.length - 1];
  const { thisWeek, streak } = weekStats(sessions);
  const activeDay = active && days.find((d) => d.id === active.dayId);

  const chooseDay = () =>
    ui.pickDay({
      title: "Train a different day",
      days,
      highlightId: next.id,
      onPick: (d) => startDay(d),
    });

  return (
    <div className="screen">
      {header}

      {activeDay ? (
        <div className="card hero live">
          <div className="hero-top">
            <span className="badge live-badge">
              <span className="pulse" /> In progress
            </span>
            <span className="badge">Round {active.round}</span>
          </div>
          <h2 className="hero-title">{activeDay.name}</h2>
          <p className="hero-sub mono">{duration(now - active.startedAt)}</p>
          <button className="btn primary block lg" onClick={openWorkout}>
            <Play size={18} fill="currentColor" /> Resume workout
          </button>
        </div>
      ) : (
        <div className="card hero">
          <div className="hero-top">
            <span className="badge accent">
              <Repeat size={13} /> Round {progress.round}
            </span>
            <span className="muted small">
              Day {nextIdx + 1} of {days.length}
            </span>
            <button className="icon-btn sm push" onClick={() => ui.openSheet((close) => <ProgressSheet close={close} />)} aria-label="Adjust round and day">
              <SlidersHorizontal size={18} />
            </button>
          </div>
          <p className="eyebrow">Up next</p>
          <h2 className="hero-title">{next.name}</h2>
          <p className="hero-sub">
            {next.exercises.length} exercise{next.exercises.length === 1 ? "" : "s"}
            {(() => {
              const prev = lastSessionForDay(sessions, next.id);
              return prev ? ` · last done ${relativeDay(prev.finishedAt)}` : " · not done yet";
            })()}
          </p>
          <button className="btn primary block lg" onClick={() => startDay(next)}>
            <Play size={18} fill="currentColor" /> Start workout
          </button>
          <div className="row gap hero-actions">
            <button
              className="btn ghost grow sm"
              onClick={() =>
                ui.undoable(`Skipped ${next.name}`, () => run(A.skipDay))
              }
            >
              <SkipForward size={16} /> Skip
            </button>
            <button className="btn ghost grow sm" onClick={chooseDay}>
              <Shuffle size={16} /> Other day
            </button>
          </div>
        </div>
      )}

      {lastSession && (
        <p className="last-line">
          Last workout: <strong>{lastSession.dayName}</strong> {relativeDay(lastSession.finishedAt)}
          <span className="muted"> · round {lastSession.round}</span>
        </p>
      )}

      <div className="stat-grid">
        <Stat icon={Flame} value={thisWeek} label="This week" />
        <Stat icon={Trophy} value={streak} label={streak === 1 ? "Week streak" : "Weeks streak"} />
        <Stat icon={Check} value={sessions.length} label="Workouts" />
      </div>

      <div className="section-head">
        <h4 className="section-title">Round {progress.round}</h4>
        <span className="muted small">
          {nextIdx} of {days.length} done
        </span>
      </div>
      <div className="round-bar">
        {days.map((d, i) => (
          <span key={d.id} className={i < nextIdx ? "done" : i === nextIdx ? "current" : ""} />
        ))}
      </div>
      <div className="card list">
        {days.map((d, i) => {
          const prev = lastSessionForDay(sessions, d.id);
          const status = i < nextIdx ? "done" : i === nextIdx ? "current" : "";
          return (
            <button key={d.id} className={`list-row ${status}`} onClick={() => ui.actions(d.name, [
              !active && { label: "Start this workout", icon: Play, onClick: () => startDay(d) },
              { label: "Make this the next day", icon: SkipForward, onClick: () => run(A.setProgress, { nextDayId: d.id }) },
            ])}>
              <span className="day-index">{status === "done" ? <Check size={14} strokeWidth={3} /> : i + 1}</span>
              <span className="grow">
                <span className="row-title">{d.name}</span>
                <span className="muted small block">{prev ? `Last: ${relativeDay(prev.finishedAt)}` : "Not done yet"}</span>
              </span>
              {status === "current" && <span className="badge accent">Next</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Stat({ icon, value, label }) {
  const Icon = icon;
  return (
    <div className="stat">
      <Icon size={16} className="stat-icon" />
      <span className="stat-value">{value}</span>
      <span className="stat-label">{label}</span>
    </div>
  );
}


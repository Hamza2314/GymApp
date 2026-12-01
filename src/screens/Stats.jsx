import { useMemo, useState } from "react";
import { ChevronRight, TrendingUp } from "lucide-react";
import { useStore, useNow } from "../hooks/useStore";
import { Segmented, Sheet, useUI } from "../components/ui";
import LineChart, { Sparkline } from "../components/LineChart";
import { exerciseStats, fmtNum, formatSets, startOfDay, startOfWeek, weekStats } from "../lib/logic";
import { shortDate } from "../lib/format";


export default function Stats() {
  const { state } = useStore();
  const ui = useUI();
  const { sessions, progress, settings } = state;
  const stats = useMemo(() => exerciseStats(sessions), [sessions]);
  const { thisWeek, streak } = weekStats(sessions);
  const unit = settings.unit;

  const openExercise = (ex) =>
    ui.openSheet((close) => <ExerciseDetail ex={ex} unit={unit} close={close} />);

  return (
    <div className="screen">
      <header className="screen-head">
        <div>
          <p className="eyebrow">Your progress</p>
          <h1>Stats</h1>
        </div>
      </header>

      <div className="stat-grid four">
        <div className="stat">
          <span className="stat-value">{sessions.length}</span>
          <span className="stat-label">Workouts</span>
        </div>
        <div className="stat">
          <span className="stat-value">{progress.round - 1}</span>
          <span className="stat-label">Rounds done</span>
        </div>
        <div className="stat">
          <span className="stat-value">{thisWeek}</span>
          <span className="stat-label">This week</span>
        </div>
        <div className="stat">
          <span className="stat-value">{streak}</span>
          <span className="stat-label">Week streak</span>
        </div>
      </div>

      <h4 className="section-title">Last 16 weeks</h4>
      <Heatmap sessions={sessions} />

      <h4 className="section-title">Exercises</h4>
      {!stats.length && (
        <div className="card empty-hero small">
          <div className="empty-icon">
            <TrendingUp size={24} />
          </div>
          <p className="muted">Finish a workout to see your lifts here.</p>
        </div>
      )}
      <div className="card list">
        {stats.map((ex) => (
          <button key={ex.name} className="list-row" onClick={() => openExercise(ex)}>
            <span className="grow">
              <span className="row-title">{ex.name}</span>
              <span className="muted small block">
                {ex.pr !== null ? `Best ${fmtNum(ex.pr)} ${unit}` : ex.bestReps !== null ? `Best ${ex.bestReps} reps` : "No numbers yet"}
                {" · "}
                {ex.entries.length}×
              </span>
            </span>
            <Sparkline values={ex.entries.map((e) => e.best ?? e.maxReps)} />
            <ChevronRight size={18} className="muted" />
          </button>
        ))}
      </div>
    </div>
  );
}

function Heatmap({ sessions }) {
  const now = useNow(60000);
  const weeks = 16;
  const startDate = new Date(startOfWeek(now));
  startDate.setDate(startDate.getDate() - (weeks - 1) * 7);
  const start = startDate.getTime();
  const days = new Map();
  for (const s of sessions) {
    const d = startOfDay(s.finishedAt);
    days.set(d, (days.get(d) || 0) + 1);
  }
  const today = startOfDay(now);
  const cols = [];
  for (let w = 0; w < weeks; w++) {
    const cells = [];
    for (let d = 0; d < 7; d++) {
      // Step by calendar day rather than fixed milliseconds so summer time changes never shift a cell.
      const date = new Date(start);
      date.setDate(date.getDate() + w * 7 + d);
      const ts = date.getTime();
      cells.push(
        <span
          key={d}
          className={`cell ${days.has(ts) ? "on" : ""} ${ts > today ? "future" : ""} ${ts === today ? "today" : ""}`}
          title={shortDate(ts)}
        />
      );
    }
    cols.push(
      <div key={w} className="heat-col">
        {cells}
      </div>
    );
  }
  return (
    <div className="card heatmap">
      <div className="heat-labels">
        {["M", "", "W", "", "F", "", "S"].map((l, i) => (
          <span key={i}>{l}</span>
        ))}
      </div>
      <div className="heat-grid">{cols}</div>
    </div>
  );
}

function ExerciseDetail({ ex, unit, close }) {
  const hasWeight = ex.pr !== null;
  const [metric, setMetric] = useState(hasWeight ? "best" : "maxReps");
  const points = ex.entries
    .map((e) => ({ x: e.date, y: e[metric] }))
    .filter((p) => p.y !== null && p.y !== undefined);

  return (
    <Sheet title={ex.name} subtitle={`${ex.entries.length} workouts`} onClose={close} tall>
      <div className="stat-grid">
        <div className="stat">
          <span className="stat-value">{ex.pr !== null ? fmtNum(ex.pr) : "–"}</span>
          <span className="stat-label">Heaviest ({unit})</span>
        </div>
        <div className="stat">
          <span className="stat-value">{ex.bestE1rm !== null ? fmtNum(Math.round(ex.bestE1rm * 10) / 10) : "–"}</span>
          <span className="stat-label">Est. 1 rep max</span>
        </div>
        <div className="stat">
          <span className="stat-value">{ex.bestReps ?? "–"}</span>
          <span className="stat-label">Most reps</span>
        </div>
      </div>

      {hasWeight && (
        <Segmented
          value={metric}
          onChange={setMetric}
          options={[
            { value: "best", label: "Top weight" },
            { value: "e1rm", label: "Est. 1RM" },
            { value: "maxReps", label: "Reps" },
          ]}
        />
      )}
      <div className="chart-box">
        {points.length >= 2 ? (
          <LineChart points={points} />
        ) : (
          <p className="muted small center">Log this exercise twice to see a chart.</p>
        )}
      </div>

      <h4 className="section-title">Every session</h4>
      <div className="list">
        {[...ex.entries].reverse().map((e, i) => (
          <div key={i} className="list-row static">
            <span className="grow">
              <span className="row-title">{shortDate(e.date)}</span>
              <span className="muted small block">
                {e.dayName} · lvl {e.level}
              </span>
            </span>
            <span className="small mono right">{formatSets(e.sets)}</span>
          </div>
        ))}
      </div>
    </Sheet>
  );
}

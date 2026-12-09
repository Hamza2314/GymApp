import { useState } from "react";
import { ChevronLeft, ChevronRight, Dumbbell, Moon } from "lucide-react";
import { useNow, useStore } from "../hooks/useStore";
import LineChart from "../components/LineChart";
import { A, bodyAverages, cleanDecimal, dateKey, fmtNum, keyToTs, parseNum, sessionsOn } from "../lib/logic";
import { relativeDay, shortDate } from "../lib/format";

const DAY = 86400000;

/** Daily body weight, calories and protein, each day tied to the workout done on it. */
export default function Body() {
  const { state, run } = useStore();
  const now = useNow(60000);
  const today = dateKey(now);
  const [date, setDate] = useState(today);
  const unit = state.settings.unit;
  const body = state.body || {};
  const entry = body[date] || {};
  const set = (patch) => run(A.setBody, date, patch);
  const shift = (days) => setDate(dateKey(keyToTs(date) + days * DAY));

  const trainedOn = (key) => {
    const names = sessionsOn(state.sessions, key).map((x) => x.dayName);
    if (key === today && state.active) {
      const d = state.days.find((x) => x.id === state.active.dayId);
      if (d) names.push(`${d.name} (now)`);
    }
    return names;
  };
  const workouts = trainedOn(date);

  const weights = Object.entries(body)
    .filter(([, e]) => parseNum(e.weight) !== null)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .slice(-60)
    .map(([k, e]) => ({ x: keyToTs(k), y: parseNum(e.weight) }));

  const avg = bodyAverages(state, 28, now);
  const hasAvg = [avg.train.kcal, avg.train.protein, avg.rest.kcal, avg.rest.protein].some((v) => v !== null);
  const recent = Object.keys(body).sort().reverse().slice(0, 30);

  return (
    <div className="screen">
      <header className="screen-head">
        <div>
          <p className="eyebrow">Weight & food</p>
          <h1>Body</h1>
        </div>
      </header>

      <div className="card body-card">
        <div className="date-nav">
          <button className="icon-btn" onClick={() => shift(-1)} aria-label="Previous day">
            <ChevronLeft size={20} />
          </button>
          <div className="grow center">
            <strong>{date === today ? "Today" : relativeDay(keyToTs(date)) === "yesterday" ? "Yesterday" : shortDate(keyToTs(date))}</strong>
            <span className={`day-tag ${workouts.length ? "train" : ""}`}>
              {workouts.length ? <Dumbbell size={13} /> : <Moon size={13} />}
              {workouts.length ? workouts.join(" + ") : "Rest day"}
            </span>
          </div>
          <button className="icon-btn" onClick={() => shift(1)} disabled={date >= today} aria-label="Next day">
            <ChevronRight size={20} />
          </button>
        </div>

        <div className="body-fields">
          <BodyField label="Weight" suffix={unit} value={entry.weight} decimal onChange={(weight) => set({ weight })} />
          <BodyField label="Calories" suffix="kcal" value={entry.kcal} onChange={(kcal) => set({ kcal })} />
          <BodyField label="Protein" suffix="g" value={entry.protein} onChange={(protein) => set({ protein })} />
        </div>
      </div>

      {hasAvg && (
        <>
          <h4 className="section-title">Last 4 weeks, on average</h4>
          <div className="stat-grid four">
            <div className="stat">
              <span className="stat-value">{avg.train.kcal ?? "–"}<small> kcal</small></span>
              <span className="stat-label">Training days · {avg.train.protein ?? "–"} g protein</span>
            </div>
            <div className="stat">
              <span className="stat-value">{avg.rest.kcal ?? "–"}<small> kcal</small></span>
              <span className="stat-label">Rest days · {avg.rest.protein ?? "–"} g protein</span>
            </div>
          </div>
        </>
      )}

      {weights.length >= 2 && (
        <>
          <h4 className="section-title">
            Body weight · {fmtNum(weights[weights.length - 1].y)} {unit}
          </h4>
          <div className="card">
            <LineChart points={weights} />
          </div>
        </>
      )}

      {recent.length > 0 && (
        <>
          <h4 className="section-title">Log</h4>
          <div className="card list">
            {recent.map((k) => {
              const e = body[k];
              const w = trainedOn(k);
              const parts = [
                e.weight && `${e.weight} ${unit}`,
                e.kcal && `${e.kcal} kcal`,
                e.protein && `${e.protein} g protein`,
              ].filter(Boolean);
              return (
                <button key={k} className={`list-row ${k === date ? "selected" : ""}`} onClick={() => {
                  setDate(k);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}>
                  <span className="grow">
                    <span className="row-title">{k === today ? "Today" : shortDate(keyToTs(k))}</span>
                    <span className="muted small block">{parts.join(" · ")}</span>
                  </span>
                  <span className={`day-tag ${w.length ? "train" : ""}`}>
                    {w.length ? <Dumbbell size={13} /> : <Moon size={13} />}
                    {w.length ? w.join(" + ") : "Rest"}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}

      {!recent.length && (
        <p className="muted small center">
          Log your weight, calories and protein each day. Days with a workout are marked, so you can compare training days with rest days.
        </p>
      )}
    </div>
  );
}

function BodyField({ label, suffix, value, decimal, onChange }) {
  return (
    <label className="body-field">
      <span className="label">{label}</span>
      <span className="body-input">
        <input
          className="field num"
          inputMode={decimal ? "decimal" : "numeric"}
          value={value || ""}
          placeholder="–"
          onChange={(e) => onChange(decimal ? cleanDecimal(e.target.value) : e.target.value.replace(/[^0-9]/g, "").slice(0, 5))}
        />
        <span className="muted small">{suffix}</span>
      </span>
    </label>
  );
}

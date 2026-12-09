import { useState } from "react";
import { Minus, Plus, Trash2 } from "lucide-react";
import { Sheet, Stepper } from "./ui";
import { cleanDecimal, cleanInt, fmtNum, parseNum } from "../lib/logic";

const pad = (n) => String(n).padStart(2, "0");
const toDate = (ts) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const toTime = (ts) => {
  const d = new Date(ts);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const str = (v) => (v === null || v === undefined ? "" : fmtNum(v));

/** Edit a logged workout: when it happened, which day it was, and the sets that were done. */
export default function SessionEditor({ session, days, unit, onSave, close }) {
  const [date, setDate] = useState(toDate(session.startedAt));
  const [time, setTime] = useState(toTime(session.startedAt));
  const [minutes, setMinutes] = useState(
    String(Math.max(1, Math.round((session.finishedAt - session.startedAt) / 60000)))
  );
  const [dayId, setDayId] = useState(session.dayId);
  const [dayName, setDayName] = useState(session.dayName);
  const [round, setRound] = useState(session.round || 1);
  const [exercises, setExercises] = useState(() =>
    session.exercises.map((e) => ({
      ...e,
      sets: e.sets.map((s) => ({ weight: str(s.weight), reps: str(s.reps) })),
    }))
  );

  const setEx = (i, fn) => setExercises((list) => list.map((e, j) => (j === i ? fn(e) : e)));
  const setRow = (i, k, patch) =>
    setEx(i, (e) => ({ ...e, sets: e.sets.map((s, j) => (j === k ? { ...s, ...patch } : s)) }));

  const startedAt = new Date(`${date}T${time || "00:00"}`).getTime();
  const valid = Number.isFinite(startedAt) && parseNum(minutes) > 0;

  const save = () => {
    if (!valid) return;
    close();
    onSave({
      startedAt,
      finishedAt: startedAt + parseNum(minutes) * 60000,
      dayId,
      dayName: dayName.trim() || "Workout",
      round,
      exercises: exercises
        .map((e) => ({
          ...e,
          sets: e.sets.map((s) => ({ weight: parseNum(s.weight), reps: parseNum(s.reps) })),
        }))
        .filter((e) => e.sets.length > 0),
    });
  };

  // The day may have been deleted from the plan since; keep it pickable.
  const options = days.some((d) => d.id === session.dayId)
    ? days
    : [{ id: session.dayId, name: session.dayName }, ...days];

  return (
    <Sheet
      title="Edit workout"
      subtitle={session.dayName}
      onClose={close}
      tall
      footer={
        <button className="btn primary block" onClick={save} disabled={!valid}>
          Save changes
        </button>
      }
    >
      <div className="editor-grid">
        <div>
          <label className="label">Date</label>
          <input className="field" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label className="label">Start time</label>
          <input className="field" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </div>
        <div>
          <label className="label">Length (min)</label>
          <input
            className="field num"
            inputMode="numeric"
            value={minutes}
            onChange={(e) => setMinutes(cleanInt(e.target.value))}
          />
        </div>
        <div>
          <label className="label">Round</label>
          <Stepper value={round} onChange={setRound} />
        </div>
      </div>

      <label className="label">Day</label>
      <select
        className="field"
        value={dayId}
        onChange={(e) => {
          const d = options.find((x) => x.id === e.target.value);
          setDayId(d.id);
          setDayName(d.name);
        }}
      >
        {options.map((d) => (
          <option key={d.id} value={d.id}>
            {d.name}
          </option>
        ))}
      </select>

      {exercises.map((ex, i) => (
        <div key={ex.id + i} className="session-edit-ex">
          <div className="row gap">
            <strong className="grow">{ex.name}</strong>
            <Stepper
              compact
              value={ex.level || 1}
              onChange={(level) => setEx(i, (e) => ({ ...e, level }))}
              label="Lvl "
            />
            <button
              className="icon-btn sm danger-text"
              aria-label={`Remove ${ex.name}`}
              onClick={() => setExercises((list) => list.filter((_, j) => j !== i))}
            >
              <Trash2 size={16} />
            </button>
          </div>
          <div className="set-table">
            <div className="set-row head per">
              <span>Set</span>
              <span>{unit}</span>
              <span>Reps</span>
            </div>
            {ex.sets.map((s, k) => (
              <div key={k} className="set-row per">
                <span className="set-num">{k + 1}</span>
                <input
                  className="field num small"
                  inputMode="decimal"
                  value={s.weight}
                  placeholder="–"
                  onChange={(e) => setRow(i, k, { weight: cleanDecimal(e.target.value) })}
                />
                <input
                  className="field num small"
                  inputMode="numeric"
                  value={s.reps}
                  placeholder="0"
                  onChange={(e) => setRow(i, k, { reps: cleanInt(e.target.value) })}
                />
              </div>
            ))}
          </div>
          <div className="row gap">
            <button
              className="btn ghost sm grow"
              disabled={ex.sets.length <= 1}
              onClick={() => setEx(i, (e) => ({ ...e, sets: e.sets.slice(0, -1) }))}
            >
              <Minus size={14} /> Set
            </button>
            <button
              className="btn ghost sm grow"
              onClick={() =>
                setEx(i, (e) => ({
                  ...e,
                  sets: [...e.sets, { ...(e.sets[e.sets.length - 1] || { weight: "", reps: "" }) }],
                }))
              }
            >
              <Plus size={14} /> Set
            </button>
          </div>
        </div>
      ))}
      {!exercises.length && <p className="muted small">No exercises in this workout.</p>}
    </Sheet>
  );
}

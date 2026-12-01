import { useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Ellipsis, History as HistoryIcon, Minus, Plus, StickyNote, Timer, X } from "lucide-react";
import { v4 as uuid } from "uuid";
import { useStore, useNow } from "../hooks/useStore";
import { useEditors } from "../hooks/useEditors";
import { CheckButton, Sheet, Toggle, useUI } from "../components/ui";
import RestTimer from "../components/RestTimer";
import {
  A,
  cleanDecimal,
  cleanInt,
  fmtNum,
  formatSets,
  getNextDay,
  isLastDay,
  lastPerformance,
  parseNum,
} from "../lib/logic";
import { duration, durationWords, relativeDay } from "../lib/format";

export default function Workout({ onMinimize }) {
  const { state, run } = useStore();
  const ui = useUI();
  const editors = useEditors();
  const now = useNow(1000);
  const { active, settings } = state;
  const day = state.days.find((d) => d.id === active?.dayId);
  if (!active || !day) return null;

  const total = day.exercises.reduce((n, e) => n + e.sets.length, 0);
  const doneCount = day.exercises.reduce(
    (n, e) => n + e.sets.filter((_, i) => active.done[e.id]?.[i]).length,
    0
  );

  const finish = () =>
    ui.openSheet((close) => (
      <FinishSheet
        close={close}
        day={day}
        doneCount={doneCount}
        total={total}
        elapsed={Date.now() - active.startedAt}
        onFinish={(markAll) => {
          const roundDone = isLastDay(state, day.id);
          const round = state.progress.round;
          run(A.finishWorkout, uuid(), Date.now(), markAll);
          ui.stopRest();
          onMinimize();
          const idx = state.days.findIndex((d) => d.id === day.id);
          const nextDay = state.days[(idx + 1) % state.days.length];
          ui.toast(
            roundDone
              ? `Round ${round} complete. Round ${round + 1} starts with ${nextDay.name}.`
              : `Workout saved. Next up: ${nextDay.name}.`
          );
        }}
        onDiscard={() => {
          close();
          ui.confirm({
            title: "Discard this workout?",
            message: "Nothing from this session will be saved, and your day and round stay where they are. Weights you changed stay in the plan.",
            confirmLabel: "Discard",
            danger: true,
            onConfirm: () => {
              run(A.discardWorkout);
              ui.stopRest();
              onMinimize();
              ui.toast("Workout discarded");
            },
          });
        }}
      />
    ));

  return createPortal(
    <div className="workout">
      <header className="workout-head">
        <button className="icon-btn" onClick={onMinimize} aria-label="Minimize">
          <ChevronDown size={24} />
        </button>
        <div className="workout-title">
          <span className="eyebrow">Round {active.round}</span>
          <strong>{day.name}</strong>
        </div>
        <span className="mono workout-clock">{duration(now - active.startedAt)}</span>
        <button className="btn primary sm" onClick={finish}>
          Finish
        </button>
      </header>
      <div className="progress">
        <span style={{ width: `${total ? (doneCount / total) * 100 : 0}%` }} />
      </div>

      <div className="workout-body">
        {day.exercises.length === 0 && (
          <p className="muted center">This day has no exercises yet. Add one below.</p>
        )}
        {day.exercises.map((ex, i) => (
          <WorkoutExercise
            key={ex.id}
            day={day}
            ex={ex}
            index={i}
            done={active.done[ex.id] || []}
            unit={settings.unit}
            onMenu={() => editors.exerciseMenu(day, ex)}
            onEdit={() => editors.editExercise(day, ex)}
            onTick={(setIndex, nowDone) => {
              run(A.toggleSet, ex.id, setIndex);
              if (nowDone && settings.autoRest) ui.startRest(settings.restSec);
              if (nowDone && navigator.vibrate) navigator.vibrate(15);
            }}
          />
        ))}
        <button className="btn dashed block" onClick={() => editors.editExercise(day, null)}>
          <Plus size={16} /> Add exercise
        </button>
        <button className="btn ghost block" onClick={() => ui.startRest(settings.restSec)}>
          <Timer size={16} /> Start rest timer
        </button>
        <div className="workout-spacer" />
      </div>

      <RestTimer />
    </div>,
    document.body
  );
}

function WorkoutExercise({ day, ex, index, done, unit, onMenu, onEdit, onTick }) {
  const { state, run } = useStore();
  const last = lastPerformance(state.sessions, ex);
  const allDone = ex.sets.length > 0 && ex.sets.every((_, i) => done[i]);
  const [showNotes, setShowNotes] = useState(false);

  const stepWeight = (delta) => {
    const cur = parseNum(ex.weight) || 0;
    run(A.updateExercise, day.id, ex.id, { weight: fmtNum(Math.max(0, cur + delta)) });
  };
  const step = unit === "lb" ? 5 : 2.5;

  return (
    <section className={`card wx ${allDone ? "complete" : ""}`}>
      <div className="wx-head">
        <span className="wx-index">{index + 1}</span>
        <button className="wx-name" onClick={onEdit}>
          {ex.name || "Unnamed exercise"}
        </button>
        <div className="lvl-stepper">
          <button onClick={() => run(A.updateExercise, day.id, ex.id, { level: Math.max(1, ex.level - 1) })} aria-label="Level down">
            <Minus size={14} />
          </button>
          <span>Lvl {ex.level}</span>
          <button onClick={() => run(A.updateExercise, day.id, ex.id, { level: ex.level + 1 })} aria-label="Level up">
            <Plus size={14} />
          </button>
        </div>
        <button className="icon-btn sm" onClick={onMenu} aria-label="Exercise options">
          <Ellipsis size={18} />
        </button>
      </div>

      {last && (
        <p className="wx-last">
          <HistoryIcon size={13} /> {relativeDay(last.session.finishedAt)}: {formatSets(last.exercise.sets)}
          {last.exercise.level !== ex.level && <span className="muted"> · lvl {last.exercise.level}</span>}
        </p>
      )}

      {!ex.perSet && (
        <div className="weight-row">
          <button className="round-btn" onClick={() => stepWeight(-step)} aria-label={`Minus ${step}`}>
            <Minus size={18} />
          </button>
          <div className="weight-display">
            <input
              className="weight-big"
              inputMode="decimal"
              value={ex.weight}
              placeholder="0"
              onChange={(e) => run(A.updateExercise, day.id, ex.id, { weight: cleanDecimal(e.target.value) })}
            />
            <span className="muted">{unit}</span>
          </div>
          <button className="round-btn" onClick={() => stepWeight(step)} aria-label={`Plus ${step}`}>
            <Plus size={18} />
          </button>
        </div>
      )}

      <div className="wx-sets">
        <div className={`wx-set head ${ex.perSet ? "per" : ""}`}>
          <span>Set</span>
          {ex.perSet && <span>{unit}</span>}
          <span>Reps</span>
          <span />
        </div>
        {ex.sets.map((s, i) => {
          const prev = last?.exercise.sets[i];
          return (
            <div key={i} className={`wx-set ${ex.perSet ? "per" : ""} ${done[i] ? "done" : ""}`}>
              <span className="set-num">{i + 1}</span>
              {ex.perSet && (
                <input
                  className="field num small"
                  inputMode="decimal"
                  value={s.weight}
                  placeholder={prev?.weight != null ? fmtNum(prev.weight) : "0"}
                  onChange={(e) => run(A.updateSet, day.id, ex.id, i, { weight: cleanDecimal(e.target.value) })}
                />
              )}
              <input
                className="field num small"
                inputMode="numeric"
                value={s.reps}
                placeholder={prev?.reps != null ? fmtNum(prev.reps) : "0"}
                onChange={(e) => run(A.updateSet, day.id, ex.id, i, { reps: cleanInt(e.target.value) })}
              />
              <CheckButton checked={!!done[i]} onClick={() => onTick(i, !done[i])} label={`Set ${i + 1} done`} />
            </div>
          );
        })}
      </div>

      <div className="wx-foot">
        <button className="link-btn" onClick={() => run(A.removeSet, day.id, ex.id)} disabled={ex.sets.length <= 1}>
          <Minus size={14} /> Set
        </button>
        <button className="link-btn" onClick={() => run(A.addSet, day.id, ex.id)}>
          <Plus size={14} /> Set
        </button>
        <button className={`link-btn ${ex.notes ? "has" : ""}`} onClick={() => setShowNotes((v) => !v)}>
          <StickyNote size={14} /> Notes
        </button>
        <button
          className="link-btn push"
          onClick={() => run(A.setExerciseDone, ex.id, ex.sets.length, !allDone)}
        >
          {allDone ? <X size={14} /> : null}
          {allDone ? "Untick all" : "Tick all"}
        </button>
      </div>
      {(showNotes || ex.notes) && (
        <textarea
          className="field notes"
          rows={showNotes ? 2 : 1}
          value={ex.notes}
          placeholder="Notes for this exercise"
          onChange={(e) => run(A.updateExercise, day.id, ex.id, { notes: e.target.value })}
        />
      )}
    </section>
  );
}

function FinishSheet({ close, day, doneCount, total, elapsed, onFinish, onDiscard }) {
  const [markAll, setMarkAll] = useState(doneCount === 0);
  const { state } = useStore();
  const lastDay = isLastDay(state, day.id);
  const after = (() => {
    const idx = state.days.findIndex((d) => d.id === day.id);
    return state.days[(idx + 1) % state.days.length];
  })();
  const next = getNextDay(state);

  return (
    <Sheet
      title="Finish workout"
      subtitle={day.name}
      onClose={close}
      footer={
        <div className="stack">
          <button
            className="btn primary block lg"
            onClick={() => {
              close();
              onFinish(markAll);
            }}
          >
            Save workout
          </button>
          <button className="btn ghost danger-text block" onClick={onDiscard}>
            Discard workout
          </button>
        </div>
      }
    >
      <div className="stat-grid">
        <div className="stat">
          <span className="stat-value">{durationWords(elapsed)}</span>
          <span className="stat-label">Time</span>
        </div>
        <div className="stat">
          <span className="stat-value">
            {doneCount}/{total}
          </span>
          <span className="stat-label">Sets ticked</span>
        </div>
      </div>
      {doneCount < total && (
        <Toggle
          label="Count every set as done"
          hint={doneCount === 0 ? "You didn't tick any sets" : "Use this if you forgot to tick some"}
          checked={markAll}
          onChange={setMarkAll}
        />
      )}
      <p className="muted small finish-note">
        {lastDay
          ? `This is the last day of round ${state.progress.round}. Saving starts round ${state.progress.round + 1} with ${after.name}.`
          : `Next up after this: ${after.name}.`}
        {next && next.id !== day.id && ` (You were due for ${next.name}; the plan continues from ${day.name}.)`}
      </p>
    </Sheet>
  );
}

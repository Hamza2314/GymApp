import { useState } from "react";
import { Minus, Plus, Trash2 } from "lucide-react";
import { Segmented, Sheet, Stepper } from "./ui";
import Autocomplete from "./Autocomplete";
import { cleanDecimal, cleanInt, newExercise } from "../lib/logic";

/** Edit (or create) one exercise. Changes stay local until Save. */
export default function ExerciseEditor({ initial, dayName, unit, knownNames, onSave, onDelete, close }) {
  const isNew = !initial;
  const [ex, setEx] = useState(() => initial || newExercise(""));
  const set = (patch) => setEx((e) => ({ ...e, ...patch }));
  const setRow = (i, patch) =>
    setEx((e) => ({ ...e, sets: e.sets.map((s, j) => (j === i ? { ...s, ...patch } : s)) }));

  const save = () => {
    close();
    onSave({ ...ex, name: ex.name.trim() || "Exercise" });
  };

  return (
    <Sheet
      title={isNew ? "New exercise" : "Edit exercise"}
      subtitle={dayName}
      onClose={close}
      tall
      footer={
        <div className="row gap">
          {!isNew && onDelete && (
            <button
              className="btn ghost danger-text"
              onClick={() => {
                close();
                onDelete();
              }}
              aria-label="Delete exercise"
            >
              <Trash2 size={18} />
            </button>
          )}
          <button className="btn primary grow" onClick={save}>
            {isNew ? "Add exercise" : "Save"}
          </button>
        </div>
      }
    >
      <label className="label">Name</label>
      <Autocomplete
        value={ex.name}
        onChange={(name) => set({ name })}
        dayName={dayName}
        extraNames={knownNames}
        autoFocus={isNew}
      />

      <div className="editor-grid">
        <div>
          <label className="label">Level</label>
          <Stepper value={ex.level} onChange={(level) => set({ level })} label="Lvl " />
        </div>
        <div>
          <label className="label">Weight</label>
          <Segmented
            value={ex.perSet ? "per" : "same"}
            onChange={(v) => {
              if (v === "per" && !ex.perSet) {
                // Seed each set with the shared weight so nothing is lost.
                set({ perSet: true, sets: ex.sets.map((s) => ({ ...s, weight: s.weight || ex.weight })) });
              } else if (v === "same" && ex.perSet) {
                set({ perSet: false, weight: ex.weight || ex.sets[0]?.weight || "" });
              }
            }}
            options={[
              { value: "same", label: "Same for all" },
              { value: "per", label: "Per set" },
            ]}
          />
        </div>
      </div>

      {!ex.perSet && (
        <>
          <label className="label">Weight ({unit})</label>
          <input
            className="field num"
            inputMode="decimal"
            value={ex.weight}
            placeholder="0"
            onChange={(e) => set({ weight: cleanDecimal(e.target.value) })}
          />
        </>
      )}

      <label className="label">Sets</label>
      <div className="set-table">
        <div className={`set-row head ${ex.perSet ? "per" : ""}`}>
          <span>Set</span>
          {ex.perSet && <span>{unit}</span>}
          <span>Reps</span>
        </div>
        {ex.sets.map((s, i) => (
          <div key={i} className={`set-row ${ex.perSet ? "per" : ""}`}>
            <span className="set-num">{i + 1}</span>
            {ex.perSet && (
              <input
                className="field num small"
                inputMode="decimal"
                value={s.weight}
                placeholder="0"
                onChange={(e) => setRow(i, { weight: cleanDecimal(e.target.value) })}
              />
            )}
            <input
              className="field num small"
              inputMode="numeric"
              value={s.reps}
              placeholder="0"
              onChange={(e) => setRow(i, { reps: cleanInt(e.target.value) })}
            />
          </div>
        ))}
      </div>
      <div className="row gap">
        <button
          className="btn ghost grow"
          disabled={ex.sets.length <= 1}
          onClick={() => set({ sets: ex.sets.slice(0, -1) })}
        >
          <Minus size={16} /> Remove set
        </button>
        <button
          className="btn ghost grow"
          onClick={() => set({ sets: [...ex.sets, { ...(ex.sets[ex.sets.length - 1] || { weight: "", reps: "" }) }] })}
        >
          <Plus size={16} /> Add set
        </button>
      </div>

      <label className="label">Notes</label>
      <textarea
        className="field"
        rows={2}
        value={ex.notes}
        placeholder="Seat height, grip, cues..."
        onChange={(e) => set({ notes: e.target.value })}
      />
    </Sheet>
  );
}

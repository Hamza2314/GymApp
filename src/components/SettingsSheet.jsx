import { useRef, useState } from "react";
import { Download, RotateCcw, Upload } from "lucide-react";
import { Segmented, Sheet, Stepper, Toggle, useUI } from "./ui";
import { useStore } from "../hooks/useStore";
import { A } from "../lib/logic";
import { emptyState, exportBackup, readBackup } from "../lib/storage";
import { ACCENTS } from "../lib/themes";
import { isNative } from "../lib/native";

export function SettingsSheet({ close }) {
  const { state, run } = useStore();
  const ui = useUI();
  const fileRef = useRef(null);
  const { settings } = state;
  const set = (patch) => run(A.updateSettings, patch);

  const onImport = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const next = await readBackup(file);
      close();
      ui.confirm({
        title: "Replace all data?",
        message: `The backup has ${next.days.length} days and ${next.sessions.length} workouts. Everything currently in the app will be replaced.`,
        confirmLabel: "Replace",
        danger: true,
        onConfirm: () => ui.undoable("Backup restored", () => run(A.replaceAll, next)),
      });
    } catch (err) {
      ui.toast(err.message || "Could not read that file");
    }
  };

  return (
    <Sheet title="Settings" onClose={close} tall>
      <h4 className="section-title">Colour</h4>
      <div className="swatches">
        {ACCENTS.map((a) => (
          <button
            key={a.id}
            className={`swatch ${settings.accent === a.id ? "on" : ""}`}
            onClick={() => set({ accent: a.id })}
            aria-pressed={settings.accent === a.id}
          >
            <span className="swatch-dot" style={{ background: a.accent }} />
            <span className="swatch-name">{a.name}</span>
          </button>
        ))}
      </div>

      <h4 className="section-title">Workout</h4>
      <div className="settings-group">
        <div className="settings-row">
          <span>Weight unit</span>
          <Segmented
            value={settings.unit}
            onChange={(unit) => set({ unit })}
            options={[
              { value: "kg", label: "kg" },
              { value: "lb", label: "lb" },
            ]}
          />
        </div>
        <div className="settings-row">
          <span>
            Rest time
            <span className="muted small block">Seconds between sets</span>
          </span>
          <RestStepper value={settings.restSec} onChange={(restSec) => set({ restSec })} />
        </div>
        <Toggle
          label="Start rest timer automatically"
          hint="When you tick a set"
          checked={settings.autoRest}
          onChange={(autoRest) => set({ autoRest })}
        />
        <Toggle
          label="End forgotten workouts"
          hint={`Saves and ends a workout after ${settings.autoFinishMin} min without ticking a set`}
          checked={settings.autoFinish}
          onChange={(autoFinish) => set({ autoFinish })}
        />
        {settings.autoFinish && (
          <div className="settings-row">
            <span>
              End after
              <span className="muted small block">Minutes without activity</span>
            </span>
            <MinuteStepper value={settings.autoFinishMin} onChange={(autoFinishMin) => set({ autoFinishMin })} />
          </div>
        )}
        <Toggle
          label="Lock screen notification"
          hint={isNative() ? "Shows the running workout and its timer" : "Works in the Android app"}
          checked={settings.workoutNotification}
          onChange={(workoutNotification) => set({ workoutNotification })}
        />
        <Toggle
          label="Sync exercises with the same name"
          hint="Changing level, weight, sets or notes updates that exercise on every day"
          checked={settings.syncSameName}
          onChange={(syncSameName) => set({ syncSameName })}
        />
      </div>

      <h4 className="section-title">Backup</h4>
      <p className="muted small">
        Your data lives only on this phone. Save a backup now and then, so a cleared browser never costs you your history.
      </p>
      <div className="row gap">
        <button
          className="btn ghost grow"
          onClick={() =>
            exportBackup(state).catch((err) => {
              // Closing the share sheet without picking anything is not an error.
              if (!/cancel/i.test(err?.message || "")) ui.toast("Could not export the backup");
            })
          }
        >
          <Download size={18} /> Export
        </button>
        <button className="btn ghost grow" onClick={() => fileRef.current?.click()}>
          <Upload size={18} /> Import
        </button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onImport} />
      </div>

      <h4 className="section-title">Danger zone</h4>
      <button
        className="btn ghost danger-text block"
        onClick={() => {
          close();
          ui.confirm({
            title: "Erase everything?",
            message: "All days, exercises and workout history will be deleted.",
            confirmLabel: "Erase",
            danger: true,
            onConfirm: () =>
              ui.undoable("All data erased", () =>
                run(A.replaceAll, { ...emptyState(), settings: state.settings })
              ),
          });
        }}
      >
        <RotateCcw size={18} /> Erase all data
      </button>
    </Sheet>
  );
}

function RestStepper({ value, onChange }) {
  return (
    <div className="stepper">
      <button className="stepper-btn" onClick={() => onChange(Math.max(15, value - 15))}>
        −
      </button>
      <span className="stepper-value">{value}s</span>
      <button className="stepper-btn" onClick={() => onChange(Math.min(600, value + 15))}>
        +
      </button>
    </div>
  );
}

function MinuteStepper({ value, onChange }) {
  return (
    <div className="stepper">
      <button className="stepper-btn" onClick={() => onChange(Math.max(10, value - 5))}>
        −
      </button>
      <span className="stepper-value">{value} min</span>
      <button className="stepper-btn" onClick={() => onChange(Math.min(240, value + 5))}>
        +
      </button>
    </div>
  );
}

export function ProgressSheet({ close }) {
  const { state, run } = useStore();
  const [round, setRound] = useState(state.progress.round);
  const [nextDayId, setNext] = useState(state.progress.nextDayId);

  return (
    <Sheet
      title="Where are you?"
      subtitle="Set your round and the day you do next"
      onClose={close}
      footer={
        <button
          className="btn primary block"
          onClick={() => {
            run(A.setProgress, { round, nextDayId });
            close();
          }}
        >
          Save
        </button>
      }
    >
      <div className="settings-row">
        <span>Round</span>
        <Stepper value={round} onChange={setRound} />
      </div>
      <label className="label">Next day</label>
      <div className="action-list">
        {state.days.map((d, i) => (
          <button
            key={d.id}
            className={`action-item selectable ${d.id === nextDayId ? "selected" : ""}`}
            onClick={() => setNext(d.id)}
          >
            <span className="day-index">{i + 1}</span>
            <span className="grow">{d.name}</span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}

import { useState } from "react";
import { CalendarDays, ChevronDown, Ellipsis, Pencil, Trash2 } from "lucide-react";
import { useStore } from "../hooks/useStore";
import { useUI } from "../components/ui";
import SessionEditor from "../components/SessionEditor";
import { A, formatSets, sessionTotals } from "../lib/logic";
import { durationWords, monthLabel, shortDate, timeOfDay } from "../lib/format";

export default function History() {
  const { state, run } = useStore();
  const ui = useUI();
  const [open, setOpen] = useState(null);
  const sessions = [...state.sessions].reverse();

  const groups = [];
  for (const s of sessions) {
    const label = monthLabel(s.finishedAt);
    if (!groups.length || groups[groups.length - 1].label !== label) groups.push({ label, items: [] });
    groups[groups.length - 1].items.push(s);
  }

  return (
    <div className="screen">
      <header className="screen-head">
        <div>
          <p className="eyebrow">{state.sessions.length} workouts logged</p>
          <h1>History</h1>
        </div>
      </header>

      {!sessions.length && (
        <div className="card empty-hero">
          <div className="empty-icon">
            <CalendarDays size={28} />
          </div>
          <h2>No workouts yet</h2>
          <p className="muted">Finished workouts show up here with every set you did.</p>
        </div>
      )}

      {groups.map((g) => (
        <div key={g.label}>
          <h4 className="section-title">{g.label}</h4>
          <div className="stack">
            {g.items.map((s) => {
              const t = sessionTotals(s);
              const isOpen = open === s.id;
              return (
                <div key={s.id} className="card session">
                  <div className="session-head">
                    <button className="session-main" onClick={() => setOpen(isOpen ? null : s.id)}>
                      <div className="date-tile">
                        <span>{new Date(s.finishedAt).getDate()}</span>
                        <small>{new Date(s.finishedAt).toLocaleDateString("en-GB", { weekday: "short" })}</small>
                      </div>
                      <span className="grow">
                        <span className="row-title">{s.dayName}</span>
                        <span className="muted small block">
                          Round {s.round} · {durationWords(s.finishedAt - s.startedAt)} · {t.sets} sets
                        </span>
                      </span>
                      <ChevronDown size={18} className={`chev ${isOpen ? "open" : ""}`} />
                    </button>
                    <button
                      className="icon-btn sm"
                      aria-label="Workout options"
                      onClick={() =>
                        ui.actions(`${s.dayName}, ${shortDate(s.finishedAt)}`, [
                          {
                            label: "Edit workout",
                            icon: Pencil,
                            onClick: () =>
                              ui.openSheet((close) => (
                                <SessionEditor
                                  session={s}
                                  days={state.days}
                                  unit={state.settings.unit}
                                  close={close}
                                  onSave={(patch) =>
                                    ui.undoable("Workout updated", () => run(A.updateSession, s.id, patch))
                                  }
                                />
                              )),
                          },
                          {
                            label: "Delete workout",
                            icon: Trash2,
                            danger: true,
                            onClick: () => ui.undoable("Workout deleted", () => run(A.deleteSession, s.id)),
                          },
                        ], "Editing or deleting it does not change your current day or round.")
                      }
                    >
                      <Ellipsis size={18} />
                    </button>
                  </div>
                  {isOpen && (
                    <div className="session-body">
                      <p className="muted small">
                        {shortDate(s.startedAt)}, {timeOfDay(s.startedAt)} to {timeOfDay(s.finishedAt)}
                        {t.volume > 0 && ` · ${Math.round(t.volume).toLocaleString()} ${state.settings.unit} lifted`}
                      </p>
                      {s.exercises.map((e) => (
                        <div key={e.id + e.name} className="session-ex">
                          <span className="row-title">{e.name}</span>
                          <span className="lvl-chip">Lvl {e.level}</span>
                          <span className="muted small block full">{formatSets(e.sets)}</span>
                          {e.notes && <span className="muted small block full note">{e.notes}</span>}
                        </div>
                      ))}
                      {!s.exercises.length && <p className="muted small">No sets were recorded.</p>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

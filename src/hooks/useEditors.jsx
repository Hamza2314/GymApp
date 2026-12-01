import { useMemo } from "react";
import { ArrowDown, ArrowRightLeft, ArrowUp, Copy, CopyPlus, Pencil, Play, Trash2 } from "lucide-react";
import { v4 as uuid } from "uuid";
import { useStore } from "./useStore";
import { useUI } from "../components/ui";
import ExerciseEditor from "../components/ExerciseEditor";
import { A } from "../lib/logic";

/** Every edit menu for days and exercises, shared by the Plan and Workout screens. */
export function useEditors({ onStartDay } = {}) {
  const { state, run } = useStore();
  const ui = useUI();

  const knownNames = useMemo(() => {
    const names = new Set();
    state.days.forEach((d) => d.exercises.forEach((e) => e.name && names.add(e.name)));
    state.sessions.forEach((s) => s.exercises.forEach((e) => e.name && names.add(e.name)));
    return [...names];
  }, [state.days, state.sessions]);

  const editExercise = (day, ex) =>
    ui.openSheet((close) => (
      <ExerciseEditor
        initial={ex}
        dayName={day.name}
        unit={state.settings.unit}
        knownNames={knownNames}
        close={close}
        onSave={(next) => (ex ? run(A.replaceExercise, day.id, next) : run(A.addExercise, day.id, next))}
        onDelete={() => deleteExercise(day, ex)}
      />
    ));

  const deleteExercise = (day, ex) =>
    ui.undoable(`Deleted ${ex.name || "exercise"}`, () => run(A.deleteExercise, day.id, ex.id));

  const exerciseMenu = (day, ex) => {
    const idx = day.exercises.findIndex((e) => e.id === ex.id);
    const others = state.days.filter((d) => d.id !== day.id);
    ui.actions(ex.name || "Exercise", [
      { label: "Edit", icon: Pencil, onClick: () => editExercise(day, ex) },
      idx > 0 && { label: "Move up", icon: ArrowUp, onClick: () => run(A.reorderExercise, day.id, idx, idx - 1) },
      idx < day.exercises.length - 1 && {
        label: "Move down",
        icon: ArrowDown,
        onClick: () => run(A.reorderExercise, day.id, idx, idx + 1),
      },
      others.length > 0 && {
        label: "Move to another day",
        icon: ArrowRightLeft,
        onClick: () =>
          ui.pickDay({
            title: `Move ${ex.name || "exercise"} to`,
            days: state.days,
            excludeId: day.id,
            onPick: (to) =>
              ui.undoable(`Moved to ${to.name}`, () => run(A.moveExercise, day.id, ex.id, to.id, false)),
          }),
      },
      others.length > 0 && {
        label: "Copy to another day",
        icon: CopyPlus,
        onClick: () =>
          ui.pickDay({
            title: `Copy ${ex.name || "exercise"} to`,
            days: state.days,
            excludeId: day.id,
            onPick: (to) => {
              run(A.moveExercise, day.id, ex.id, to.id, true);
              ui.toast(`Copied to ${to.name}`);
            },
          }),
      },
      { label: "Duplicate", icon: Copy, onClick: () => run(A.duplicateExercise, day.id, ex.id) },
      { label: "Delete", icon: Trash2, danger: true, onClick: () => deleteExercise(day, ex) },
    ], day.name);
  };

  const renameDay = (day) =>
    ui.prompt({
      title: "Rename day",
      initial: day.name,
      placeholder: "Day name",
      onSubmit: (name) => run(A.renameDay, day.id, name),
    });

  const addDay = () =>
    ui.prompt({
      title: "New day",
      placeholder: "e.g. Push, Legs, Upper",
      confirmLabel: "Add day",
      onSubmit: (name) => run(A.addDay, { id: uuid(), name, exercises: [] }),
    });

  const dayMenu = (day) => {
    const idx = state.days.findIndex((d) => d.id === day.id);
    ui.actions(day.name, [
      onStartDay && !state.active && { label: "Start this workout", icon: Play, onClick: () => onStartDay(day) },
      { label: "Rename", icon: Pencil, onClick: () => renameDay(day) },
      idx > 0 && { label: "Move up", icon: ArrowUp, onClick: () => run(A.moveDay, idx, idx - 1) },
      idx < state.days.length - 1 && {
        label: "Move down",
        icon: ArrowDown,
        onClick: () => run(A.moveDay, idx, idx + 1),
      },
      { label: "Duplicate", icon: Copy, onClick: () => run(A.duplicateDay, day.id, `${day.name} (copy)`) },
      {
        label: "Delete day",
        icon: Trash2,
        danger: true,
        onClick: () => ui.undoable(`Deleted ${day.name}`, () => run(A.deleteDay, day.id)),
      },
    ], `${day.exercises.length} exercise${day.exercises.length === 1 ? "" : "s"}`);
  };

  return { editExercise, exerciseMenu, dayMenu, renameDay, addDay, deleteExercise, knownNames };
}

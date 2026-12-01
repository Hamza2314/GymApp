import { useState } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { restrictToVerticalAxis } from "../lib/dnd";
import { CSS } from "@dnd-kit/utilities";
import { ChevronDown, ClipboardList, Ellipsis, GripVertical, Plus } from "lucide-react";
import { useStore } from "../hooks/useStore";
import { useEditors } from "../hooks/useEditors";
import { A, exerciseSummary, getNextDay } from "../lib/logic";

function useDndSensors() {
  return useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
}

export default function Plan({ startDay }) {
  const { state, run } = useStore();
  const editors = useEditors({ onStartDay: startDay });
  const [open, setOpen] = useState(() => new Set());
  const sensors = useDndSensors();
  const next = getNextDay(state);

  const toggle = (id) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const onDragEnd = ({ active, over }) => {
    if (!over || active.id === over.id) return;
    const from = state.days.findIndex((d) => d.id === active.id);
    const to = state.days.findIndex((d) => d.id === over.id);
    run(A.moveDay, from, to);
  };

  return (
    <div className="screen">
      <header className="screen-head">
        <div>
          <p className="eyebrow">
            {state.days.length} day{state.days.length === 1 ? "" : "s"} · done in this order
          </p>
          <h1>Plan</h1>
        </div>
        <button className="btn primary sm" onClick={editors.addDay}>
          <Plus size={16} /> Day
        </button>
      </header>

      {state.days.length === 0 && (
        <div className="card empty-hero">
          <div className="empty-icon">
            <ClipboardList size={28} />
          </div>
          <h2>No days yet</h2>
          <p className="muted">Add your first training day, then add its exercises.</p>
          <button className="btn primary" onClick={editors.addDay}>
            <Plus size={16} /> Add a day
          </button>
        </div>
      )}

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd} modifiers={[restrictToVerticalAxis]}>
        <SortableContext items={state.days.map((d) => d.id)} strategy={verticalListSortingStrategy}>
          <div className="stack">
            {state.days.map((day, i) => (
              <DayCard
                key={day.id}
                day={day}
                index={i}
                isNext={next?.id === day.id}
                isOpen={open.has(day.id)}
                onToggle={() => toggle(day.id)}
                editors={editors}
                unit={state.settings.unit}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      {state.days.length > 0 && (
        <p className="muted small center hint">
          Drag <GripVertical size={12} /> to reorder. Tap ⋯ to rename, move or delete.
        </p>
      )}
    </div>
  );
}

function DayCard({ day, index, isNext, isOpen, onToggle, editors, unit }) {
  const { run } = useStore();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: day.id,
  });
  const sensors = useDndSensors();

  const onDragEnd = ({ active, over }) => {
    if (!over || active.id === over.id) return;
    const from = day.exercises.findIndex((e) => e.id === active.id);
    const to = day.exercises.findIndex((e) => e.id === over.id);
    run(A.reorderExercise, day.id, from, to);
  };

  return (
    <div
      ref={setNodeRef}
      className={`card day-card ${isDragging ? "dragging" : ""}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <div className="day-head">
        <button className="drag-handle" ref={setActivatorNodeRef} {...attributes} {...listeners} aria-label="Reorder day">
          <GripVertical size={18} />
        </button>
        <button className="day-title" onClick={onToggle}>
          <span className="day-index">{index + 1}</span>
          <span className="grow">
            <span className="row-title">{day.name}</span>
            <span className="muted small block">
              {day.exercises.length} exercise{day.exercises.length === 1 ? "" : "s"}
            </span>
          </span>
          {isNext && <span className="badge accent">Next</span>}
          <ChevronDown size={18} className={`chev ${isOpen ? "open" : ""}`} />
        </button>
        <button className="icon-btn" onClick={() => editors.dayMenu(day)} aria-label="Day options">
          <Ellipsis size={20} />
        </button>
      </div>

      {isOpen && (
        <div className="day-body">
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd} modifiers={[restrictToVerticalAxis]}>
            <SortableContext items={day.exercises.map((e) => e.id)} strategy={verticalListSortingStrategy}>
              {day.exercises.map((ex) => (
                <ExerciseRow key={ex.id} day={day} ex={ex} editors={editors} unit={unit} />
              ))}
            </SortableContext>
          </DndContext>
          <button className="btn dashed block" onClick={() => editors.editExercise(day, null)}>
            <Plus size={16} /> Add exercise
          </button>
        </div>
      )}
    </div>
  );
}

function ExerciseRow({ day, ex, editors, unit }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: ex.id,
  });
  return (
    <div
      ref={setNodeRef}
      className={`ex-row ${isDragging ? "dragging" : ""}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <button className="drag-handle" ref={setActivatorNodeRef} {...attributes} {...listeners} aria-label="Reorder exercise">
        <GripVertical size={16} />
      </button>
      <button className="ex-row-main" onClick={() => editors.editExercise(day, ex)}>
        <span className="row-title">{ex.name || "Unnamed exercise"}</span>
        <span className="muted small block">{exerciseSummary(ex, unit)}</span>
      </button>
      <span className="lvl-chip">Lvl {ex.level}</span>
      <button className="icon-btn sm" onClick={() => editors.exerciseMenu(day, ex)} aria-label="Exercise options">
        <Ellipsis size={18} />
      </button>
    </div>
  );
}

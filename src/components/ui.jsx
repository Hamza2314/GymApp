/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Minus, Plus, X } from "lucide-react";
import { useStore } from "../hooks/useStore";

/* ---------- Sheet ---------- */

export function Sheet({ title, subtitle, onClose, children, footer, tall }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return createPortal(
    <div className="sheet-root">
      <div className="sheet-backdrop" onClick={onClose} />
      <div className={`sheet ${tall ? "tall" : ""}`} role="dialog" aria-modal="true">
        <div className="sheet-grip" />
        {title && (
          <div className="sheet-head">
            <div>
              <h3>{title}</h3>
              {subtitle && <p className="muted small">{subtitle}</p>}
            </div>
            <button className="icon-btn" onClick={onClose} aria-label="Close">
              <X size={20} />
            </button>
          </div>
        )}
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-foot">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}

function ActionList({ title, subtitle, actions, close }) {
  return (
    <Sheet title={title} subtitle={subtitle} onClose={close}>
      <div className="action-list">
        {actions.filter(Boolean).map((a) => (
          <button
            key={a.label}
            className={`action-item ${a.danger ? "danger" : ""}`}
            disabled={a.disabled}
            onClick={() => {
              close();
              a.onClick();
            }}
          >
            {a.icon && <a.icon size={20} />}
            <span>{a.label}</span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}

function PromptSheet({ title, initial = "", placeholder, confirmLabel = "Save", onSubmit, close }) {
  const [value, setValue] = useState(initial);
  const submit = () => {
    if (!value.trim()) return;
    close();
    onSubmit(value.trim());
  };
  return (
    <Sheet
      title={title}
      onClose={close}
      footer={
        <button className="btn primary block" disabled={!value.trim()} onClick={submit}>
          {confirmLabel}
        </button>
      }
    >
      <input
        className="field"
        value={value}
        placeholder={placeholder}
        autoFocus
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && submit()}
      />
    </Sheet>
  );
}

function ConfirmSheet({ title, message, confirmLabel = "Confirm", danger, onConfirm, close }) {
  return (
    <Sheet
      title={title}
      onClose={close}
      footer={
        <div className="row gap">
          <button className="btn ghost grow" onClick={close}>
            Cancel
          </button>
          <button
            className={`btn grow ${danger ? "danger" : "primary"}`}
            onClick={() => {
              close();
              onConfirm();
            }}
          >
            {confirmLabel}
          </button>
        </div>
      }
    >
      {message && <p className="muted">{message}</p>}
    </Sheet>
  );
}

function DayPickerSheet({ title, days, excludeId, highlightId, onPick, close }) {
  return (
    <Sheet title={title} onClose={close}>
      <div className="action-list">
        {days.map((d, i) => (
          <button
            key={d.id}
            className="action-item"
            disabled={d.id === excludeId}
            onClick={() => {
              close();
              onPick(d);
            }}
          >
            <span className="day-index">{i + 1}</span>
            <span className="grow">{d.name}</span>
            {d.id === highlightId && <span className="badge accent">Next</span>}
            {d.id === excludeId && <span className="muted small">Current</span>}
          </button>
        ))}
      </div>
    </Sheet>
  );
}

/* ---------- small controls ---------- */

export function Stepper({ value, onChange, min = 1, label, compact }) {
  return (
    <div className={`stepper ${compact ? "compact" : ""}`}>
      <button
        className="stepper-btn"
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        aria-label="Decrease"
      >
        <Minus size={compact ? 14 : 16} />
      </button>
      <span className="stepper-value">
        {label}
        {value}
      </span>
      <button className="stepper-btn" onClick={() => onChange(value + 1)} aria-label="Increase">
        <Plus size={compact ? 14 : 16} />
      </button>
    </div>
  );
}

export function Segmented({ options, value, onChange }) {
  return (
    <div className="segmented">
      {options.map((o) => (
        <button
          key={o.value}
          className={value === o.value ? "on" : ""}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label, hint }) {
  return (
    <button className="toggle-row" onClick={() => onChange(!checked)}>
      <span className="grow">
        <span>{label}</span>
        {hint && <span className="muted small block">{hint}</span>}
      </span>
      <span className={`toggle ${checked ? "on" : ""}`}>
        <span />
      </span>
    </button>
  );
}

export function CheckButton({ checked, onClick, size = 40, label }) {
  return (
    <button
      className={`check-btn ${checked ? "on" : ""}`}
      style={{ width: size, height: size }}
      onClick={onClick}
      aria-label={label}
      aria-pressed={checked}
    >
      <Check size={size * 0.5} strokeWidth={3} />
    </button>
  );
}

/* ---------- UI context: sheets, toast, rest timer ---------- */

const UICtx = createContext(null);

export function UIProvider({ children }) {
  const { snapshot, restore } = useStore();
  const [sheet, setSheet] = useState(null);
  const [toastState, setToast] = useState(null);
  const [rest, setRest] = useState(null);
  const toastTimer = useRef(null);

  const closeSheet = useCallback(() => setSheet(null), []);
  const openSheet = useCallback((render) => setSheet(() => render), []);

  const toast = useCallback((message, opts = {}) => {
    clearTimeout(toastTimer.current);
    setToast({ message, ...opts, key: Date.now() });
    toastTimer.current = setTimeout(() => setToast(null), opts.ms || (opts.undo ? 5000 : 2800));
  }, []);

  // Apply a change and offer to put everything back exactly as it was.
  const undoable = useCallback(
    (message, apply) => {
      const before = snapshot();
      apply();
      toast(message, {
        undo: () => {
          restore(before);
          setToast(null);
        },
      });
    },
    [snapshot, restore, toast]
  );

  const api = useMemo(
    () => ({
      openSheet,
      closeSheet,
      sheetOpen: !!sheet,
      toast,
      undoable,
      actions: (title, actions, subtitle) =>
        openSheet((close) => <ActionList title={title} subtitle={subtitle} actions={actions} close={close} />),
      prompt: (opts) => openSheet((close) => <PromptSheet {...opts} close={close} />),
      confirm: (opts) => openSheet((close) => <ConfirmSheet {...opts} close={close} />),
      pickDay: (opts) => openSheet((close) => <DayPickerSheet {...opts} close={close} />),
      rest,
      startRest: (sec) => setRest({ endsAt: Date.now() + sec * 1000, total: sec }),
      adjustRest: (delta) =>
        setRest((r) => (r ? { endsAt: r.endsAt + delta * 1000, total: Math.max(1, r.total + delta) } : r)),
      stopRest: () => setRest(null),
    }),
    [openSheet, closeSheet, sheet, toast, undoable, rest]
  );

  return (
    <UICtx.Provider value={api}>
      {children}
      {sheet && sheet(closeSheet)}
      {toastState && (
        <div className="toast" key={toastState.key} role="status">
          <span>{toastState.message}</span>
          {toastState.undo && (
            <button className="toast-action" onClick={toastState.undo}>
              Undo
            </button>
          )}
        </div>
      )}
    </UICtx.Provider>
  );
}

export function useUI() {
  return useContext(UICtx);
}

import { useEffect, useRef } from "react";
import { Timer, X } from "lucide-react";
import { useUI } from "./ui";
import { useNow } from "../hooks/useStore";

export default function RestTimer() {
  const ui = useUI();
  const { rest } = ui;
  const now = useNow(250, !!rest);
  const fired = useRef(null);
  const left = rest ? Math.max(0, Math.ceil((rest.endsAt - now) / 1000)) : 0;

  useEffect(() => {
    if (!rest || left > 0 || fired.current === rest.endsAt) return;
    fired.current = rest.endsAt;
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    ui.toast("Rest over. Next set!");
    ui.stopRest();
  }, [rest, left, ui]);

  if (!rest) return null;
  const pct = Math.min(100, (left / rest.total) * 100);
  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, "0");

  return (
    <div className="rest">
      <div className="rest-fill" style={{ width: `${pct}%` }} />
      <Timer size={18} />
      <span className="rest-time mono">
        {mm}:{ss}
      </span>
      <span className="grow muted small">Rest</span>
      <button className="chip-btn" onClick={() => ui.adjustRest(-15)}>
        −15
      </button>
      <button className="chip-btn" onClick={() => ui.adjustRest(15)}>
        +15
      </button>
      <button className="icon-btn sm" onClick={ui.stopRest} aria-label="Stop rest timer">
        <X size={18} />
      </button>
    </div>
  );
}

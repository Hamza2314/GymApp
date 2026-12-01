/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { loadState, saveState } from "../lib/storage";
import { applyAccent } from "../lib/themes";

const StoreCtx = createContext(null);

export function StoreProvider({ children }) {
  const [state, setState] = useState(loadState);
  const ref = useRef(state);

  useEffect(() => {
    ref.current = state;
    saveState(state);
  }, [state]);

  useEffect(() => applyAccent(state.settings.accent), [state.settings.accent]);

  // Every change goes through a pure action: run(A.renameDay, id, name).
  const run = useCallback((fn, ...args) => setState((s) => fn(s, ...args)), []);
  const snapshot = useCallback(() => ref.current, []);
  const restore = useCallback((s) => setState(s), []);

  const value = useMemo(() => ({ state, run, snapshot, restore }), [state, run, snapshot, restore]);
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  return useContext(StoreCtx);
}

export function useNow(intervalMs = 1000, enabled = true) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!enabled) return undefined;
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs, enabled]);
  return now;
}

export const ACCENTS = [
  { id: "ice", name: "White", accent: "#f4f4f5", ink: "#09090b", rgb: "244, 244, 245" },
  { id: "blue", name: "Blue", accent: "#3b82f6", ink: "#ffffff", rgb: "59, 130, 246" },
  { id: "violet", name: "Violet", accent: "#8b5cf6", ink: "#ffffff", rgb: "139, 92, 246" },
  { id: "gold", name: "Gold", accent: "#f5b014", ink: "#1a1200", rgb: "245, 176, 20" },
  { id: "emerald", name: "Emerald", accent: "#10b981", ink: "#ffffff", rgb: "16, 185, 129" },
  { id: "orange", name: "Orange", accent: "#ff6b1a", ink: "#ffffff", rgb: "255, 107, 26" },
  { id: "red", name: "Red", accent: "#d92638", ink: "#ffffff", rgb: "217, 38, 56" },
];

export const DEFAULT_ACCENT = "ice";

export function applyAccent(id) {
  const a = ACCENTS.find((x) => x.id === id) || ACCENTS[0];
  const root = document.documentElement.style;
  root.setProperty("--accent", a.accent);
  root.setProperty("--accent-ink", a.ink);
  root.setProperty("--accent-rgb", a.rgb);
}

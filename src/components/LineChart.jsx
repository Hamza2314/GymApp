import { fmtNum } from "../lib/logic";

const W = 320;
const H = 160;
const PAD = { l: 34, r: 12, t: 12, b: 22 };

export default function LineChart({ points }) {
  const ys = points.map((p) => p.y);
  let lo = Math.min(...ys);
  let hi = Math.max(...ys);
  if (lo === hi) {
    lo -= 1;
    hi += 1;
  }
  const span = hi - lo;
  lo -= span * 0.1;
  hi += span * 0.1;
  const x = (i) => PAD.l + (i / (points.length - 1)) * (W - PAD.l - PAD.r);
  const y = (v) => PAD.t + (1 - (v - lo) / (hi - lo)) * (H - PAD.t - PAD.b);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.y).toFixed(1)}`).join(" ");
  const area = `${line} L${x(points.length - 1)},${H - PAD.b} L${x(0)},${H - PAD.b} Z`;
  const ticks = [lo + (hi - lo) * 0.1, (lo + hi) / 2, hi - (hi - lo) * 0.1];
  const fmtDate = (ts) => new Date(ts).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const best = Math.max(...ys);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label="Progress chart">
      <defs>
        <linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.28" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} className="chart-grid" />
          <text x={PAD.l - 6} y={y(t) + 3} className="chart-label" textAnchor="end">
            {fmtNum(Math.round(t * 10) / 10)}
          </text>
        </g>
      ))}
      <path d={area} fill="url(#chartFill)" />
      <path d={line} className="chart-line" />
      {points.map((p, i) => (
        <circle key={i} cx={x(i)} cy={y(p.y)} r={p.y === best ? 4 : 2.5} className={p.y === best ? "chart-dot best" : "chart-dot"} />
      ))}
      <text x={PAD.l} y={H - 6} className="chart-label">
        {fmtDate(points[0].x)}
      </text>
      <text x={W - PAD.r} y={H - 6} className="chart-label" textAnchor="end">
        {fmtDate(points[points.length - 1].x)}
      </text>
    </svg>
  );
}

export function Sparkline({ values }) {
  const v = values.filter((n) => n !== null && n !== undefined);
  if (v.length < 2) return <span className="spark-empty" />;
  const lo = Math.min(...v);
  const hi = Math.max(...v);
  const w = 56;
  const h = 22;
  const d = v
    .map((n, i) => {
      const px = (i / (v.length - 1)) * w;
      const py = hi === lo ? h / 2 : h - 2 - ((n - lo) / (hi - lo)) * (h - 4);
      return `${i ? "L" : "M"}${px.toFixed(1)},${py.toFixed(1)}`;
    })
    .join(" ");
  const up = v[v.length - 1] >= v[0];
  return (
    <svg width={w} height={h} className={`spark ${up ? "up" : "down"}`}>
      <path d={d} />
    </svg>
  );
}

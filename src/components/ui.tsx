import React from "react";

export function Ring({
  value,
  size = 120,
  stroke = 12,
  color = "var(--neel)",
  children,
  label
}: {
  value: number;
  size?: number;
  stroke?: number;
  color?: string;
  children?: React.ReactNode;
  label?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, value));
  return (
    <div className="ring-wrap" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle className="ring-track" cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} />
        <circle
          className="ring-val"
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
        />
      </svg>
      <div className="ring-center">{children}</div>
    </div>
  );
}

export function Meter({ value, tone = "", label }: { value: number; tone?: "" | "genda" | "leaf" | "over"; label?: string }) {
  const pct = Math.max(0, Math.min(100, value * 100));
  return (
    <div className={`meter ${tone}`} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <i style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Simple line chart with optional goal line. points: [label, value]. */
export function Sparkline({ points, goal, unit = "" }: { points: [string, number][]; goal?: number | null; unit?: string }) {
  const W = 560;
  const H = 160;
  const P = { l: 34, r: 12, t: 12, b: 24 };
  if (points.length < 2) return null;
  const vals = points.map(p => p[1]).concat(goal ? [goal] : []);
  let lo = Math.min(...vals);
  let hi = Math.max(...vals);
  if (hi - lo < 2) {
    lo -= 1;
    hi += 1;
  }
  const pad = (hi - lo) * 0.15;
  lo -= pad;
  hi += pad;
  const x = (i: number) => P.l + (i / (points.length - 1)) * (W - P.l - P.r);
  const y = (v: number) => P.t + (1 - (v - lo) / (hi - lo)) * (H - P.t - P.b);
  const d = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p[1]).toFixed(1)}`).join(" ");
  const area = `${d} L${x(points.length - 1)},${H - P.b} L${x(0)},${H - P.b} Z`;
  const labelIdx = points.length <= 8 ? points.map((_, i) => i) : [0, Math.floor(points.length / 2), points.length - 1];
  return (
    <svg className="spark" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Trend chart">
      <text x={4} y={y(hi - pad) + 4}>
        {(hi - pad).toFixed(1)}
      </text>
      <text x={4} y={y(lo + pad) + 4}>
        {(lo + pad).toFixed(1)}
      </text>
      {goal ? <line className="s-goal" x1={P.l} x2={W - P.r} y1={y(goal)} y2={y(goal)} /> : null}
      <path className="s-area" d={area} />
      <path className="s-line" d={d} />
      {points.map((p, i) => (
        <circle key={i} className="s-dot" cx={x(i)} cy={y(p[1])} r={3.5}>
          <title>{`${p[0]}: ${p[1]}${unit}`}</title>
        </circle>
      ))}
      {labelIdx.map(i => (
        <text key={i} x={x(i)} y={H - 6} textAnchor="middle">
          {points[i][0]}
        </text>
      ))}
    </svg>
  );
}

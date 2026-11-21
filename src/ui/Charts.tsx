import type { ReactNode } from "react";

/** Anillo de progreso (0–1) con una cifra en el centro. El trazo se dibuja al aparecer. */
export function Ring({ value, size = 96, stroke = 10, tone = "ok", children, label }: {
  value: number; size?: number; stroke?: number; tone?: "ok" | "short" | "warn"; children?: ReactNode; label: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className={`ring ${tone}`} style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className="ring-track" cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} fill="none" />
        <circle className="ring-fill" cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - v)} style={{ ["--c" as string]: c }} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <span className="ring-c" aria-hidden="true">{children}</span>
    </div>
  );
}

/** Barra apilada con leyenda: cada parte con su color de la escala, su nombre y su cifra. */
export function StackBar({ parts, label }: { parts: { key: string; name: string; value: number; text: string }[]; label: string }) {
  const sum = parts.reduce((a, p) => a + p.value, 0) || 1;
  return (
    <div className="stack-chart">
      <div className="stack-bar" role="img" aria-label={label}>
        {parts.map((p, i) => <span key={p.key} className={`seg s${i % 6}`} style={{ width: `${(p.value / sum) * 100}%`, ["--i" as string]: i }} />)}
      </div>
      <ul className="stack-legend">
        {parts.map((p, i) => (
          <li key={p.key}><i className={`sw s${i % 6}`} aria-hidden="true" /><span>{p.name}</span><b>{p.text}</b><small>{Math.round((p.value / sum) * 100)} %</small></li>
        ))}
      </ul>
    </div>
  );
}

/** Barras enfrentadas: a la izquierda lo que sale, a la derecha lo que entra. */
export function SplitBars({ rows, left, right, fmt, label }: {
  rows: { key: string; name: string; a: number; b: number }[]; left: string; right: string; fmt: (n: number) => string; label: string;
}) {
  const max = Math.max(1e-9, ...rows.flatMap((r) => [r.a, r.b]));
  return (
    <div className="split-chart" role="group" aria-label={label}>
      <div className="split-head" aria-hidden="true"><span className="k out">{left}</span><span /><span className="k in">{right}</span></div>
      {rows.map((r, i) => (
        <div className="split-row" key={r.key} style={{ ["--i" as string]: i }}>
          <span className="split-side out">
            <small>{r.a > 0 ? fmt(r.a) : ""}</small>
            <span className="split-bar out" style={{ width: `${(r.a / max) * 100}%` }} />
          </span>
          <b className="split-name">{r.name}</b>
          <span className="split-side in">
            <span className="split-bar in" style={{ width: `${(r.b / max) * 100}%` }} />
            <small>{r.b > 0 ? fmt(r.b) : ""}</small>
          </span>
          <span className="sr">{`${r.name}: ${left} ${fmt(r.a)}, ${right} ${fmt(r.b)}`}</span>
        </div>
      ))}
    </div>
  );
}

/** Barras horizontales ordenadas, cada una con su nombre, su cifra y un color de grupo. */
export function HBars({ rows, label, fmt }: { rows: { key: string; name: string; value: number; group?: string }[]; label: string; fmt: (n: number) => string }) {
  const max = Math.max(1e-9, ...rows.map((r) => r.value));
  return (
    <ul className="hbars" aria-label={label}>
      {rows.map((r, i) => (
        <li key={r.key} style={{ ["--i" as string]: i }}>
          <span className="hb-name">{r.name}</span>
          <span className="hb-track" aria-hidden="true"><span className={`hb-bar ${r.group ?? ""}`} style={{ width: `${Math.max(1, (r.value / max) * 100)}%` }} /></span>
          <b className="hb-v">{fmt(r.value)}</b>
        </li>
      ))}
    </ul>
  );
}

/** Barras divergentes desde un eje central: a la izquierda lo que falta, a la derecha lo que sobra. */
export function DivBars({ rows, label, fmt, onPick }: {
  rows: { key: string; name: string; value: number; icon?: ReactNode }[]; label: string; fmt: (n: number) => string; onPick?: (key: string) => void;
}) {
  const max = Math.max(1e-9, ...rows.map((r) => Math.abs(r.value)));
  return (
    <ul className="divbars" aria-label={label}>
      {rows.map((r, i) => {
        const neg = r.value < 0;
        const w = `${Math.max(2, (Math.abs(r.value) / max) * 76)}%`;
        const text = `${neg ? "−" : "+"}${fmt(Math.abs(r.value))}`;
        return (
          <li key={r.key} style={{ ["--i" as string]: i }}>
            <button type="button" className="db-row" onClick={onPick ? () => onPick(r.key) : undefined} disabled={!onPick}>
              <span className="db-name">{r.icon}<span>{r.name}</span></span>
              <span className="db-side neg" aria-hidden="true">{neg && <span className="db-track"><small>{text}</small><span className="db-bar neg" style={{ width: w }} /></span>}</span>
              <span className="db-side pos" aria-hidden="true">{!neg && <span className="db-track"><span className="db-bar pos" style={{ width: w }} /><small>{text}</small></span>}</span>
              <span className="sr">{`${r.name}: ${text}`}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

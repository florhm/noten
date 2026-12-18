import { useState } from 'react';
import type { ReactNode } from 'react';
import { formatNote, formatPunkte, punkteZuNote, formatExakt } from '../lib/calc';
import { useBreite } from './charts';

export function stufe(p: number): 'gut' | 'mittel' | 'knapp' | 'schlecht' {
  return p >= 10 ? 'gut' : p >= 5 ? 'mittel' : p >= 4 ? 'knapp' : 'schlecht';
}

/* ------------------------------------------------------------------ */
/** Notenskala 1,0 – 5,0 mit Markierung der aktuellen Note und optionalem Ziel */
export function AbiSkala({ note, ziel, hell }: { note: number | null; ziel?: number; hell?: boolean }) {
  const min = 1;
  const max = 5;
  const pos = (n: number) => `${((Math.min(max, Math.max(min, n)) - min) / (max - min)) * 100}%`;
  return (
    <div className={`skala ${hell ? 'skala-hell' : ''}`} aria-hidden="true">
      <div className="skala-bahn">
        <div className="skala-bestanden" style={{ width: pos(4) }} />
        <div className="skala-durchgefallen" style={{ left: pos(4) }} />
        {ziel !== undefined && (
          <div className="skala-ziel" style={{ left: pos(ziel) }} title={`Ziel ${formatNote(ziel)}`}>
            <span>Ziel {formatNote(ziel)}</span>
          </div>
        )}
        {note !== null && <div className="skala-marker" style={{ left: pos(note) }} />}
      </div>
      <div className="skala-ticks">
        {[1, 2, 3, 4, 5].map((t) => (
          <span key={t} style={{ left: pos(t) }}>
            {t},0
          </span>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
export function Fortschritt({ label, wert, gesamt }: { label: string; wert: number; gesamt: number }) {
  const anteil = gesamt ? wert / gesamt : 0;
  return (
    <div className="fortschritt">
      <div className="fortschritt-kopf">
        <span>{label}</span>
        <strong>
          {wert} / {gesamt}
        </strong>
      </div>
      <div
        className="fortschritt-bahn"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={gesamt}
        aria-valuenow={wert}
      >
        <div style={{ width: `${anteil * 100}%` }} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
export interface Segment {
  label: string;
  wert: number;
  /** CSS-Farbe, z. B. var(--series-1) */
  farbe: string;
}

/** Gestapelter Balken mit 2px Lücken zwischen den Segmenten + Legende */
export function SegmentBalken({ segmente, gesamt, restLabel }: { segmente: Segment[]; gesamt: number; restLabel: string }) {
  const summe = segmente.reduce((s, x) => s + x.wert, 0);
  const rest = Math.max(0, gesamt - summe);
  return (
    <div className="segmentbalken">
      <div className="segmentbalken-bahn" role="img" aria-label={segmente.map((s) => `${s.label} ${formatPunkte(s.wert)}`).join(', ')}>
        {segmente
          .filter((s) => s.wert > 0)
          .map((s) => (
            <div key={s.label} style={{ flexGrow: s.wert, background: s.farbe }} title={`${s.label}: ${formatPunkte(s.wert)}`} />
          ))}
        {rest > 0 && <div className="segment-rest" style={{ flexGrow: rest }} title={`${restLabel}: ${formatPunkte(rest)}`} />}
      </div>
      <ul className="segment-legende">
        {segmente.map((s) => (
          <li key={s.label}>
            <i className="swatch" style={{ background: s.farbe }} />
            {s.label} <strong>{formatPunkte(s.wert)}</strong>
          </li>
        ))}
        {rest > 0 && (
          <li>
            <i className="swatch swatch-rest" />
            {restLabel} <strong>{formatPunkte(rest)}</strong>
          </li>
        )}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/** Was-wäre-wenn: 16 Felder (0–15 Punkte in der nächsten Leistung) → resultierendes Ergebnis */
export function ErgebnisStreifen({ werte, ziel, beschriftung }: { werte: number[]; ziel?: number; beschriftung: string }) {
  return (
    <div className="streifen">
      <div className="streifen-zeile" role="list" aria-label={beschriftung}>
        {werte.map((w, p) => (
          <div
            key={p}
            role="listitem"
            className={`streifen-zelle chip-${stufe(w)} ${ziel !== undefined && w >= ziel ? 'streifen-ziel' : ''}`}
            title={`${p} Punkte in der nächsten Leistung → ${w} Punkte im Halbjahr`}
            aria-label={`${p} Punkte ergeben ${w} Punkte`}
          >
            <span className="streifen-ergebnis">{w}</span>
            <span className="streifen-eingabe">{p}</span>
          </div>
        ))}
      </div>
      <div className="streifen-legende muted">
        <span>untere Zahl: deine Punkte in der nächsten Leistung</span>
        <span>obere Zahl: dein Halbjahresergebnis</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/** Säulendiagramm (z. B. Notenverteilung), Säulen wachsen von einer Grundlinie */
export function Saeulen({
  werte,
  labels,
  einheit,
  farbe = 'var(--series-1)',
}: {
  werte: number[];
  labels: string[];
  einheit: string;
  farbe?: string;
}) {
  const max = Math.max(1, ...werte);
  const [aktiv, setAktiv] = useState<number | null>(null);
  return (
    <div className="saeulen" onMouseLeave={() => setAktiv(null)}>
      <div className="saeulen-plot">
        {werte.map((w, i) => (
          <div
            key={i}
            className={`saeule ${aktiv === i ? 'aktiv' : ''}`}
            tabIndex={0}
            aria-label={`${labels[i]}: ${w} ${einheit}`}
            onMouseEnter={() => setAktiv(i)}
            onFocus={() => setAktiv(i)}
            onBlur={() => setAktiv(null)}
          >
            {aktiv === i && (
              <div className="saeule-tip" role="status">
                <strong>{labels[i]}</strong>
                <br />
                {w} {einheit}
              </div>
            )}
            {w > 0 && <span className="saeule-wert">{w}</span>}
            <div className="saeule-balken" style={{ height: `${(w / max) * 100}%`, background: farbe }} />
          </div>
        ))}
      </div>
      <div className="saeulen-achse">
        {labels.map((l, i) => (
          <span key={i}>{l}</span>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
export interface XYPunkt {
  x: number;
  y: number;
  tip: ReactNode;
}

/** Generisches Liniendiagramm mit Fadenkreuz-Tooltip; y-Achse optional umgekehrt (Noten: 1 oben) */
export function XYLinie({
  punkte,
  xMin,
  xMax,
  yMin,
  yMax,
  yUmkehren,
  xTicks,
  yTicks,
  formatX = String,
  formatY = String,
  referenzen = [],
  ariaLabel,
  hoehe = 240,
}: {
  punkte: XYPunkt[];
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  yUmkehren?: boolean;
  xTicks: number[];
  yTicks: number[];
  formatX?: (x: number) => string;
  formatY?: (y: number) => string;
  referenzen?: { y: number; label: string }[];
  ariaLabel: string;
  hoehe?: number;
}) {
  const [aktiv, setAktiv] = useState<number | null>(null);
  const [wrap, breite] = useBreite();
  if (breite < 480) hoehe = Math.min(hoehe, 200);
  const l = 40;
  const r = 16;
  const o = 16;
  const u = 28;
  const x = (v: number) => l + ((v - xMin) / (xMax - xMin || 1)) * (breite - l - r);
  const yr = (v: number) => (v - yMin) / (yMax - yMin || 1);
  const y = (v: number) => (yUmkehren ? o + yr(v) * (hoehe - o - u) : o + (1 - yr(v)) * (hoehe - o - u));
  const pfad = punkte.map((p, i) => `${i ? 'L' : 'M'}${x(p.x)},${y(p.y)}`).join(' ');
  const basis = yUmkehren ? y(yMax) : y(yMin);
  const flaeche = punkte.length > 1 ? `${pfad} L${x(punkte[punkte.length - 1].x)},${basis} L${x(punkte[0].x)},${basis} Z` : '';

  const waehle = (clientX: number, el: SVGSVGElement) => {
    const b = el.getBoundingClientRect();
    const sx = ((clientX - b.left) / b.width) * breite;
    let best = 0;
    punkte.forEach((p, i) => {
      if (Math.abs(x(p.x) - sx) < Math.abs(x(punkte[best].x) - sx)) best = i;
    });
    setAktiv(punkte.length ? best : null);
  };
  const a = aktiv !== null ? punkte[aktiv] : null;

  return (
    <div className="chart" ref={wrap}>
      <svg
        viewBox={`0 0 ${breite} ${hoehe}`}
        role="img"
        aria-label={ariaLabel}
        onMouseMove={(e) => waehle(e.clientX, e.currentTarget)}
        onMouseLeave={() => setAktiv(null)}
        onTouchStart={(e) => waehle(e.touches[0].clientX, e.currentTarget)}
        onTouchMove={(e) => waehle(e.touches[0].clientX, e.currentTarget)}
      >
        {yTicks.map((t) => (
          <g key={t}>
            <line x1={l} x2={breite - r} y1={y(t)} y2={y(t)} className="chart-grid" />
            <text x={l - 8} y={y(t)} className="chart-tick" textAnchor="end" dominantBaseline="middle">
              {formatY(t)}
            </text>
          </g>
        ))}
        {xTicks.filter((_, i) => i % Math.max(1, Math.ceil((xTicks.length * 56) / (breite - l - r))) === 0).map((t) => (
          <text key={t} x={x(t)} y={hoehe - 8} className="chart-tick" textAnchor="middle">
            {formatX(t)}
          </text>
        ))}
        {referenzen.map((ref) => (
          <g key={ref.label}>
            <line x1={l} x2={breite - r} y1={y(ref.y)} y2={y(ref.y)} className="chart-ref" />
            <text x={l + 6} y={y(ref.y) - 6} className="chart-ref-label">
              {ref.label}
            </text>
          </g>
        ))}
        {flaeche && <path d={flaeche} fill="var(--series-1)" opacity={0.1} />}
        {punkte.length > 1 && (
          <path d={pfad} fill="none" stroke="var(--series-1)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        )}
        {a && <line x1={x(a.x)} x2={x(a.x)} y1={o} y2={hoehe - u} className="chart-crosshair" />}
        {punkte.map((p, i) => (
          <circle
            key={i}
            cx={x(p.x)}
            cy={y(p.y)}
            r={i === aktiv ? 6 : punkte.length > 20 ? 0 : 4}
            fill="var(--series-1)"
            stroke="var(--surface-1)"
            strokeWidth={2}
          />
        ))}
      </svg>
      {a && aktiv !== null && (
        <div
          className="chart-tooltip"
          style={{
            left: `${(x(a.x) / breite) * 100}%`,
            top: `${(y(a.y) / hoehe) * 100}%`,
            transform: `translate(${x(a.x) > breite * 0.75 ? '-100%' : x(a.x) < breite * 0.25 ? '0' : '-50%'}, calc(-100% - 12px))`,
          }}
          role="status"
        >
          {a.tip}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
export interface HantelZeile {
  label: string;
  a: number | null;
  b: number | null;
  href?: string;
}

/** Entwicklung von A nach B pro Zeile auf einer 0–15-Skala */
export function Hantel({ zeilen, labelA, labelB }: { zeilen: HantelZeile[]; labelA: string; labelB: string }) {
  const pos = (p: number) => `${(p / 15) * 100}%`;
  return (
    <div className="hantel">
      <div className="legende-chart">
        <span>
          <i className="punkt" style={{ background: 'var(--series-1)' }} /> {labelA}
        </span>
        <span>
          <i className="punkt" style={{ background: 'var(--series-2)' }} /> {labelB}
        </span>
      </div>
      <ul>
        {zeilen.map((z) => {
          const d = z.a !== null && z.b !== null ? z.b - z.a : null;
          const lo = z.a !== null && z.b !== null ? Math.min(z.a, z.b) : null;
          const hi = z.a !== null && z.b !== null ? Math.max(z.a, z.b) : null;
          return (
            <li key={z.label}>
              <span className="hantel-label">{z.href ? <a href={z.href}>{z.label}</a> : z.label}</span>
              <span
                className="hantel-bahn"
                role="img"
                aria-label={`${z.label}: ${labelA} ${z.a ?? 'offen'}, ${labelB} ${z.b ?? 'offen'}`}
              >
                <i className="hantel-grenze" style={{ left: pos(4) }} />
                {lo !== null && hi !== null && <i className="hantel-verbindung" style={{ left: pos(lo), width: `calc(${pos(hi)} - ${pos(lo)})` }} />}
                {z.a !== null && <i className="hantel-punkt" style={{ left: pos(z.a), background: 'var(--series-1)' }} title={`${labelA}: ${z.a}`} />}
                {z.b !== null && <i className="hantel-punkt" style={{ left: pos(z.b), background: 'var(--series-2)' }} title={`${labelB}: ${z.b}`} />}
              </span>
              <span className={`hantel-delta ${d === null ? '' : d > 0 ? 'plus' : d < 0 ? 'minus' : ''}`}>
                {d === null ? '–' : d > 0 ? `▲ +${d}` : d < 0 ? `▼ ${d}` : '● 0'}
              </span>
            </li>
          );
        })}
      </ul>
      <div className="hantel-achse">
        <span className="hantel-label" />
        <span className="hantel-ticks">
          {[0, 5, 10, 15].map((t) => (
            <span key={t} style={{ left: pos(t) }}>
              {t}
            </span>
          ))}
        </span>
        <span className="hantel-delta" />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/** Kompakte Punktzahl mit Note darunter */
export function PunkteGross({ punkte, unter, exakt }: { punkte: number | null; unter?: string; exakt?: number | null }) {
  return (
    <div className={`punkte-gross ${punkte === null ? '' : `chip-${stufe(punkte)}`}`}>
      <span>{punkte ?? '–'}</span>
      {exakt !== null && exakt !== undefined && <em title="ungerundet">{formatExakt(exakt)}</em>}
      <small>{unter ?? (punkte === null ? 'offen' : `Note ${punkteZuNote(punkte)}`)}</small>
    </div>
  );
}

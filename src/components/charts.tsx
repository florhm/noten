import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { formatExakt } from '../lib/calc';

/**
 * Leichtgewichtige SVG-Diagramme (ohne Bibliothek).
 * Farben kommen aus CSS-Variablen (--series-1, --series-2 …), damit Hell/Dunkel stimmt.
 */

/** Misst die tatsächliche Breite eines Containers, damit Diagramme in echter Größe gezeichnet werden */
export function useBreite(standard = 640): [React.RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement>(null);
  const [breite, setBreite] = useState(standard);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((eintraege) => {
      const w = Math.round(eintraege[0].contentRect.width);
      if (w > 0) setBreite(Math.max(280, w));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, breite];
}

interface Tooltip {
  x: number;
  y: number;
  inhalt: ReactNode;
}

function TooltipBox({ t }: { t: Tooltip | null }) {
  if (!t) return null;
  return (
    <div className="chart-tooltip" style={{ left: t.x, top: t.y }} role="status">
      {t.inhalt}
    </div>
  );
}

export interface BalkenZeile {
  label: string;
  werte: (number | null)[];
}

/** Horizontales, gruppiertes Balkendiagramm (0–15 Punkte) mit Referenzlinie */
export function GruppierteBalken({
  zeilen,
  serien,
  referenz,
}: {
  zeilen: BalkenZeile[];
  serien: string[];
  referenz?: { wert: number; label: string };
}) {
  const [tip, setTip] = useState<Tooltip | null>(null);
  const [wrap, breite] = useBreite();
  const labelBreite = breite < 480 ? 110 : 150;
  const plotBreite = breite - labelBreite - 40;
  const balken = 12;
  const gap = 2;
  const gruppe = serien.length * balken + (serien.length - 1) * gap;
  const zeilenHoehe = gruppe + 16;
  const oben = 22;
  const hoehe = oben + zeilen.length * zeilenHoehe + 28;
  const x = (p: number) => labelBreite + (p / 15) * plotBreite;
  const ticks = [0, 3, 6, 9, 12, 15];

  const zeige = (ev: React.MouseEvent | React.FocusEvent, inhalt: ReactNode) => {
    const box = wrap.current?.getBoundingClientRect();
    const ziel = (ev.target as Element).getBoundingClientRect();
    if (!box) return;
    setTip({ x: ziel.right - box.left + 8, y: ziel.top - box.top + ziel.height / 2, inhalt });
  };

  return (
    <div className="chart" ref={wrap} onMouseLeave={() => setTip(null)}>
      <svg viewBox={`0 0 ${breite} ${hoehe}`} role="img" aria-label="Fächervergleich der Halbjahresergebnisse">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={oben} y2={hoehe - 24} className="chart-grid" />
            <text x={x(t)} y={hoehe - 8} className="chart-tick" textAnchor="middle">
              {t}
            </text>
          </g>
        ))}
        {zeilen.map((z, i) => {
          const y0 = oben + i * zeilenHoehe + 8;
          return (
            <g key={z.label}>
              <text x={labelBreite - 10} y={y0 + gruppe / 2} className="chart-label" textAnchor="end" dominantBaseline="middle">
                {z.label.length > (breite < 480 ? 14 : 20) ? z.label.slice(0, breite < 480 ? 13 : 19) + '…' : z.label}
              </text>
              {z.werte.map((w, s) => {
                const y = y0 + s * (balken + gap);
                if (w === null) {
                  return (
                    <text key={s} x={x(0) + 4} y={y + balken / 2} className="chart-tick" dominantBaseline="middle">
                      –
                    </text>
                  );
                }
                const bw = Math.max(0, x(w) - x(0));
                const r = Math.min(4, bw / 2);
                // Balken: Basis eckig, Ende 4px gerundet
                const d = `M${x(0)},${y} H${x(0) + bw - r} Q${x(0) + bw},${y} ${x(0) + bw},${y + r} V${y + balken - r} Q${x(0) + bw},${y + balken} ${x(0) + bw - r},${y + balken} H${x(0)} Z`;
                const inhalt = (
                  <>
                    <strong>{z.label}</strong>
                    <br />
                    {serien[s]}: {w} Punkte
                  </>
                );
                return (
                  <g key={s}>
                    <path d={d} fill={`var(--series-${s + 1})`} />
                    {/* größere Trefferfläche */}
                    <rect
                      x={x(0)}
                      y={y - 1}
                      width={Math.max(bw, 24)}
                      height={balken + 2}
                      fill="transparent"
                      tabIndex={0}
                      aria-label={`${z.label}, ${serien[s]}: ${w} Punkte`}
                      onMouseEnter={(ev) => zeige(ev, inhalt)}
                      onFocus={(ev) => zeige(ev, inhalt)}
                      onBlur={() => setTip(null)}
                    />
                    {bw > 0 && (
                      <text x={x(0) + bw + 4} y={y + balken / 2} className="chart-wert" dominantBaseline="middle">
                        {w}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          );
        })}
        {referenz && (
          <g>
            <line x1={x(referenz.wert)} x2={x(referenz.wert)} y1={oben} y2={hoehe - 24} className="chart-ref" />
            <text x={x(referenz.wert) + 4} y={oben - 8} className="chart-ref-label">
              {referenz.label} ({referenz.wert})
            </text>
          </g>
        )}
      </svg>
      <TooltipBox t={tip} />
    </div>
  );
}

export interface VerlaufPunkt {
  datum: string;
  punkte: number;
  titel: string;
  schulaufgabe: boolean;
}

/** Liniendiagramm: Notenverlauf über die Zeit, mit Fadenkreuz-Tooltip */
export function VerlaufLinie({
  punkte,
  referenz,
  linie = true,
}: {
  punkte: VerlaufPunkt[];
  referenz?: { wert: number; label: string };
  /** Linie zwischen den Punkten zeichnen (nur sinnvoll innerhalb eines Fachs) */
  linie?: boolean;
}) {
  const [aktiv, setAktiv] = useState<number | null>(null);
  const [wrap, breite] = useBreite();
  const hoehe = breite < 480 ? 200 : 240;
  const links = 36;
  const rechts = 16;
  const oben = 16;
  const unten = 28;
  const n = punkte.length;
  const x = (i: number) => (n <= 1 ? links + (breite - links - rechts) / 2 : links + (i / (n - 1)) * (breite - links - rechts));
  const y = (p: number) => oben + (1 - p / 15) * (hoehe - oben - unten);
  const pfad = punkte.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i)},${y(p.punkte)}`).join(' ');
  const flaeche = n > 1 ? `${pfad} L${x(n - 1)},${y(0)} L${x(0)},${y(0)} Z` : '';
  const fmt = (iso: string) => (iso ? iso.split('-').reverse().slice(0, 2).join('.') + '.' : '');

  const beiMaus = (ev: React.MouseEvent<SVGSVGElement>) => {
    const svg = ev.currentTarget;
    const r = svg.getBoundingClientRect();
    const sx = ((ev.clientX - r.left) / r.width) * breite;
    let best = 0;
    for (let i = 1; i < n; i++) if (Math.abs(x(i) - sx) < Math.abs(x(best) - sx)) best = i;
    setAktiv(n ? best : null);
  };

  const a = aktiv !== null ? punkte[aktiv] : null;
  return (
    <div className="chart" ref={wrap}>
      <svg
        viewBox={`0 0 ${breite} ${hoehe}`}
        role="img"
        aria-label="Notenverlauf"
        onMouseMove={beiMaus}
        onMouseLeave={() => setAktiv(null)}
        onTouchStart={(ev) => {
          const t = ev.touches[0];
          beiMaus({ currentTarget: ev.currentTarget, clientX: t.clientX } as React.MouseEvent<SVGSVGElement>);
        }}
      >
        {[0, 5, 10, 15].map((t) => (
          <g key={t}>
            <line x1={links} x2={breite - rechts} y1={y(t)} y2={y(t)} className="chart-grid" />
            <text x={links - 8} y={y(t)} className="chart-tick" textAnchor="end" dominantBaseline="middle">
              {t}
            </text>
          </g>
        ))}
        {referenz && (
          <g>
            <line x1={links} x2={breite - rechts} y1={y(referenz.wert)} y2={y(referenz.wert)} className="chart-ref" />
            <text x={links + 6} y={y(referenz.wert) - 6} className="chart-ref-label" textAnchor="start">
              {referenz.label} {formatExakt(referenz.wert, Number.isInteger(referenz.wert) ? 0 : 2)}
            </text>
          </g>
        )}
        {linie && flaeche && <path d={flaeche} fill="var(--series-1)" opacity={0.1} />}
        {linie && n > 1 && <path d={pfad} fill="none" stroke="var(--series-1)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />}
        {aktiv !== null && <line x1={x(aktiv)} x2={x(aktiv)} y1={oben} y2={hoehe - unten} className="chart-crosshair" />}
        {punkte.map((p, i) =>
          p.schulaufgabe ? (
            <rect
              key={i}
              x={x(i) - 5}
              y={y(p.punkte) - 5}
              width={10}
              height={10}
              rx={2}
              fill="var(--series-1)"
              stroke="var(--surface-1)"
              strokeWidth={2}
            />
          ) : (
            <circle key={i} cx={x(i)} cy={y(p.punkte)} r={i === aktiv ? 6 : 4.5} fill="var(--series-1)" stroke="var(--surface-1)" strokeWidth={2} />
          ),
        )}
        {n > 0 && (
          <>
            <text x={x(0)} y={hoehe - 8} className="chart-tick" textAnchor={n > 1 ? 'start' : 'middle'}>
              {fmt(punkte[0].datum)}
            </text>
            {n > 1 && (
              <text x={x(n - 1)} y={hoehe - 8} className="chart-tick" textAnchor="end">
                {fmt(punkte[n - 1].datum)}
              </text>
            )}
          </>
        )}
      </svg>
      {a && aktiv !== null && (
        <div
          className="chart-tooltip"
          style={{ left: `${(x(aktiv) / breite) * 100}%`, top: `${(y(a.punkte) / hoehe) * 100}%`, transform: 'translate(-50%, calc(-100% - 12px))' }}
          role="status"
        >
          <strong>
            {a.punkte} Punkte
          </strong>
          <br />
          {a.titel || (a.schulaufgabe ? 'Schulaufgabe' : 'Note')}
          {a.datum && <> · {fmt(a.datum)}</>}
        </div>
      )}
    </div>
  );
}

import type { ReactNode } from 'react';
import { punkteZuNote } from '../lib/calc';
import type { PruefStatus } from '../lib/calc';

const PUNKTE = Array.from({ length: 16 }, (_, i) => 15 - i);

export function PunkteSelect(props: {
  value: number | null;
  onChange: (v: number | null) => void;
  leer?: string;
  id?: string;
  label?: string;
}) {
  return (
    <select
      id={props.id}
      aria-label={props.label}
      className="punkte-select"
      value={props.value === null ? '' : String(props.value)}
      onChange={(e) => props.onChange(e.target.value === '' ? null : Number(e.target.value))}
    >
      {props.leer !== undefined && <option value="">{props.leer}</option>}
      {PUNKTE.map((p) => (
        <option key={p} value={p}>
          {p} Punkte ({punkteZuNote(p)})
        </option>
      ))}
    </select>
  );
}

export function Card(props: { titel?: ReactNode; children: ReactNode; className?: string; aktion?: ReactNode }) {
  return (
    <section className={`card ${props.className ?? ''}`}>
      {(props.titel || props.aktion) && (
        <header className="card-head">
          {props.titel && <h2>{props.titel}</h2>}
          {props.aktion}
        </header>
      )}
      {props.children}
    </section>
  );
}

const STATUS_TEXT: Record<PruefStatus, string> = {
  ok: 'In Ordnung',
  warnung: 'Achtung',
  kritisch: 'Kritisch',
  offen: 'Offen',
};

/** Statusanzeige immer mit Symbol + Text, nie nur Farbe */
export function StatusBadge({ status, text }: { status: PruefStatus; text?: string }) {
  const symbol = { ok: '✓', warnung: '!', kritisch: '✕', offen: '…' }[status];
  return (
    <span className={`status status-${status}`}>
      <span className="status-icon" aria-hidden="true">
        {symbol}
      </span>
      {text ?? STATUS_TEXT[status]}
    </span>
  );
}

/** Punktzahl als farbige Plakette (Farbe + Zahl, Farbe ist nur Zusatz) */
export function PunkteChip({
  punkte,
  gestrichen,
  prognose,
  title,
}: {
  punkte: number | null;
  gestrichen?: boolean;
  prognose?: boolean;
  title?: string;
}) {
  if (punkte === null) return <span className="chip chip-leer" title={title ?? 'Noch kein Ergebnis'}>–</span>;
  const stufe = punkte >= 10 ? 'gut' : punkte >= 5 ? 'mittel' : punkte >= 4 ? 'knapp' : 'schlecht';
  return (
    <span
      className={`chip chip-${stufe} ${gestrichen ? 'chip-gestrichen' : ''} ${prognose ? 'chip-prognose' : ''}`}
      title={title ?? `${punkte} Punkte (Note ${punkteZuNote(punkte)})${gestrichen ? ', gestrichen' : ''}${prognose ? ', erwartet' : ''}`}
    >
      {punkte}
    </span>
  );
}

export function Zahlenfeld(props: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  id?: string;
  label?: string;
}) {
  return (
    <input
      type="number"
      inputMode="decimal"
      id={props.id}
      aria-label={props.label}
      min={props.min}
      max={props.max}
      step={props.step ?? 1}
      value={props.value}
      onChange={(e) => {
        const v = Number(e.target.value.replace(',', '.'));
        if (Number.isFinite(v)) props.onChange(v);
      }}
    />
  );
}

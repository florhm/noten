import { fachZiel, halbjahrErgebnis } from './calc';
import type { FachZiel } from './calc';
import type { AppDaten, Fach, HalbjahrKey, LeistungsArt, Termin, Leistungstyp } from './types';
import { HALBJAHRE } from './types';

const DATUM_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Termine fürs Seminar hängen an keinem Fach, sondern an dieser festen Id */
export const SEMINAR_ID = 'seminar';

/**
 * Besondere Termin-Arten, die keine normale Note sind: Sie werden beim Eintragen einer Note
 * nicht automatisch erledigt und bekommen keine Ziel-Berechnung.
 */
export const SONDER_TYPEN: Record<string, string> = {
  abitur: 'Abiturprüfung',
  seminar: 'Seminar',
  abgabe: 'Abgabe',
};

export function istSonderTermin(t: Pick<Termin, 'typ'>): boolean {
  return !!t.typ && t.typ in SONDER_TYPEN;
}

/** Platzhalter-Fach, damit Seminar-Termine wie alle anderen angezeigt werden können */
function seminarFach(): Fach {
  return {
    id: SEMINAR_ID,
    name: 'Seminar',
    pruefungsfach: false,
    pflichtEinbringung: false,
    nurAllgemein: false,
    noten: { h1: [], h2: [] },
    hjFest: { h1: null, h2: null },
    pruefung: null,
    muendlichePruefung: false,
    pruefungMuendlich: null,
    pruefungErwartet: null,
    zielPunkte: null,
  };
}

/** Lokales Datum als YYYY-MM-DD (bewusst NICHT toISOString, das wäre UTC) */
export function lokalesDatum(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Prüft, ob ein String ein echtes Kalenderdatum im Format YYYY-MM-DD ist */
export function istGueltigesDatum(s: unknown): s is string {
  if (typeof s !== 'string') return false;
  const m = DATUM_RE.exec(s);
  if (!m) return false;
  const [j, mo, t] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(Date.UTC(j, mo - 1, t));
  return d.getUTCFullYear() === j && d.getUTCMonth() === mo - 1 && d.getUTCDate() === t;
}

/** Tag als fortlaufende Zahl (unabhängig von Zeitzone und Sommerzeit) */
function tagNummer(iso: string): number {
  const [j, m, t] = iso.split('-').map(Number);
  return Math.round(Date.UTC(j, m - 1, t) / 86_400_000);
}

/** Ganze Tage von `heute` bis `datum` (negativ = vorbei) */
export function tageBis(datum: string, heute: string): number {
  return tagNummer(datum) - tagNummer(heute);
}

/** „heute“, „morgen“, „in 5 Tagen“, „gestern“, „vor 3 Tagen“ */
export function countdownText(tage: number): string {
  if (tage === 0) return 'heute';
  if (tage === 1) return 'morgen';
  if (tage === 2) return 'übermorgen';
  if (tage === -1) return 'gestern';
  if (tage < 0) return `vor ${-tage} Tagen`;
  return `in ${tage} Tagen`;
}

/** Datum kurz auf Deutsch, z. B. „Mo, 21.12.“ */
export function formatTerminDatum(iso: string): string {
  if (!istGueltigesDatum(iso)) return iso;
  const [j, m, t] = iso.split('-').map(Number);
  const wt = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][new Date(j, m - 1, t).getDay()];
  return `${wt}, ${String(t).padStart(2, '0')}.${String(m).padStart(2, '0')}.`;
}

export const ART_LABEL: Record<LeistungsArt, string> = { schulaufgabe: 'Schulaufgabe', klein: 'Kleiner LN' };

export interface TerminInfo {
  termin: Termin;
  fach: Fach;
  tage: number;
}

function mitFach(daten: AppDaten, heute: string): TerminInfo[] {
  const faecher = new Map(daten.faecher.map((f) => [f.id, f]));
  faecher.set(SEMINAR_ID, seminarFach());
  const reihenfolge = new Map(daten.faecher.map((f, i) => [f.id, i]));
  reihenfolge.set(SEMINAR_ID, daten.faecher.length);
  return daten.termine
    .filter((t) => faecher.has(t.fachId))
    .map((t) => ({ termin: t, fach: faecher.get(t.fachId)!, tage: tageBis(t.datum, heute) }))
    .sort(
      (a, b) =>
        a.termin.datum.localeCompare(b.termin.datum) || reihenfolge.get(a.fach.id)! - reihenfolge.get(b.fach.id)!,
    );
}

/** Termine ab heute (inklusive), nach Datum sortiert */
export function anstehend(daten: AppDaten, heute: string): TerminInfo[] {
  return mitFach(daten, heute).filter((x) => x.tage >= 0);
}

/** Termine, deren Datum vorbei ist – dafür sollte wohl eine Note eingetragen werden (älteste zuerst) */
export function vergangeneOffene(daten: AppDaten, heute: string): TerminInfo[] {
  return mitFach(daten, heute).filter((x) => x.tage < 0);
}

/**
 * Ältester Termin (Datum ≤ heute) zu Fach, Halbjahr und Leistungsart – wird beim Eintragen einer Note
 * automatisch als erledigt entfernt.
 */
export function passenderTermin(
  termine: Termin[],
  fachId: string,
  hj: HalbjahrKey,
  art: LeistungsArt,
  heute: string,
  typ?: string,
): Termin | null {
  const kandidaten = termine
    .filter((t) => t.fachId === fachId && t.hj === hj && t.art === art && (!typ || !t.typ || t.typ === typ) && !istSonderTermin(t) && tageBis(t.datum, heute) <= 0)
    .sort((a, b) => a.datum.localeCompare(b.datum));
  return kandidaten[0] ?? null;
}

/** Was brauche ich in diesem Termin für mein Fachziel? null, wenn kein Ziel gesetzt oder Ergebnis festgesetzt ist. */
export function terminZiel(fach: Fach, termin: Termin, arten: Leistungstyp[] = []): (FachZiel & { ziel: number }) | null {
  if (istSonderTermin(termin) || fach.zielPunkte === null || fach.hjFest[termin.hj] !== null) return null;
  const gewicht = arten.find((a) => a.id === termin.typ)?.gewicht ?? 1;
  return { ...fachZiel(fach.noten[termin.hj], fach.zielPunkte, termin.art, gewicht), ziel: fach.zielPunkte };
}

export interface ZielStand {
  ziel: number;
  /** Aktuellstes Halbjahr mit Ergebnis */
  hj: HalbjahrKey | null;
  punkte: number | null;
  erreicht: boolean;
  /** Fehlende Punkte bis zum Ziel (0, wenn erreicht) */
  fehlt: number;
}

/** Stand des Fachziels bezogen auf das aktuellste Halbjahr mit Ergebnis; null ohne Ziel */
export function zielStand(fach: Fach): ZielStand | null {
  if (fach.zielPunkte === null) return null;
  for (const hj of [...HALBJAHRE].reverse()) {
    const p = halbjahrErgebnis(fach, hj).punkte;
    if (p !== null) {
      return { ziel: fach.zielPunkte, hj, punkte: p, erreicht: p >= fach.zielPunkte, fehlt: Math.max(0, fach.zielPunkte - p) };
    }
  }
  return { ziel: fach.zielPunkte, hj: null, punkte: null, erreicht: false, fehlt: fach.zielPunkte };
}

/** Kurztext für die Zielanzeige, z. B. „Ziel 11 · erreicht ✓“ oder „Ziel 11 · noch 2 P“ */
export function zielText(s: ZielStand): { text: string; status: 'erreicht' | 'offen' | 'leer' } {
  if (s.punkte === null) return { text: `Ziel ${s.ziel} · noch keine Noten`, status: 'leer' };
  if (s.erreicht) return { text: `Ziel ${s.ziel} · erreicht ✓`, status: 'erreicht' };
  return { text: `Ziel ${s.ziel} · noch ${s.fehlt} P`, status: 'offen' };
}

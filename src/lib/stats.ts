/** Statistik- und Szenario-Funktionen für die Auswertungen */
import { aktiveFaecher, berechneAbi, halbjahrAusNoten, halbjahrErgebnis, kleinSchnitt, pruefungsErgebnis, seminarPunkte } from './calc';
import type { AppDaten, Fach, LeistungsArt, Note } from './types';

export interface Kennzahlen {
  n: number;
  mittel: number | null;
  median: number | null;
  /** Standardabweichung (Population) */
  streuung: number | null;
  min: number | null;
  max: number | null;
}

export function kennzahlen(werte: number[]): Kennzahlen {
  const n = werte.length;
  if (n === 0) return { n, mittel: null, median: null, streuung: null, min: null, max: null };
  const s = [...werte].sort((a, b) => a - b);
  const mittel = s.reduce((a, b) => a + b, 0) / n;
  const median = n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
  const streuung = Math.sqrt(s.reduce((a, x) => a + (x - mittel) ** 2, 0) / n);
  return { n, mittel, median, streuung, min: s[0], max: s[n - 1] };
}

/** Häufigkeit jeder Punktzahl 0–15 */
export function verteilung(noten: Note[]): number[] {
  const v = Array.from({ length: 16 }, () => 0);
  for (const n of noten) v[Math.max(0, Math.min(15, Math.round(n.punkte)))]++;
  return v;
}

export function alleNoten(daten: AppDaten): (Note & { fach: Fach })[] {
  return aktiveFaecher(daten).flatMap((f) => [...f.noten.h1, ...f.noten.h2].map((n) => ({ ...n, fach: f })));
}

/** Ø der Schulaufgaben und (gewichteter) Ø der kleinen Leistungsnachweise */
export function saVsKlein(noten: Note[]): { sa: number | null; klein: number | null; anzahlSa: number; anzahlKlein: number } {
  const sa = noten.filter((n) => n.art === 'schulaufgabe');
  return {
    sa: sa.length ? sa.reduce((s, n) => s + n.punkte, 0) / sa.length : null,
    klein: kleinSchnitt(noten),
    anzahlSa: sa.length,
    anzahlKlein: noten.length - sa.length,
  };
}

/** Durchschnitt pro Monat (YYYY-MM), chronologisch; Noten ohne Datum werden ignoriert */
export function monatsSchnitt(noten: Note[]): { monat: string; schnitt: number; anzahl: number }[] {
  const m = new Map<string, number[]>();
  for (const n of noten) {
    if (!/^\d{4}-\d{2}/.test(n.datum)) continue;
    const k = n.datum.slice(0, 7);
    m.set(k, [...(m.get(k) ?? []), n.punkte]);
  }
  return [...m.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monat, w]) => ({ monat, schnitt: w.reduce((a, b) => a + b, 0) / w.length, anzahl: w.length }));
}

export interface FachTrend {
  fach: Fach;
  h1: number | null;
  h2: number | null;
  /** h2 − h1, wenn beide vorhanden */
  delta: number | null;
}

export function trends(daten: AppDaten): FachTrend[] {
  return aktiveFaecher(daten).map((f) => {
    const h1 = halbjahrErgebnis(f, 'h1').punkte;
    const h2 = halbjahrErgebnis(f, 'h2').punkte;
    return { fach: f, h1, h2, delta: h1 !== null && h2 !== null ? h2 - h1 : null };
  });
}

/** Welches Halbjahresergebnis ergibt sich für jede mögliche Punktzahl 0–15 der nächsten Leistung? */
export function fachSzenario(noten: Note[], art: LeistungsArt, gewicht = 1): number[] {
  return Array.from({ length: 16 }, (_, p) =>
    halbjahrAusNoten([...noten, { id: '_', art, punkte: p, gewicht: art === 'klein' ? gewicht : 1, titel: '', datum: '' }]).punkte ?? p,
  );
}

/** Anteil einer Schulaufgabe bzw. aller kleinen LN am Halbjahresergebnis */
export function anteile(noten: Note[]): { schulaufgaben: number; klein: number } {
  const sa = noten.filter((n) => n.art === 'schulaufgabe').length;
  const hatKlein = noten.some((n) => n.art === 'klein');
  const teile = sa + (hatKlein ? 1 : 0);
  if (teile === 0) return { schulaufgaben: 0, klein: 0 };
  return { schulaufgaben: sa / teile, klein: hatKlein ? 1 / teile : 0 };
}

/**
 * Abinote, wenn alle noch offenen Leistungen (fehlende Halbjahresergebnisse,
 * Prüfungen ohne Ergebnis, offene Zusatzleistungen) mit `p` Punkten ausfallen.
 * Erwartete Prüfungsergebnisse werden dabei durch `p` ersetzt.
 */
export function abiSzenario(daten: AppDaten, p: number): number | null {
  const d = structuredClone(daten);
  for (const f of aktiveFaecher(d)) {
    for (const hj of ['h1', 'h2'] as const) {
      if (halbjahrErgebnis(f, hj).punkte === null) f.hjFest[hj] = p;
    }
    if (f.pruefungsfach) {
      if (f.pruefung === null) f.pruefung = p;
      if (f.muendlichePruefung && f.pruefungMuendlich === null) f.pruefungMuendlich = p;
      f.pruefungErwartet = null;
    }
  }
  const e = d.einstellungen;
  if (seminarPunkte(e) === null) e.seminar.fest = p;
  const fs = e.fremdsprache;
  if (fs.h12_1 === null) fs.h12_1 = p;
  if (fs.h12_2 === null) fs.h12_2 = p;
  if (fs.ergaenzung === null) fs.ergaenzung = p;
  return berechneAbi(d).note;
}

/** Anzahl vorhandener vs. benötigter Ergebnisse (für Fortschrittsanzeigen) */
export function fortschritt(daten: AppDaten) {
  const faecher = aktiveFaecher(daten);
  let hj = 0;
  for (const f of faecher) for (const h of ['h1', 'h2'] as const) if (halbjahrErgebnis(f, h).punkte !== null) hj++;
  const pf = faecher.filter((f) => f.pruefungsfach);
  return {
    halbjahre: hj,
    halbjahreGesamt: faecher.length * 2,
    pruefungen: pf.filter((f) => pruefungsErgebnis(f) !== null).length,
    pruefungenGesamt: pf.length,
  };
}

export type HalbjahrKey = 'h1' | 'h2';

export const HALBJAHRE: HalbjahrKey[] = ['h1', 'h2'];
export const HALBJAHR_LABEL: Record<HalbjahrKey, string> = { h1: '13/1', h2: '13/2' };

/** Schulaufgabe = großer Leistungsnachweis, klein = Ex, Kurzarbeit, mündlich, Referat … */
export type LeistungsArt = 'schulaufgabe' | 'klein';

export interface Note {
  id: string;
  art: LeistungsArt;
  /** 0–15 Punkte */
  punkte: number;
  /** Gewicht innerhalb der kleinen Leistungsnachweise (z. B. 2 für eine Kurzarbeit). Bei Schulaufgaben immer 1. */
  gewicht: number;
  titel: string;
  /** ISO-Datum YYYY-MM-DD */
  datum: string;
}

export interface Fach {
  id: string;
  name: string;
  /** Fach der Abschlussprüfung (Deutsch, Englisch, Mathematik, Profilfach) */
  pruefungsfach: boolean;
  /** Halbjahresergebnisse dürfen nicht gestrichen werden */
  pflichtEinbringung: boolean;
  /** Fach zählt nur für die allgemeine Hochschulreife (2. Fremdsprache) */
  nurAllgemein: boolean;
  noten: Record<HalbjahrKey, Note[]>;
  /** Offiziell mitgeteiltes Halbjahresergebnis – überschreibt die Berechnung */
  hjFest: Record<HalbjahrKey, number | null>;
  /** Tatsächliches Ergebnis der Abschlussprüfung */
  pruefung: number | null;
  /** Erwartetes Prüfungsergebnis für die Prognose */
  pruefungErwartet: number | null;
}

export type Abschluss = 'allgemein' | 'fachgebunden';
export type Theme = 'system' | 'light' | 'dark';

export interface Zusatzleistung {
  aktiv: boolean;
  name: string;
  faktor: number;
  punkte: number | null;
}

export interface Einstellungen {
  abschluss: Abschluss;
  /** Anzahl einzubringender Halbjahresergebnisse (FOS 13: 16) */
  anzahlEinbringen: number;
  /** Höchstens so viele Halbjahresergebnisse pro Fach dürfen gestrichen werden */
  maxStreichenProFach: number;
  /** Wie oft ein Prüfungsergebnis in die Punktsumme eingeht (FOS 13: 2) */
  pruefungsFaktor: number;
  /** Optionale zusätzliche Leistung (z. B. Seminar), falls eure Schule sie einrechnet */
  zusatz: Zusatzleistung;
  /** Ergänzungsprüfung in der 2. Fremdsprache (nur allgemeine HSR), zählt mit pruefungsFaktor */
  ergaenzungspruefung: { aktiv: boolean; punkte: number | null };
  theme: Theme;
}

export interface AppDaten {
  version: 1;
  faecher: Fach[];
  einstellungen: Einstellungen;
}

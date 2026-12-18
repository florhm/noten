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
  /** Id der Leistungsart (z. B. 'ex', 'kurzarbeit'); fehlt bei alten Daten */
  typ?: string;
}

/** Einstellbare Leistungsart, z. B. „Kurzarbeit“ (klein, Gewicht 2) */
export interface Leistungstyp {
  id: string;
  name: string;
  art: LeistungsArt;
  /** Standardgewicht innerhalb der kleinen Leistungsnachweise */
  gewicht: number;
}

export interface Fach {
  id: string;
  name: string;
  /** Fach der Abschlussprüfung (Deutsch, Englisch, Mathematik, Profilfach) */
  pruefungsfach: boolean;
  /** Halbjahresergebnisse dürfen nicht gestrichen werden */
  pflichtEinbringung: boolean;
  /** Fach ist die 2. Fremdsprache (Sichtbarkeit/Pflicht hängen von den Einstellungen ab) */
  nurAllgemein: boolean;
  noten: Record<HalbjahrKey, Note[]>;
  /** Offiziell mitgeteiltes Halbjahresergebnis – überschreibt die Berechnung */
  hjFest: Record<HalbjahrKey, number | null>;
  /** Ergebnis der schriftlichen Abiturprüfung */
  pruefung: number | null;
  /** Es gibt zusätzlich eine mündliche Prüfung (Englisch immer, sonst auf Antrag, § 33 FOBOSO) */
  muendlichePruefung: boolean;
  /** Ergebnis der mündlichen Prüfung */
  pruefungMuendlich: number | null;
  /** Erwartetes Prüfungsergebnis für die Prognose */
  pruefungErwartet: number | null;
  /** Persönliches Ziel (Halbjahresergebnis in Punkten) für dieses Fach */
  zielPunkte: number | null;
}

/** Angekündigte, noch nicht benotete Leistung (Schulaufgabe, Ex, Referat …) */
export interface Termin {
  id: string;
  fachId: string;
  hj: HalbjahrKey;
  art: LeistungsArt;
  titel: string;
  /** Lokales Datum YYYY-MM-DD */
  datum: string;
  /** Id der Leistungsart */
  typ?: string;
}

export type Abschluss = 'allgemein' | 'fachgebunden';
export type Theme = 'system' | 'light' | 'dark';

/** Wie die Kenntnisse in der 2. Fremdsprache nachgewiesen werden (§ 38 Abs. 2 FOBOSO) */
export type FsNachweis = 'unterricht13' | 'fortgefuehrt12' | 'ergaenzungspruefung';

export interface Fremdsprache {
  nachweis: FsNachweis;
  /** 2. Fremdsprache wird in der 13 als Fach belegt */
  in13Belegt: boolean;
  /** Halbjahresergebnisse aus der 12 (nur bei fortgeführter 2. Fremdsprache) */
  h12_1: number | null;
  h12_2: number | null;
  /** Ergebnis der Ergänzungsprüfung */
  ergaenzung: number | null;
}

/** Seminar (§ 17 FOBOSO): (2·Seminarphase + 2·Seminararbeit + Prüfungsgespräch) / 5 */
export interface Seminar {
  phase: number | null;
  arbeit: number | null;
  gespraech: number | null;
  /** Offiziell mitgeteilte Seminarpunktzahl – überschreibt die Berechnung */
  fest: number | null;
}

export interface Einstellungen {
  abschluss: Abschluss;
  /** Fest nach FOBOSO: 16 Halbjahresergebnisse */
  anzahlEinbringen: number;
  /** Fest nach FOBOSO: höchstens 1 Streichung pro Fach */
  maxStreichenProFach: number;
  /** Fest nach FOBOSO: Prüfungen zählen doppelt */
  pruefungsFaktor: number;
  seminar: Seminar;
  fremdsprache: Fremdsprache;
  /** Einstellbare Leistungsarten (Ex, Kurzarbeit, Mündlich, Schulaufgabe …) */
  leistungsarten: Leistungstyp[];
  theme: Theme;
}

export interface AppDaten {
  version: 1;
  faecher: Fach[];
  /** Anstehende Leistungen */
  termine: Termin[];
  einstellungen: Einstellungen;
}

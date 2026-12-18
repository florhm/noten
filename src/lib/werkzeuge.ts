/**
 * Reine Hilfslogik für die Seite „Werkzeuge“ und die Backup-Erinnerung.
 * Keine React-Abhängigkeiten, damit alles direkt testbar ist.
 */
import { minPunktsummeFuerNote, noteAusPunkten } from './calc';

const EPS = 1e-9;

/* ---------- Punkte ↔ Note ---------- */

/** Noten mit Tendenz, Index = Punkte (0 → „6“, 15 → „1+“) */
export const NOTEN_MIT_TENDENZ = ['6', '5-', '5', '5+', '4-', '4', '4+', '3-', '3', '3+', '2-', '2', '2+', '1-', '1', '1+'] as const;

/** Klassische Note (z. B. „2+“, „2“, „2-“) → Punkte. Akzeptiert auch „−“ und Leerzeichen. Unbekannt → null. */
export function noteZuPunkte(note: string): number | null {
  const n = note.replace(/\s+/g, '').replace('−', '-').replace('–', '-');
  const i = NOTEN_MIT_TENDENZ.indexOf(n as (typeof NOTEN_MIT_TENDENZ)[number]);
  if (i >= 0) return i;
  if (n === '6+' || n === '6-') return 0;
  return null;
}

/** Notenbereich ohne Tendenz, z. B. Note 2 → 10–12 Punkte */
export function punkteBereichFuerNote(note: number): [number, number] | null {
  if (!Number.isInteger(note) || note < 1 || note > 6) return null;
  if (note === 6) return [0, 0];
  const mitte = 17 - 3 * note; // 1 → 14, 2 → 11, … 5 → 2
  return [mitte - 1, mitte + 1];
}

/* ---------- Notenschlüssel (Prozent → Punkte) ---------- */

/**
 * Ein Notenschlüssel: Index = Punkte, Wert = Mindestprozent für diese Punktzahl.
 * Index 0 ist immer 0 % (alles darunter).
 */
export type Notenschluessel = number[];

/** Häufig verwendeter Schlüssel – jede Schule kann einen eigenen haben. */
export const STANDARD_SCHLUESSEL: Notenschluessel = [0, 20, 27, 33, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95];

export const SCHLUESSEL_KEY = 'notenrechner.notenschluessel';

export function prozentAusBE(erreicht: number, maximal: number): number | null {
  if (!Number.isFinite(erreicht) || !Number.isFinite(maximal) || maximal <= 0 || erreicht < 0) return null;
  return (erreicht / maximal) * 100;
}

/** Höchste Punktzahl, deren Mindestprozent erreicht ist (> 100 % → 15, < 0 → 0) */
export function punkteAusProzent(prozent: number, schluessel: Notenschluessel = STANDARD_SCHLUESSEL): number {
  if (!Number.isFinite(prozent)) return 0;
  for (let p = 15; p >= 1; p--) {
    if (prozent + EPS >= schluessel[p]) return p;
  }
  return 0;
}

export function punkteAusBE(erreicht: number, maximal: number, schluessel: Notenschluessel = STANDARD_SCHLUESSEL): number | null {
  const pr = prozentAusBE(erreicht, maximal);
  return pr === null ? null : punkteAusProzent(pr, schluessel);
}

/** Auf halbe BE nach oben runden (z. B. 47,2 → 47,5; 48 → 48) */
export function aufHalbeBEAufrunden(x: number): number {
  return Math.max(0, Math.ceil(x * 2 - EPS) / 2) + 0;
}

export interface BEGrenze {
  punkte: number;
  prozent: number;
  /** Mindest-BE (auf halbe BE aufgerundet) */
  minBE: number;
}

/** BE-Grenzen für eine Maximalpunktzahl, von 15 nach 0 absteigend */
export function beGrenzen(maximal: number, schluessel: Notenschluessel = STANDARD_SCHLUESSEL): BEGrenze[] {
  if (!Number.isFinite(maximal) || maximal <= 0) return [];
  const liste: BEGrenze[] = [];
  for (let p = 15; p >= 0; p--) {
    const prozent = p === 0 ? 0 : schluessel[p];
    liste.push({ punkte: p, prozent, minBE: Math.min(maximal, aufHalbeBEAufrunden((maximal * prozent) / 100)) });
  }
  return liste;
}

/** Prüft einen (z. B. aus dem Speicher geladenen) Schlüssel; liefert null, wenn er unbrauchbar ist */
export function normalisiereSchluessel(x: unknown): Notenschluessel | null {
  if (!Array.isArray(x) || x.length !== 16) return null;
  if (!x.every((v) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100)) return null;
  const s = [...x] as number[];
  s[0] = 0;
  return s;
}

/** Hinweise, wenn die Grenzen nicht von 15 nach 1 fallen */
export function schluesselFehler(s: Notenschluessel): string[] {
  const fehler: string[] = [];
  for (let p = 2; p <= 15; p++) {
    if (s[p] < s[p - 1]) fehler.push(`${p} Punkte (${s[p]} %) liegt unter ${p - 1} Punkten (${s[p - 1]} %).`);
  }
  return fehler;
}

export function ladeSchluessel(): Notenschluessel {
  try {
    const raw = localStorage.getItem(SCHLUESSEL_KEY);
    if (raw) {
      const s = normalisiereSchluessel(JSON.parse(raw));
      if (s) return s;
    }
  } catch {
    // ignorieren
  }
  return [...STANDARD_SCHLUESSEL];
}

export function speichereSchluessel(s: Notenschluessel | null): void {
  try {
    if (s === null) localStorage.removeItem(SCHLUESSEL_KEY);
    else localStorage.setItem(SCHLUESSEL_KEY, JSON.stringify(s));
  } catch {
    // ignorieren
  }
}

/* ---------- Punkteschnitt → Abinote ---------- */

/** Abinote aus einem Punkteschnitt (0–15) nach Anlage 4 FOBOSO: E = Schnitt · n, M = 15 · n (hier n = 100) */
export function abinoteAusSchnitt(schnitt: number): { roh: number; note: number } | null {
  if (!Number.isFinite(schnitt) || schnitt < 0 || schnitt > 15) return null;
  // Schnitt auf 2 Nachkommastellen; E und M ganzzahlig, damit keine Gleitkommafehler an den Grenzen entstehen
  const E = Math.round(schnitt * 100);
  return noteAusPunkten(E, 1500);
}

export interface AbiSchwelle {
  note: number;
  /** Mindest-Punktsumme bei der Maximalsumme M */
  minE: number;
  /** entsprechender Punkteschnitt (minE / M · 15) */
  schnitt: number;
}

export const SCHWELLEN_NOTEN = [1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0];

export function abiSchwellen(M: number, noten: number[] = SCHWELLEN_NOTEN): AbiSchwelle[] {
  if (!(M > 0)) return [];
  return noten.map((note) => {
    const minE = Math.max(0, minPunktsummeFuerNote(note, M));
    return { note, minE, schnitt: (minE / M) * 15 };
  });
}

/* ---------- Backup-Erinnerung ---------- */

export const LETZTER_EXPORT_KEY = 'notenrechner.letzterExport';
export const BACKUP_SPAETER_KEY = 'notenrechner.backupSpaeter';

const TAG_MS = 24 * 60 * 60 * 1000;
export const BACKUP_INTERVALL_TAGE = 14;
export const BACKUP_SPAETER_TAGE = 3;
export const BACKUP_MIN_NOTEN = 5;

export function leseZeitstempel(key: string): number | null {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

export function setzeZeitstempel(key: string, ts: number = Date.now()): void {
  try {
    localStorage.setItem(key, String(ts));
  } catch {
    // ignorieren
  }
}

/** Ganze vergangene Tage zwischen ts und jetzt (nie negativ) */
export function tageSeit(ts: number, jetzt: number): number {
  return Math.max(0, Math.floor((jetzt - ts) / TAG_MS));
}

export function zeigeBackupBanner(o: {
  anzahlNoten: number;
  letzterExport: number | null;
  spaeter: number | null;
  jetzt: number;
}): boolean {
  if (o.anzahlNoten < BACKUP_MIN_NOTEN) return false;
  // „Später“ gilt 3 Tage (ein Zeitstempel in der Zukunft gilt als ungültig)
  if (o.spaeter !== null && o.spaeter <= o.jetzt && o.jetzt - o.spaeter < BACKUP_SPAETER_TAGE * TAG_MS) return false;
  if (o.letzterExport === null || o.letzterExport > o.jetzt) return true;
  return o.jetzt - o.letzterExport > BACKUP_INTERVALL_TAGE * TAG_MS;
}

export function backupText(letzterExport: number | null, jetzt: number): string {
  if (letzterExport === null || letzterExport > jetzt) return 'noch nie';
  const t = tageSeit(letzterExport, jetzt);
  if (t === 0) return 'heute';
  return t === 1 ? 'vor 1 Tag' : `vor ${t} Tagen`;
}

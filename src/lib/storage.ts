import { neueId, standardDaten, standardEinstellungen, standardLeistungsarten, typName } from './defaults';
import { istGueltigesDatum, SEMINAR_ID } from './termine';
import type { AppDaten, Einstellungen, Fach, HalbjahrKey, Leistungstyp, Note, Termin } from './types';

export const STORAGE_KEY = 'notenrechner.v1';

function istZahl(x: unknown): x is number {
  return typeof x === 'number' && Number.isFinite(x);
}

function punkteOderNull(x: unknown): number | null {
  return istZahl(x) && x >= 0 && x <= 15 ? Math.round(x) : null;
}

function normNote(x: unknown): Note | null {
  if (!x || typeof x !== 'object') return null;
  const n = x as Record<string, unknown>;
  const punkte = punkteOderNull(n.punkte);
  if (punkte === null) return null;
  const art = n.art === 'schulaufgabe' ? 'schulaufgabe' : 'klein';
  return {
    id: typeof n.id === 'string' ? n.id : neueId(),
    art,
    punkte,
    gewicht: art === 'klein' && istZahl(n.gewicht) && n.gewicht > 0 ? n.gewicht : 1,
    titel: typeof n.titel === 'string' ? n.titel : '',
    datum: typeof n.datum === 'string' ? n.datum : '',
    ...(typeof n.typ === 'string' && n.typ ? { typ: n.typ.slice(0, 60) } : {}),
  };
}

function normFach(x: unknown): Fach | null {
  if (!x || typeof x !== 'object') return null;
  const f = x as Record<string, unknown>;
  if (typeof f.name !== 'string') return null;
  const noten = (f.noten ?? {}) as Record<string, unknown>;
  const fest = (f.hjFest ?? {}) as Record<string, unknown>;
  const normListe = (hj: HalbjahrKey) =>
    Array.isArray(noten[hj]) ? (noten[hj] as unknown[]).map(normNote).filter((n): n is Note => n !== null) : [];
  return {
    id: typeof f.id === 'string' ? f.id : neueId(),
    name: f.name,
    pruefungsfach: f.pruefungsfach === true,
    pflichtEinbringung: f.pflichtEinbringung === true,
    nurAllgemein: f.nurAllgemein === true,
    noten: { h1: normListe('h1'), h2: normListe('h2') },
    hjFest: { h1: punkteOderNull(fest.h1), h2: punkteOderNull(fest.h2) },
    pruefung: punkteOderNull(f.pruefung),
    // Ältere Daten: Englisch hat immer eine mündliche Prüfung (§ 33 Abs. 1 FOBOSO)
    muendlichePruefung:
      typeof f.muendlichePruefung === 'boolean' ? f.muendlichePruefung : f.pruefungsfach === true && f.name.trim().toLowerCase() === 'englisch',
    pruefungMuendlich: punkteOderNull(f.pruefungMuendlich),
    pruefungErwartet: punkteOderNull(f.pruefungErwartet),
    zielPunkte: punkteOderNull(f.zielPunkte),
  };
}

function normTermin(x: unknown, fachIds: Set<string>): Termin | null {
  if (!x || typeof x !== 'object') return null;
  const t = x as Record<string, unknown>;
  if (typeof t.fachId !== 'string' || (!fachIds.has(t.fachId) && t.fachId !== SEMINAR_ID)) return null;
  if (t.hj !== 'h1' && t.hj !== 'h2') return null;
  if (t.art !== 'schulaufgabe' && t.art !== 'klein') return null;
  if (!istGueltigesDatum(t.datum)) return null;
  return {
    id: typeof t.id === 'string' && t.id ? t.id : neueId(),
    fachId: t.fachId,
    hj: t.hj,
    art: t.art,
    titel: typeof t.titel === 'string' ? t.titel.slice(0, 200) : '',
    datum: t.datum,
    ...(typeof t.typ === 'string' && t.typ ? { typ: t.typ.slice(0, 60) } : {}),
  };
}

function normLeistungsarten(x: unknown): Leistungstyp[] {
  const d = standardLeistungsarten();
  if (!Array.isArray(x)) return d;
  const liste: Leistungstyp[] = [];
  for (const y of x) {
    if (!y || typeof y !== 'object') continue;
    const t = y as Record<string, unknown>;
    if (typeof t.name !== 'string' || !t.name.trim()) continue;
    const art = t.art === 'schulaufgabe' ? 'schulaufgabe' : 'klein';
    liste.push({
      id: typeof t.id === 'string' && t.id ? t.id : neueId(),
      name: t.name.slice(0, 40),
      art,
      gewicht: art === 'klein' && istZahl(t.gewicht) && t.gewicht > 0 ? t.gewicht : 1,
    });
  }
  return liste.length ? liste : d;
}

function normEinstellungen(x: unknown): Einstellungen {
  const d = standardEinstellungen();
  if (!x || typeof x !== 'object') return d;
  const e = x as Record<string, unknown>;
  const sem = (e.seminar ?? {}) as Record<string, unknown>;
  const fs = (e.fremdsprache ?? null) as Record<string, unknown> | null;
  // Migration älterer Versionen: „zusatz“ (Seminar) und „ergaenzungspruefung“
  const altZusatz = (e.zusatz ?? {}) as Record<string, unknown>;
  const altEp = (e.ergaenzungspruefung ?? {}) as Record<string, unknown>;
  const nachweis =
    fs && (fs.nachweis === 'unterricht13' || fs.nachweis === 'fortgefuehrt12' || fs.nachweis === 'ergaenzungspruefung')
      ? fs.nachweis
      : altEp.aktiv === true
        ? 'ergaenzungspruefung'
        : d.fremdsprache.nachweis;
  return {
    abschluss: e.abschluss === 'fachgebunden' ? 'fachgebunden' : 'allgemein',
    // Diese drei Werte legt die FOBOSO fest (§ 35 Abs. 4 und 7)
    anzahlEinbringen: d.anzahlEinbringen,
    maxStreichenProFach: d.maxStreichenProFach,
    pruefungsFaktor: d.pruefungsFaktor,
    seminar: {
      phase: punkteOderNull(sem.phase),
      arbeit: punkteOderNull(sem.arbeit),
      gespraech: punkteOderNull(sem.gespraech),
      fest: punkteOderNull(sem.fest) ?? (altZusatz.aktiv === true ? punkteOderNull(altZusatz.punkte) : null),
    },
    fremdsprache: {
      nachweis,
      in13Belegt: fs && typeof fs.in13Belegt === 'boolean' ? fs.in13Belegt : d.fremdsprache.in13Belegt,
      h12_1: fs ? punkteOderNull(fs.h12_1) : null,
      h12_2: fs ? punkteOderNull(fs.h12_2) : null,
      ergaenzung: fs ? punkteOderNull(fs.ergaenzung) : punkteOderNull(altEp.punkte),
    },
    leistungsarten: normLeistungsarten(e.leistungsarten),
    theme: e.theme === 'light' || e.theme === 'dark' ? e.theme : 'system',
  };
}

/** Prüft und repariert beliebige (z. B. importierte) Daten. Wirft bei völlig unbrauchbaren Daten. */
export function normalisiereDaten(x: unknown): AppDaten {
  if (!x || typeof x !== 'object') throw new Error('Die Datei enthält keine gültigen Notendaten.');
  const d = x as Record<string, unknown>;
  if (!Array.isArray(d.faecher)) throw new Error('Die Datei enthält keine Fächerliste.');
  const faecher = d.faecher.map(normFach).filter((f): f is Fach => f !== null);
  const fachIds = new Set(faecher.map((f) => f.id));
  // Ältere Daten haben noch keine Termine; Termine zu gelöschten Fächern fallen weg
  const termine = Array.isArray(d.termine)
    ? d.termine.map((t) => normTermin(t, fachIds)).filter((t): t is Termin => t !== null)
    : [];
  return {
    version: 1,
    faecher,
    termine,
    einstellungen: normEinstellungen(d.einstellungen),
  };
}

export function ladeDaten(): AppDaten {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return normalisiereDaten(JSON.parse(raw));
  } catch {
    // kaputte Daten → mit Vorlage starten
  }
  return standardDaten();
}

export function speichereDaten(d: AppDaten): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(d));
  } catch {
    // Speicher voll oder deaktiviert – ignorieren
  }
}

export function exportiereJson(d: AppDaten): string {
  return JSON.stringify({ ...d, exportiertAm: new Date().toISOString(), app: 'notenrechner-fos13' }, null, 2);
}

export function exportiereCsv(d: AppDaten): string {
  const zeilen = [['Fach', 'Halbjahr', 'Art', 'Titel', 'Datum', 'Punkte', 'Gewicht']];
  for (const f of d.faecher) {
    for (const hj of ['h1', 'h2'] as HalbjahrKey[]) {
      for (const n of f.noten[hj]) {
        zeilen.push([
          f.name,
          hj === 'h1' ? '13/1' : '13/2',
          typName(n, d.einstellungen.leistungsarten),
          n.titel,
          n.datum,
          String(n.punkte),
          String(n.gewicht).replace('.', ','),
        ]);
      }
    }
  }
  // Zellen, die mit = + - @ beginnen, würde Excel als Formel ausführen → mit ' entschärfen
  const zelle = (c: string) => (/^[=+\-@\t\r]/.test(c) ? `'${c}` : c);
  return zeilen.map((z) => z.map((c) => `"${zelle(c).replace(/"/g, '""')}"`).join(';')).join('\r\n');
}

import { neueId, standardDaten, standardEinstellungen } from './defaults';
import type { AppDaten, Einstellungen, Fach, HalbjahrKey, Note } from './types';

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
    pruefungErwartet: punkteOderNull(f.pruefungErwartet),
  };
}

function normEinstellungen(x: unknown): Einstellungen {
  const d = standardEinstellungen();
  if (!x || typeof x !== 'object') return d;
  const e = x as Record<string, unknown>;
  const z = (e.zusatz ?? {}) as Record<string, unknown>;
  const ep = (e.ergaenzungspruefung ?? {}) as Record<string, unknown>;
  return {
    abschluss: e.abschluss === 'fachgebunden' ? 'fachgebunden' : 'allgemein',
    anzahlEinbringen: istZahl(e.anzahlEinbringen) && e.anzahlEinbringen > 0 ? Math.round(e.anzahlEinbringen) : d.anzahlEinbringen,
    maxStreichenProFach:
      istZahl(e.maxStreichenProFach) && e.maxStreichenProFach >= 0 ? Math.round(e.maxStreichenProFach) : d.maxStreichenProFach,
    pruefungsFaktor: istZahl(e.pruefungsFaktor) && e.pruefungsFaktor > 0 ? e.pruefungsFaktor : d.pruefungsFaktor,
    zusatz: {
      aktiv: z.aktiv === true,
      name: typeof z.name === 'string' && z.name ? z.name : d.zusatz.name,
      faktor: istZahl(z.faktor) && z.faktor > 0 ? z.faktor : d.zusatz.faktor,
      punkte: punkteOderNull(z.punkte),
    },
    ergaenzungspruefung: { aktiv: ep.aktiv === true, punkte: punkteOderNull(ep.punkte) },
    theme: e.theme === 'light' || e.theme === 'dark' ? e.theme : 'system',
  };
}

/** Prüft und repariert beliebige (z. B. importierte) Daten. Wirft bei völlig unbrauchbaren Daten. */
export function normalisiereDaten(x: unknown): AppDaten {
  if (!x || typeof x !== 'object') throw new Error('Die Datei enthält keine gültigen Notendaten.');
  const d = x as Record<string, unknown>;
  if (!Array.isArray(d.faecher)) throw new Error('Die Datei enthält keine Fächerliste.');
  return {
    version: 1,
    faecher: d.faecher.map(normFach).filter((f): f is Fach => f !== null),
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
          n.art === 'schulaufgabe' ? 'Schulaufgabe' : 'Kleiner LN',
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

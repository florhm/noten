import { lokalesDatum, SONDER_TYPEN } from './termine';
import type { AppDaten, Einstellungen, Fach, Leistungstyp, Note, Termin } from './types';

export function neueId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function neuesFach(name: string, opts: Partial<Fach> = {}): Fach {
  return {
    id: neueId(),
    name,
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
    ...opts,
  };
}

/**
 * Vorlage: FOS 13, Ausbildungsrichtung Technik (Stundentafel Anlage 1 FOBOSO).
 * Schulaufgaben gibt es laut Anlage 3 nur in Deutsch, Englisch, Mathematik, Physik und der 2. Fremdsprache.
 */
export function standardFaecher(): Fach[] {
  return [
    neuesFach('Deutsch', { pruefungsfach: true }),
    neuesFach('Englisch', { pruefungsfach: true, muendlichePruefung: true }),
    neuesFach('Mathematik', { pruefungsfach: true }),
    neuesFach('Physik', { pruefungsfach: true }),
    neuesFach('KIT – Künstliche Intelligenz, Informatik und Technologie'),
    neuesFach('Chemie'),
    neuesFach('Geschichte/Politik und Gesellschaft'),
    neuesFach('Religionslehre/Ethik'),
    neuesFach('2. Fremdsprache', { nurAllgemein: true }),
  ];
}

/** Leistungsarten mit Standardgewicht innerhalb der kleinen Leistungsnachweise */
export function standardLeistungsarten(): Leistungstyp[] {
  return [
    { id: 'schulaufgabe', name: 'Schulaufgabe', art: 'schulaufgabe', gewicht: 1 },
    { id: 'ex', name: 'Ex', art: 'klein', gewicht: 1 },
    { id: 'kurzarbeit', name: 'Kurzarbeit', art: 'klein', gewicht: 2 },
    { id: 'muendlich', name: 'Mündlich', art: 'klein', gewicht: 1 },
  ];
}

export function standardEinstellungen(): Einstellungen {
  return {
    abschluss: 'allgemein',
    anzahlEinbringen: 16,
    maxStreichenProFach: 1,
    pruefungsFaktor: 2,
    seminar: { phase: null, arbeit: null, gespraech: null, fest: null },
    fremdsprache: { nachweis: 'fortgefuehrt12', in13Belegt: true, h12_1: null, h12_2: null, ergaenzung: null },
    leistungsarten: standardLeistungsarten(),
    theme: 'system',
  };
}

export function standardDaten(): AppDaten {
  return { version: 1, faecher: standardFaecher(), termine: [], einstellungen: standardEinstellungen() };
}

/** Name der Leistungsart einer Note (mit Rückfall für alte Daten ohne Typ) */
export function typName(n: Pick<Note, 'typ' | 'art'>, arten: Leistungstyp[]): string {
  const t = arten.find((a) => a.id === n.typ);
  if (t) return t.name;
  if (n.typ && SONDER_TYPEN[n.typ]) return SONDER_TYPEN[n.typ];
  return n.art === 'schulaufgabe' ? 'Schulaufgabe' : 'Kleiner LN';
}

/** Beispieldaten zum Ausprobieren (fiktiv) */
export function beispielDaten(): AppDaten {
  const d = standardDaten();
  // [Ex, Kurzarbeit, Mündlich, Schulaufgabe] je Halbjahr
  const werte: Record<string, [number[], number[]]> = {
    Deutsch: [[8, 9, 10, 7], [9, 10, 11, 9]],
    Englisch: [[11, 10, 12, 10], [12, 11, 13, 12]],
    Mathematik: [[13, 12, 14, 11], [14, 13, 13, 14]],
    Physik: [[9, 10, 9, 8], [11, 10, 12, 10]],
    Chemie: [[6, 7, 8, 5], [7, 6, 9, 7]],
    'KIT – Künstliche Intelligenz, Informatik und Technologie': [[14, 13, 15, 13], [13, 14, 14, 15]],
    'Geschichte/Politik und Gesellschaft': [[9, 8, 10, 9], [10, 9, 10, 10]],
    'Religionslehre/Ethik': [[12, 13, 12, 12], [13, 12, 14, 13]],
    '2. Fremdsprache': [[5, 6, 7, 4], [6, 5, 7, 6]],
  };
  const mitSchulaufgabe = new Set(['Deutsch', 'Englisch', 'Mathematik', 'Physik', '2. Fremdsprache']);
  const datum = (hj: 'h1' | 'h2', i: number, k: number) => {
    const monate = hj === 'h1' ? ['09', '10', '11', '12'] : ['02', '03', '04', '05'];
    const jahr = hj === 'h1' ? '2026' : '2027';
    return `${jahr}-${monate[k]}-${String(3 + i * 2).padStart(2, '0')}`;
  };
  d.faecher.forEach((f, i) => {
    const w = werte[f.name];
    if (!w) return;
    (['h1', 'h2'] as const).forEach((hj, h) => {
      const [ex, ka, mdl, sa] = w[h];
      const liste: Note[] = [
        { id: neueId(), art: 'klein', typ: 'ex', punkte: ex, gewicht: 1, titel: '', datum: datum(hj, i, 0) },
        { id: neueId(), art: 'klein', typ: 'kurzarbeit', punkte: ka, gewicht: 2, titel: '', datum: datum(hj, i, 1) },
        { id: neueId(), art: 'klein', typ: 'muendlich', punkte: mdl, gewicht: 1, titel: 'Abfrage', datum: datum(hj, i, 2) },
      ];
      if (mitSchulaufgabe.has(f.name))
        liste.push({ id: neueId(), art: 'schulaufgabe', typ: 'schulaufgabe', punkte: sa, gewicht: 1, titel: '', datum: datum(hj, i, 3) });
      f.noten[hj] = liste;
    });
  });
  const pr: Record<string, number> = { Deutsch: 9, Englisch: 12, Mathematik: 13 };
  for (const f of d.faecher) if (f.name in pr) f.pruefungErwartet = pr[f.name];
  const ziele: Record<string, number> = { Deutsch: 10, Mathematik: 13, Physik: 11, Chemie: 8 };
  for (const f of d.faecher) if (f.name in ziele) f.zielPunkte = ziele[f.name];
  d.einstellungen.fremdsprache.h12_1 = 7;
  d.einstellungen.fremdsprache.h12_2 = 8;
  d.einstellungen.seminar = { phase: 11, arbeit: 12, gespraech: 10, fest: null };

  // Anstehende Leistungen relativ zu heute
  const id = (name: string) => d.faecher.find((f) => f.name === name)?.id ?? '';
  const inTagen = (n: number) => {
    const t = new Date();
    t.setDate(t.getDate() + n);
    return lokalesDatum(t);
  };
  const termine: Omit<Termin, 'id'>[] = [
    { fachId: id('Mathematik'), hj: 'h2', art: 'klein', typ: 'ex', titel: 'Ex Integralrechnung', datum: inTagen(2) },
    { fachId: id('Physik'), hj: 'h2', art: 'schulaufgabe', typ: 'schulaufgabe', titel: '1. Schulaufgabe', datum: inTagen(6) },
    { fachId: id('Deutsch'), hj: 'h2', art: 'klein', typ: 'muendlich', titel: 'Referat', datum: inTagen(11) },
    { fachId: id('Chemie'), hj: 'h2', art: 'klein', typ: 'kurzarbeit', titel: 'Kurzarbeit', datum: inTagen(19) },
  ];
  d.termine = termine.map((t) => ({ ...t, id: neueId() }));
  return d;
}

import type { AppDaten, Einstellungen, Fach } from './types';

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
    pruefungErwartet: null,
    ...opts,
  };
}

/** Vorlage: FOS 13, Ausbildungsrichtung Technik (alle Fächer lassen sich umbenennen/löschen) */
export function standardFaecher(): Fach[] {
  return [
    neuesFach('Deutsch', { pruefungsfach: true }),
    neuesFach('Englisch', { pruefungsfach: true }),
    neuesFach('Mathematik', { pruefungsfach: true }),
    neuesFach('Physik', { pruefungsfach: true }),
    neuesFach('Chemie'),
    neuesFach('Technologie/Informatik'),
    neuesFach('Geschichte/Sozialkunde'),
    neuesFach('Religionslehre/Ethik'),
    neuesFach('2. Fremdsprache', { nurAllgemein: true }),
  ];
}

export function standardEinstellungen(): Einstellungen {
  return {
    abschluss: 'allgemein',
    anzahlEinbringen: 16,
    maxStreichenProFach: 1,
    pruefungsFaktor: 2,
    zusatz: { aktiv: false, name: 'Seminar / Fachreferat', faktor: 2, punkte: null },
    ergaenzungspruefung: { aktiv: false, punkte: null },
    theme: 'system',
  };
}

export function standardDaten(): AppDaten {
  return { version: 1, faecher: standardFaecher(), einstellungen: standardEinstellungen() };
}

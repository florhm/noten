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

/** Beispieldaten zum Ausprobieren (fiktiv) */
export function beispielDaten(): AppDaten {
  const d = standardDaten();
  // [Ex, Kurzarbeit (Gewicht 2), mündlich, Schulaufgabe] je Halbjahr
  const werte: Record<string, [number[], number[]]> = {
    Deutsch: [[8, 9, 10, 7], [9, 10, 11, 9]],
    Englisch: [[11, 10, 12, 10], [12, 11, 13, 12]],
    Mathematik: [[13, 12, 14, 11], [14, 13, 13, 14]],
    Physik: [[9, 10, 9, 8], [11, 10, 12, 10]],
    Chemie: [[6, 7, 8, 5], [7, 6, 9, 7]],
    'Technologie/Informatik': [[14, 13, 15, 13], [13, 14, 14, 15]],
    'Geschichte/Sozialkunde': [[9, 8, 10, 9], [10, 9, 10, 10]],
    'Religionslehre/Ethik': [[12, 13, 12, 12], [13, 12, 14, 13]],
    '2. Fremdsprache': [[5, 6, 7, 4], [6, 5, 7, 6]],
  };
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
      f.noten[hj] = [
        { id: neueId(), art: 'klein', punkte: ex, gewicht: 1, titel: 'Stegreifaufgabe', datum: datum(hj, i, 0) },
        { id: neueId(), art: 'klein', punkte: ka, gewicht: 2, titel: 'Kurzarbeit', datum: datum(hj, i, 1) },
        { id: neueId(), art: 'klein', punkte: mdl, gewicht: 1, titel: 'Mündlich', datum: datum(hj, i, 2) },
        { id: neueId(), art: 'schulaufgabe', punkte: sa, gewicht: 1, titel: 'Schulaufgabe', datum: datum(hj, i, 3) },
      ];
    });
  });
  const pr: Record<string, number> = { Deutsch: 9, Englisch: 12, Mathematik: 13 };
  for (const f of d.faecher) if (f.name in pr) f.pruefungErwartet = pr[f.name];
  return d;
}

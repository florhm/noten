import { describe, expect, it } from 'vitest';
import { standardDaten } from './defaults';
import { exportiereCsv, exportiereJson, normalisiereDaten } from './storage';

describe('Import/Export', () => {
  it('JSON-Export lässt sich wieder importieren', () => {
    const d = standardDaten();
    d.faecher[0].noten.h1.push({ id: 'x', art: 'schulaufgabe', punkte: 12, gewicht: 1, titel: '1. SA', datum: '2026-10-01' });
    const zurueck = normalisiereDaten(JSON.parse(exportiereJson(d)));
    expect(zurueck.faecher).toHaveLength(d.faecher.length);
    expect(zurueck.faecher[0].noten.h1[0].punkte).toBe(12);
    expect(zurueck.einstellungen).toEqual(d.einstellungen);
  });
  it('verwirft ungültige Werte', () => {
    const d = normalisiereDaten({
      faecher: [{ name: 'X', noten: { h1: [{ punkte: 99 }, { punkte: 7, art: 'klein', gewicht: -1 }] }, pruefung: 'abc' }],
    });
    expect(d.faecher[0].noten.h1).toHaveLength(1);
    expect(d.faecher[0].noten.h1[0].gewicht).toBe(1);
    expect(d.faecher[0].pruefung).toBeNull();
  });
  it('wirft bei Unsinn', () => {
    expect(() => normalisiereDaten('hallo')).toThrow();
    expect(() => normalisiereDaten({})).toThrow();
  });
  it('CSV escaped Anführungszeichen', () => {
    const d = standardDaten();
    d.faecher[0].noten.h2.push({ id: 'y', art: 'klein', punkte: 9, gewicht: 0.5, titel: 'Ex "Lyrik"', datum: '' });
    const csv = exportiereCsv(d);
    expect(csv).toContain('"Ex ""Lyrik"""');
    expect(csv).toContain('"0,5"');
  });
  it('CSV entschärft Formeln', () => {
    const d = standardDaten();
    d.faecher[0].noten.h1.push({ id: 'z', art: 'klein', punkte: 9, gewicht: 1, titel: '=HYPERLINK("x")', datum: '' });
    d.faecher[1].name = '+Englisch';
    d.faecher[1].noten.h1.push({ id: 'w', art: 'schulaufgabe', punkte: 10, gewicht: 1, titel: 'SA', datum: '' });
    const csv = exportiereCsv(d);
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(csv).toContain(`"'+Englisch"`);
  });
});

describe('Termine und Fachziele', () => {
  it('alte Daten ohne Termine und Ziel werden akzeptiert', () => {
    const d = normalisiereDaten({ faecher: [{ id: 'a', name: 'Mathe' }] });
    expect(d.termine).toEqual([]);
    expect(d.faecher[0].zielPunkte).toBeNull();
  });
  it('übernimmt gültige Termine und Ziele', () => {
    const d = standardDaten();
    d.faecher[0].zielPunkte = 11;
    d.termine.push({ id: 't1', fachId: d.faecher[0].id, hj: 'h2', art: 'schulaufgabe', titel: '1. SA', datum: '2027-02-10' });
    const zurueck = normalisiereDaten(JSON.parse(exportiereJson(d)));
    expect(zurueck.faecher[0].zielPunkte).toBe(11);
    expect(zurueck.termine).toEqual(d.termine);
  });
  it('verwirft ungültige Termine und Termine zu gelöschten Fächern', () => {
    const t = { id: 'x', fachId: 'a', hj: 'h1', art: 'klein', titel: 'Ex', datum: '2026-12-20' };
    const d = normalisiereDaten({
      faecher: [{ id: 'a', name: 'Mathe', zielPunkte: 99 }],
      termine: [
        t,
        { ...t, fachId: 'weg' },
        { ...t, hj: 'h3' },
        { ...t, art: 'muendlich' },
        { ...t, datum: '2026-02-30' },
        { ...t, datum: '20.12.2026' },
        null,
        'Unsinn',
      ],
    });
    expect(d.termine).toEqual([t]);
    expect(d.faecher[0].zielPunkte).toBeNull();
  });
});

describe('Migration alter Daten', () => {
  it('übernimmt Zusatzleistung als Seminar und Ergänzungsprüfung', () => {
    const alt = {
      version: 1,
      faecher: [{ id: 'e', name: 'Englisch', pruefungsfach: true, pruefung: 9, noten: { h1: [{ id: 'n', art: 'klein', punkte: 10, gewicht: 2 }], h2: [] } }],
      einstellungen: {
        abschluss: 'allgemein',
        zusatz: { aktiv: true, name: 'Seminar', faktor: 2, punkte: 12 },
        ergaenzungspruefung: { aktiv: true, punkte: 8 },
      },
    };
    const d = normalisiereDaten(alt)!;
    expect(d.einstellungen.seminar.fest).toBe(12);
    expect(d.einstellungen.fremdsprache.nachweis).toBe('ergaenzungspruefung');
    expect(d.einstellungen.fremdsprache.ergaenzung).toBe(8);
    expect(d.faecher[0].muendlichePruefung).toBe(true);
    expect(d.faecher[0].noten.h1[0].gewicht).toBe(2);
    expect(d.einstellungen.leistungsarten.map((t) => t.name)).toEqual(['Schulaufgabe', 'Ex', 'Kurzarbeit', 'Mündlich']);
  });
});

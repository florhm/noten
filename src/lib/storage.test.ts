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

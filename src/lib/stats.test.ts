import { describe, expect, it } from 'vitest';
import { berechneAbi } from './calc';
import { beispielDaten, neuesFach, standardEinstellungen } from './defaults';
import { abiSzenario, anteile, fachSzenario, fortschritt, kennzahlen, monatsSchnitt, saVsKlein, trends, verteilung } from './stats';
import type { Note } from './types';

const n = (p: number, art: Note['art'] = 'klein', datum = '', gewicht = 1): Note => ({ id: String(Math.random()), art, punkte: p, gewicht, titel: '', datum });

describe('Kennzahlen', () => {
  it('Mittel, Median, Streuung', () => {
    const k = kennzahlen([2, 4, 4, 4, 5, 5, 7, 9]);
    expect(k.mittel).toBe(5);
    expect(k.median).toBe(4.5);
    expect(k.streuung).toBe(2);
    expect(k.min).toBe(2);
    expect(k.max).toBe(9);
    expect(kennzahlen([]).mittel).toBeNull();
    expect(kennzahlen([7]).median).toBe(7);
  });
  it('Verteilung zählt jede Punktzahl', () => {
    const v = verteilung([n(15), n(15), n(0), n(7)]);
    expect(v).toHaveLength(16);
    expect(v[15]).toBe(2);
    expect(v[0]).toBe(1);
    expect(v.reduce((a, b) => a + b)).toBe(4);
  });
  it('Schulaufgaben vs. kleine LN', () => {
    const r = saVsKlein([n(10, 'schulaufgabe'), n(6, 'schulaufgabe'), n(12), n(9, 'klein', '', 2)]);
    expect(r.sa).toBe(8);
    expect(r.klein).toBe(10);
    expect(r.anzahlSa).toBe(2);
  });
  it('Monatsschnitt sortiert und ignoriert fehlende Daten', () => {
    const m = monatsSchnitt([n(10, 'klein', '2026-11-02'), n(6, 'klein', '2026-10-05'), n(8, 'klein', '2026-11-20'), n(15)]);
    expect(m.map((x) => x.monat)).toEqual(['2026-10', '2026-11']);
    expect(m[1].schnitt).toBe(9);
  });
});

describe('Szenarien', () => {
  it('Fachszenario: Ergebnis für jede Punktzahl', () => {
    const s = fachSzenario([n(12)], 'schulaufgabe');
    expect(s).toHaveLength(16);
    expect(s[9]).toBe(11); // (12 + 9) / 2 = 10,5 → 11
    expect(s[0]).toBe(6);
    // monoton steigend
    for (let i = 1; i < 16; i++) expect(s[i]).toBeGreaterThanOrEqual(s[i - 1]);
  });
  it('Anteile am Halbjahresergebnis', () => {
    expect(anteile([n(1, 'schulaufgabe'), n(1)])).toEqual({ schulaufgaben: 0.5, klein: 0.5 });
    expect(anteile([n(1, 'schulaufgabe'), n(1, 'schulaufgabe'), n(1)]).klein).toBeCloseTo(1 / 3);
    expect(anteile([])).toEqual({ schulaufgaben: 0, klein: 0 });
  });
  it('Abiszenario füllt offene Leistungen und ist monoton', () => {
    const d = beispielDaten();
    let vorher = 99;
    for (let p = 0; p <= 15; p++) {
      const note = abiSzenario(d, p)!;
      expect(note).toBeLessThanOrEqual(vorher);
      vorher = note;
    }
    // Originaldaten bleiben unverändert
    expect(d.faecher[0].pruefung).toBeNull();
  });
  it('Abiszenario bei leeren Daten = Note aus p', () => {
    const d = { version: 1 as const, faecher: [neuesFach('A', { pruefungsfach: true }), neuesFach('B')], termine: [], einstellungen: standardEinstellungen() };
    d.einstellungen.anzahlEinbringen = 4;
    expect(abiSzenario(d, 15)).toBe(1);
    expect(abiSzenario(d, 10)).toBe(2.3);
  });
});

describe('Beispieldaten & Fortschritt', () => {
  it('Beispieldaten sind vollständig und ergeben eine Note', () => {
    const d = beispielDaten();
    const f = fortschritt(d);
    expect(f.halbjahre).toBe(18);
    expect(f.pruefungen).toBe(0);
    expect(berechneAbi(d).note).not.toBeNull();
    expect(trends(d).every((t) => t.delta !== null)).toBe(true);
  });
});

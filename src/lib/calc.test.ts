import { describe, expect, it } from 'vitest';
import {
  abiZiel,
  abschneiden1,
  berechneAbi,
  berechneEinbringung,
  bestehensChecks,
  fachZiel,
  gesamtergebnis,
  halbjahrAusNoten,
  minPunktsummeFuerNote,
  noteAusPunkten,
  punkteZuNote,
  rundePunkte,
} from './calc';
import { neuesFach, standardEinstellungen } from './defaults';
import type { AppDaten, Fach, Note } from './types';

let idz = 0;
const sa = (p: number): Note => ({ id: `n${idz++}`, art: 'schulaufgabe', punkte: p, gewicht: 1, titel: '', datum: '' });
const kl = (p: number, g = 1): Note => ({ id: `n${idz++}`, art: 'klein', punkte: p, gewicht: g, titel: '', datum: '' });

function fachMit(name: string, h1: number | null, h2: number | null, opts: Partial<Fach> = {}): Fach {
  return neuesFach(name, { hjFest: { h1, h2 }, ...opts });
}

function daten(faecher: Fach[], einst = standardEinstellungen()): AppDaten {
  return { version: 1, faecher, einstellungen: einst };
}

describe('Rundung', () => {
  it('rundet x,5 auf', () => {
    expect(rundePunkte(10.5)).toBe(11);
    expect(rundePunkte(10.49)).toBe(10);
    expect(rundePunkte((9 + 12) / 2)).toBe(11);
  });
  it('schneidet die Durchschnittsnote ab', () => {
    expect(abschneiden1(2.39)).toBe(2.3);
    expect(abschneiden1(2.3)).toBe(2.3);
    expect(abschneiden1(1.0)).toBe(1.0);
  });
  it('wandelt Punkte in Noten um', () => {
    expect(punkteZuNote(15)).toBe('1+');
    expect(punkteZuNote(11)).toBe('2');
    expect(punkteZuNote(5)).toBe('4');
    expect(punkteZuNote(0)).toBe('6');
  });
});

describe('Halbjahresergebnis (§ 21 FOBOSO)', () => {
  it('Schulaufgabe und Schnitt der kleinen LN zählen gleich', () => {
    const r = halbjahrAusNoten([sa(9), kl(12), kl(12)]);
    expect(r.kleinSchnitt).toBe(12);
    expect(r.roh).toBe(10.5);
    expect(r.punkte).toBe(11);
  });
  it('zwei Schulaufgaben + kleiner Schnitt = Drittel', () => {
    const r = halbjahrAusNoten([sa(6), sa(9), kl(10), kl(14, 2)]);
    // klein: (10 + 28) / 3 = 12,667; HJ = (6 + 9 + 12,667) / 3 = 9,222
    expect(r.kleinSchnitt).toBeCloseTo(12.6667, 3);
    expect(r.roh).toBeCloseTo(9.2222, 3);
    expect(r.punkte).toBe(9);
  });
  it('nur kleine LN oder nur Schulaufgaben', () => {
    expect(halbjahrAusNoten([kl(8), kl(11)]).punkte).toBe(10); // 9,5 → 10
    expect(halbjahrAusNoten([sa(7)]).punkte).toBe(7);
    expect(halbjahrAusNoten([]).punkte).toBeNull();
  });
});

describe('Gesamtergebnis', () => {
  it('Prüfungsfach: (h1 + h2 + 2·P) / 4', () => {
    const f = fachMit('D', 4, 7, { pruefungsfach: true, pruefung: 8 });
    expect(gesamtergebnis(f).roh).toBe(6.75);
    expect(gesamtergebnis(f).punkte).toBe(7);
  });
  it('sonst Schnitt der Halbjahre', () => {
    expect(gesamtergebnis(fachMit('C', 5, 6)).punkte).toBe(6);
  });
});

describe('Durchschnittsnote (Anlage 4)', () => {
  it('Formel 17/3 − 5E/M', () => {
    expect(noteAusPunkten(390, 390)!.note).toBe(1.0);
    expect(noteAusPunkten(0, 390)!.roh).toBeCloseTo(5.6667, 3);
    // 10 Punkte im Schnitt: 17/3 − 50/15 = 2,333 → 2,3
    expect(noteAusPunkten(10 * 36, 15 * 36)!.note).toBe(2.3);
    // 13 Punkte im Schnitt: 17/3 − 65/15 = 1,333 → 1,3
    expect(noteAusPunkten(13, 15)!.note).toBe(1.3);
  });
  it('unter 1,0 wird zu 1,0', () => {
    expect(noteAusPunkten(15, 15)!.roh).toBeCloseTo(0.6667, 3);
    expect(noteAusPunkten(15, 15)!.note).toBe(1);
  });
  it('Mindestpunktsumme passt zur Formel', () => {
    for (const M of [360, 390, 420]) {
      for (const ziel of [1.0, 1.5, 2.0, 2.7, 3.4, 4.0]) {
        const E = minPunktsummeFuerNote(ziel, M);
        expect(noteAusPunkten(E, M)!.note).toBeLessThanOrEqual(ziel + 1e-9);
        expect(noteAusPunkten(E - 1, M)!.note).toBeGreaterThan(ziel + 1e-9);
      }
    }
  });
});

describe('Einbringung', () => {
  it('streicht die zwei schwächsten, höchstens eines pro Fach', () => {
    const faecher = [
      fachMit('A', 3, 4),
      fachMit('B', 10, 10),
      fachMit('C', 12, 11),
      fachMit('D', 9, 9),
      fachMit('E', 9, 9),
      fachMit('F', 9, 9),
      fachMit('G', 9, 9),
      fachMit('H', 9, 9),
      fachMit('I', 5, 14),
    ];
    const r = berechneEinbringung(faecher, standardEinstellungen());
    expect(r.streichbar).toBe(2);
    expect(r.gestrichen.map((s) => `${s.fachName}${s.punkte}`).sort()).toEqual(['A3', 'I5']);
    expect(r.eingebracht).toHaveLength(16);
  });
  it('Pflichtfächer werden nie gestrichen', () => {
    const faecher = [
      fachMit('FS', 1, 2, { nurAllgemein: true }),
      ...'ABCDEFGH'.split('').map((n) => fachMit(n, 10, 11)),
    ];
    const r = berechneEinbringung(faecher, standardEinstellungen());
    expect(r.gestrichen.every((s) => s.fachName !== 'FS')).toBe(true);
    expect(r.gestrichen.map((s) => s.punkte)).toEqual([10, 10]);
  });
  it('bei unvollständigen Daten wird anteilig gestrichen', () => {
    const faecher = 'ABCDEFGHI'.split('').map((n, i) => fachMit(n, 5 + i, null));
    const r = berechneEinbringung(faecher, standardEinstellungen());
    expect(r.fehlend).toBe(9);
    expect(r.gestrichen).toHaveLength(1);
  });
});

describe('Abitur gesamt', () => {
  function volleKlasse(hj: number, pruef: number): Fach[] {
    return [
      fachMit('Deutsch', hj, hj, { pruefungsfach: true, pruefung: pruef }),
      fachMit('Englisch', hj, hj, { pruefungsfach: true, pruefung: pruef }),
      fachMit('Mathe', hj, hj, { pruefungsfach: true, pruefung: pruef }),
      fachMit('Physik', hj, hj, { pruefungsfach: true, pruefung: pruef }),
      ...['Chemie', 'TI', 'Gesch', 'Reli'].map((n) => fachMit(n, hj, hj)),
      fachMit('Französisch', hj, hj, { nurAllgemein: true }),
    ];
  }
  it('M = 16·15 + 4·2·15 = 360 ohne Zusatz', () => {
    const r = berechneAbi(daten(volleKlasse(10, 10)));
    expect(r.vollstaendig).toBe(true);
    expect(r.M).toBe(360);
    expect(r.MGesamt).toBe(360);
    expect(r.E).toBe(360 * (10 / 15));
    expect(r.note).toBe(2.3);
  });
  it('Zusatzleistung erhöht M auf 390', () => {
    const e = standardEinstellungen();
    e.zusatz = { ...e.zusatz, aktiv: true, punkte: 10 };
    const r = berechneAbi(daten(volleKlasse(10, 10), e));
    expect(r.M).toBe(390);
  });
  it('fachgebunden: 2. Fremdsprache zählt nicht, nichts wird gestrichen', () => {
    const e = standardEinstellungen();
    e.abschluss = 'fachgebunden';
    const r = berechneAbi(daten(volleKlasse(10, 10), e));
    expect(r.einbringung.eingebracht).toHaveLength(16);
    expect(r.einbringung.gestrichen).toHaveLength(0);
    expect(r.einbringung.eingebracht.some((s) => s.fachName === 'Französisch')).toBe(false);
  });
  it('erwartete Prüfungsergebnisse werden als Prognose markiert', () => {
    const f = volleKlasse(10, 10);
    f[0].pruefung = null;
    f[0].pruefungErwartet = 12;
    const r = berechneAbi(daten(f));
    expect(r.enthaeltPrognose).toBe(true);
    expect(r.vollstaendig).toBe(true);
  });
});

describe('Zielrechner', () => {
  it('Fach: benötigte Punkte in der nächsten Schulaufgabe', () => {
    // kleine LN Schnitt 12, nächste SA x: (12 + x) / 2 ≥ 10,5 → x ≥ 9
    expect(fachZiel([kl(12)], 11, 'schulaufgabe')).toEqual({ status: 'moeglich', benoetigt: 9 });
    expect(fachZiel([kl(15)], 7, 'schulaufgabe').status).toBe('sicher');
    expect(fachZiel([kl(0)], 15, 'schulaufgabe').status).toBe('unmoeglich');
  });
  it('Fach: Gewichtung kleiner LN wird berücksichtigt', () => {
    // SA 6, klein 6; neue Kurzarbeit Gewicht 2: klein = (6 + 2x)/3, HJ = (6 + klein)/2 ≥ 8,5
    const r = fachZiel([sa(6), kl(6)], 9, 'klein', 2);
    expect(r.benoetigt).toBe(14);
  });
  it('Abi: benötigter Schnitt in den Prüfungen', () => {
    const f = [
      fachMit('D', 10, 10, { pruefungsfach: true }),
      fachMit('E', 10, 10, { pruefungsfach: true }),
      fachMit('M', 10, 10, { pruefungsfach: true }),
      fachMit('P', 10, 10, { pruefungsfach: true }),
      ...'ABCD'.split('').map((n) => fachMit(n, 10, 10)),
    ];
    const e = standardEinstellungen();
    e.abschluss = 'fachgebunden';
    const z = abiZiel(daten(f, e), 2.0);
    expect(z.offenePruefungen).toBe(4);
    expect(z.status).toBe('moeglich');
    // Probe: mit diesem Schnitt (aufgerundet) wird 2,0 erreicht
    const p = Math.ceil(z.benoetigterSchnitt!);
    f.slice(0, 4).forEach((x) => (x.pruefung = p));
    expect(berechneAbi(daten(f, e)).note).toBeLessThanOrEqual(2.0);
  });
});

describe('Bestehen', () => {
  it('erkennt zu viele Unterpunktungen', () => {
    const f = [
      fachMit('D', 2, 2, { pruefungsfach: true, pruefung: 2 }),
      fachMit('E', 2, 2, { pruefungsfach: true, pruefung: 2 }),
      fachMit('M', 2, 2, { pruefungsfach: true, pruefung: 2 }),
      fachMit('X', 10, 10),
    ];
    const c = bestehensChecks(daten(f));
    expect(c.find((x) => x.titel === 'Prüfungen')!.status).toBe('kritisch');
    expect(c.find((x) => x.titel === 'Gesamtergebnisse')!.status).toBe('kritisch');
  });
  it('0 Punkte zählen doppelt', () => {
    const c = bestehensChecks(daten([fachMit('A', 0, 0), fachMit('B', 10, 10)]));
    expect(c.find((x) => x.titel === 'Gesamtergebnisse')!.status).toBe('warnung');
    const c2 = bestehensChecks(daten([fachMit('A', 0, 0), fachMit('B', 2, 2)]));
    expect(c2.find((x) => x.titel === 'Gesamtergebnisse')!.status).toBe('kritisch');
  });
});

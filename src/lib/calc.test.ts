import { describe, expect, it } from 'vitest';
import {
  abiZiel,
  abschneiden1,
  berechneAbi,
  berechneEinbringung,
  bestehensChecks,
  fachZiel,
  formatExakt,
  punkteZuNoteDezimal,
  gesamtergebnis,
  gesamtergebnisAnzeige,
  halbjahrAusNoten,
  minPunktsummeFuerNote,
  noteAusPunkten,
  mindestSumme,
  pruefungsErgebnis,
  pruefungsWert,
  punkteZuNote,
  rundePunkte,
  seminarPunkte,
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
  return { version: 1, faecher, termine: [], einstellungen: einst };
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
    const e = standardEinstellungen();
    e.fremdsprache.nachweis = 'unterricht13';
    const r = berechneEinbringung(faecher, e);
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
  function einst(nachweis: 'unterricht13' | 'fortgefuehrt12' | 'ergaenzungspruefung', seminar: number | null = 10) {
    const e = standardEinstellungen();
    e.fremdsprache.nachweis = nachweis;
    e.seminar.fest = seminar;
    return e;
  }
  it('2. Fremdsprache in der 13: M = 16·15 + 4·2·15 + Seminar 2·15 = 390', () => {
    const r = berechneAbi(daten(volleKlasse(10, 10), einst('unterricht13')));
    expect(r.vollstaendig).toBe(true);
    expect(r.M).toBe(390);
    expect(r.MGesamt).toBe(390);
    expect(r.E).toBe(260);
    expect(r.note).toBe(2.3);
  });
  it('fortgeführte 2. Fremdsprache aus der 12: 12/1 und 12/2 zählen zusätzlich, M = 420', () => {
    const e = einst('fortgefuehrt12');
    e.fremdsprache.h12_1 = 7;
    e.fremdsprache.h12_2 = 8;
    const r = berechneAbi(daten(volleKlasse(10, 10), e));
    expect(r.MGesamt).toBe(420);
    expect(r.M).toBe(420);
    expect(r.E).toBe(260 + 15);
    expect(r.vollstaendig).toBe(true);
  });
  it('fehlende Werte aus der 12 machen das Ergebnis unvollständig', () => {
    const r = berechneAbi(daten(volleKlasse(10, 10), einst('fortgefuehrt12')));
    expect(r.vollstaendig).toBe(false);
    expect(r.fehlendeExtras).toEqual(['2. Fremdsprache 12/1', '2. Fremdsprache 12/2']);
    expect(r.MGesamt).toBe(420);
  });
  it('Ergänzungsprüfung zählt doppelt, M = 420', () => {
    const e = einst('ergaenzungspruefung');
    e.fremdsprache.in13Belegt = false;
    e.fremdsprache.ergaenzung = 9;
    const r = berechneAbi(daten(volleKlasse(10, 10), e));
    expect(r.MGesamt).toBe(420);
    expect(r.E).toBe(16 * 10 + 4 * 20 + 20 + 18);
    // die 2. Fremdsprache ist dann kein Fach der 13: 8 Fächer → 16 Halbjahre, nichts gestrichen
    expect(r.einbringung.gestrichen).toHaveLength(0);
  });
  it('fachgebunden: M = 390', () => {
    const e = einst('fortgefuehrt12');
    e.abschluss = 'fachgebunden';
    expect(berechneAbi(daten(volleKlasse(10, 10), e)).MGesamt).toBe(390);
  });
  it('2. Fremdsprache nicht in der 13 belegt: zählt nicht, nichts wird gestrichen', () => {
    const e = einst('fortgefuehrt12');
    e.fremdsprache.in13Belegt = false;
    const r = berechneAbi(daten(volleKlasse(10, 10), e));
    expect(r.einbringung.eingebracht).toHaveLength(16);
    expect(r.einbringung.gestrichen).toHaveLength(0);
    expect(r.einbringung.eingebracht.some((s) => s.fachName === 'Französisch')).toBe(false);
  });
  it('erwartete Prüfungsergebnisse werden als Prognose markiert', () => {
    const f = volleKlasse(10, 10);
    f[0].pruefung = null;
    f[0].pruefungErwartet = 12;
    const r = berechneAbi(daten(f, einst('unterricht13')));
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
    e.seminar.fest = 10;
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

describe('Gesetzesregeln FOBOSO', () => {
  it('Werte unter 1,00 werden auf 0 Punkte abgerundet (§ 19 Abs. 6)', () => {
    expect(rundePunkte(0.99)).toBe(0);
    expect(rundePunkte(0.5)).toBe(0);
    expect(rundePunkte(1)).toBe(1);
    expect(halbjahrAusNoten([sa(0), kl(1)]).punkte).toBe(0);
  });
  it('Seminar = (2·Phase + 2·Arbeit + Gespräch) / 5, eine 0 ergibt 0 (§ 17 Abs. 2)', () => {
    const e = standardEinstellungen();
    e.seminar = { phase: 11, arbeit: 12, gespraech: 10, fest: null };
    expect(seminarPunkte(e)).toBe(11); // 56/5 = 11,2
    e.seminar.gespraech = 0;
    expect(seminarPunkte(e)).toBe(0);
    e.seminar = { phase: 11, arbeit: null, gespraech: 10, fest: null };
    expect(seminarPunkte(e)).toBeNull();
    e.seminar.fest = 13;
    expect(seminarPunkte(e)).toBe(13);
  });
  it('Prüfung mit mündlicher Prüfung: (2·schriftlich + mündlich) / 3 (§ 35 Abs. 2)', () => {
    const f = fachMit('E', 10, 10, { pruefungsfach: true, pruefung: 8, muendlichePruefung: true, pruefungMuendlich: 13 });
    expect(pruefungsErgebnis(f)).toBe(10); // 29/3 = 9,67
    f.pruefungMuendlich = null;
    expect(pruefungsErgebnis(f)).toBeNull();
    expect(pruefungsWert(f)).toEqual({ punkte: 8, prognose: true });
  });
  it('gestrichene Halbjahre zählen nicht im Gesamtergebnis (§ 35 Abs. 3)', () => {
    const f = fachMit('C', 3, 9);
    expect(gesamtergebnis(f).punkte).toBe(6);
    expect(gesamtergebnis(f, new Set(['h1'])).punkte).toBe(9);
    const p = fachMit('D', 3, 9, { pruefungsfach: true, pruefung: 6 });
    expect(gesamtergebnis(p, new Set(['h1'])).punkte).toBe(7); // (9 + 12)/3
  });
  it('0 Punkte in einer Prüfung: nicht bestanden', () => {
    const f = [fachMit('D', 10, 10, { pruefungsfach: true, pruefung: 0 }), fachMit('X', 10, 10)];
    expect(bestehensChecks(daten(f)).find((x) => x.titel === 'Prüfungen')!.status).toBe('kritisch');
  });
  it('Mindestpunktsumme bei Gesamtergebnissen unter 4', () => {
    expect(mindestSumme(390, 1)).toBe(130);
    expect(mindestSumme(390, 2)).toBe(156);
    expect(mindestSumme(420, 1)).toBe(140);
    expect(mindestSumme(420, 2)).toBe(168);
  });
  it('allgemeine HSR: 12/2 unter 4 Punkten wird erkannt (§ 38 Abs. 2)', () => {
    const e = standardEinstellungen();
    e.fremdsprache.h12_1 = 6;
    e.fremdsprache.h12_2 = 3;
    const c = bestehensChecks(daten([fachMit('X', 10, 10)], e));
    expect(c.find((x) => x.titel.startsWith('2. Fremdsprache'))!.status).toBe('kritisch');
  });
  it('es gibt keine Prüfung „Note höchstens 4,0“ mehr', () => {
    const c = bestehensChecks(daten([fachMit('X', 10, 10)]));
    expect(c.some((x) => x.titel.includes('4,0'))).toBe(false);
  });
});

describe('Kommazahlen', () => {
  it('Punkte → Note als Kommazahl: (17 − P) / 3, begrenzt auf 1 bis 6', () => {
    expect(punkteZuNoteDezimal(11)).toBe(2);
    expect(punkteZuNoteDezimal(10.5)).toBeCloseTo(2.1667, 3);
    expect(punkteZuNoteDezimal(15)).toBe(1);
    expect(punkteZuNoteDezimal(0)).toBeCloseTo(5.6667, 3);
  });
  it('formatiert mit fester Stellenzahl', () => {
    expect(formatExakt(10.5)).toBe('10,50');
    expect(formatExakt(2.1149, 3)).toBe('2,115');
    expect(formatExakt(null)).toBe('–');
  });
});

describe('gesamtergebnisAnzeige', () => {
  it('zeigt den Stand, auch wenn das einzige Halbjahr vorläufig gestrichen ist', () => {
    const f = fachMit('Deutsch', 7, null);
    expect(gesamtergebnis(f, new Set(['h1'])).punkte).toBeNull();
    expect(gesamtergebnisAnzeige(f, new Set(['h1'])).punkte).toBe(7);
  });
  it('lässt ein gestrichenes Halbjahr weg, sobald es ein anderes Ergebnis gibt', () => {
    expect(gesamtergebnisAnzeige(fachMit('Deutsch', 7, 11), new Set(['h1'])).punkte).toBe(11);
  });
});

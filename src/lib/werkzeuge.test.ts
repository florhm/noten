import { describe, expect, it } from 'vitest';
import { noteAusPunkten, punkteZuNote } from './calc';
import {
  abinoteAusSchnitt,
  abiSchwellen,
  aufHalbeBEAufrunden,
  backupText,
  beGrenzen,
  normalisiereSchluessel,
  noteZuPunkte,
  punkteAusBE,
  punkteAusProzent,
  punkteBereichFuerNote,
  prozentAusBE,
  schluesselFehler,
  STANDARD_SCHLUESSEL,
  tageSeit,
  zeigeBackupBanner,
} from './werkzeuge';

const TAG = 24 * 60 * 60 * 1000;

describe('Note ↔ Punkte', () => {
  it('ist die Umkehrung von punkteZuNote', () => {
    for (let p = 0; p <= 15; p++) expect(noteZuPunkte(punkteZuNote(p))).toBe(p);
  });
  it('kennt Tendenzen und Sonderfälle', () => {
    expect(noteZuPunkte('1+')).toBe(15);
    expect(noteZuPunkte('2')).toBe(11);
    expect(noteZuPunkte('4 -')).toBe(4);
    expect(noteZuPunkte('5−')).toBe(1);
    expect(noteZuPunkte('6')).toBe(0);
    expect(noteZuPunkte('7')).toBeNull();
    expect(noteZuPunkte('')).toBeNull();
  });
  it('liefert Punktebereiche ohne Tendenz', () => {
    expect(punkteBereichFuerNote(1)).toEqual([13, 15]);
    expect(punkteBereichFuerNote(4)).toEqual([4, 6]);
    expect(punkteBereichFuerNote(5)).toEqual([1, 3]);
    expect(punkteBereichFuerNote(6)).toEqual([0, 0]);
    expect(punkteBereichFuerNote(0)).toBeNull();
  });
});

describe('Notenschlüssel', () => {
  it('rechnet BE in Prozent um', () => {
    expect(prozentAusBE(48, 60)).toBe(80);
    expect(prozentAusBE(5, 0)).toBeNull();
    expect(prozentAusBE(-1, 10)).toBeNull();
  });
  it('trifft genau auf der Grenze die höhere Punktzahl', () => {
    expect(punkteAusProzent(95)).toBe(15);
    expect(punkteAusProzent(94.99)).toBe(14);
    expect(punkteAusProzent(33)).toBe(3);
    expect(punkteAusProzent(32.9)).toBe(2);
    expect(punkteAusProzent(20)).toBe(1);
    expect(punkteAusProzent(19.99)).toBe(0);
    expect(punkteAusProzent(0)).toBe(0);
  });
  it('fängt Gleitkommafehler auf der Grenze ab', () => {
    // 0,57 · 100 = 56,99999… → trotzdem 55 % erreicht; 33 von 100 BE genau 33 %
    expect(punkteAusBE(33, 100)).toBe(3);
    expect(punkteAusBE(57, 60)).toBe(15);
    expect(punkteAusBE(48, 60)).toBe(12);
    expect(punkteAusBE(47.5, 60)).toBe(11);
  });
  it('behandelt 0 BE und Prozent > 100', () => {
    expect(punkteAusBE(0, 60)).toBe(0);
    expect(punkteAusBE(10, 0)).toBeNull();
    expect(punkteAusProzent(130)).toBe(15);
    expect(punkteAusBE(70, 60)).toBe(15);
    expect(punkteAusProzent(-5)).toBe(0);
    expect(punkteAusProzent(Number.NaN)).toBe(0);
  });
  it('rundet BE-Grenzen auf halbe BE nach oben', () => {
    expect(aufHalbeBEAufrunden(47.2)).toBe(47.5);
    expect(aufHalbeBEAufrunden(47.5)).toBe(47.5);
    expect(aufHalbeBEAufrunden(47.6)).toBe(48);
    expect(aufHalbeBEAufrunden(48)).toBe(48);
    const g = beGrenzen(60);
    expect(g).toHaveLength(16);
    expect(g[0]).toEqual({ punkte: 15, prozent: 95, minBE: 57 });
    expect(g.find((x) => x.punkte === 12)!.minBE).toBe(48);
    expect(g.find((x) => x.punkte === 3)!.minBE).toBe(20); // 19,8 → 20
    expect(g.find((x) => x.punkte === 2)!.minBE).toBe(16.5); // 16,2 → 16,5
    expect(g.find((x) => x.punkte === 0)!.minBE).toBe(0);
    // 37 BE: 95 % = 35,15 → 35,5
    expect(beGrenzen(37)[0].minBE).toBe(35.5);
    expect(beGrenzen(0)).toEqual([]);
  });
  it('Mindest-BE ergibt tatsächlich die Punktzahl', () => {
    for (const max of [17, 23, 37, 60, 61, 100]) {
      for (const g of beGrenzen(max)) {
        expect(punkteAusBE(g.minBE, max)).toBe(g.punkte);
        if (g.minBE >= 0.5 && g.punkte > 0) expect(punkteAusBE(g.minBE - 0.5, max)).toBeLessThan(g.punkte);
      }
    }
  });
  it('prüft gespeicherte Schlüssel', () => {
    expect(normalisiereSchluessel(STANDARD_SCHLUESSEL)).toEqual(STANDARD_SCHLUESSEL);
    expect(normalisiereSchluessel([1, 2])).toBeNull();
    expect(normalisiereSchluessel('x')).toBeNull();
    expect(normalisiereSchluessel([...STANDARD_SCHLUESSEL.slice(0, 15), 120])).toBeNull();
    expect(normalisiereSchluessel([5, ...STANDARD_SCHLUESSEL.slice(1)])![0]).toBe(0);
    expect(schluesselFehler(STANDARD_SCHLUESSEL)).toEqual([]);
    const kaputt = [...STANDARD_SCHLUESSEL];
    kaputt[10] = 50;
    expect(schluesselFehler(kaputt).length).toBeGreaterThan(0);
  });
});

describe('Punkteschnitt → Abinote', () => {
  it('entspricht Anlage 4', () => {
    expect(abinoteAusSchnitt(15)!.note).toBe(1);
    expect(abinoteAusSchnitt(13.7)!.note).toBe(1.1); // genau 1,1 → nicht 1,0
    expect(abinoteAusSchnitt(13.71)!.note).toBe(1);
    expect(abinoteAusSchnitt(11)!.note).toBe(2);
    expect(abinoteAusSchnitt(5)!.note).toBe(4);
    expect(abinoteAusSchnitt(0)!.note).toBe(5.6);
    expect(abinoteAusSchnitt(16)).toBeNull();
    expect(abinoteAusSchnitt(-1)).toBeNull();
  });
  it('Schwellen erreichen genau die Note', () => {
    for (const M of [15, 360, 390, 420]) {
      for (const s of abiSchwellen(M)) {
        expect(noteAusPunkten(s.minE, M)!.note).toBeLessThanOrEqual(s.note);
        expect(noteAusPunkten(s.minE - 1, M)!.note).toBeGreaterThan(s.note);
      }
    }
    expect(abiSchwellen(0)).toEqual([]);
  });
});

describe('Backup-Erinnerung', () => {
  const jetzt = Date.UTC(2026, 11, 18, 12);
  const basis = { anzahlNoten: 10, letzterExport: null, spaeter: null, jetzt };
  it('erst ab 5 Noten', () => {
    expect(zeigeBackupBanner({ ...basis, anzahlNoten: 4 })).toBe(false);
    expect(zeigeBackupBanner({ ...basis, anzahlNoten: 5 })).toBe(true);
  });
  it('nach mehr als 14 Tagen oder nie', () => {
    expect(zeigeBackupBanner({ ...basis, letzterExport: jetzt - 14 * TAG })).toBe(false);
    expect(zeigeBackupBanner({ ...basis, letzterExport: jetzt - 14 * TAG - 1 })).toBe(true);
    expect(zeigeBackupBanner({ ...basis, letzterExport: jetzt - 2 * TAG })).toBe(false);
    expect(zeigeBackupBanner({ ...basis, letzterExport: jetzt + TAG })).toBe(true);
  });
  it('„Später“ blendet 3 Tage aus', () => {
    expect(zeigeBackupBanner({ ...basis, spaeter: jetzt - 2 * TAG })).toBe(false);
    expect(zeigeBackupBanner({ ...basis, spaeter: jetzt - 3 * TAG })).toBe(true);
    expect(zeigeBackupBanner({ ...basis, spaeter: jetzt + 10 * TAG })).toBe(true);
  });
  it('formuliert den Text', () => {
    expect(backupText(null, jetzt)).toBe('noch nie');
    expect(backupText(jetzt - 1000, jetzt)).toBe('heute');
    expect(backupText(jetzt - TAG, jetzt)).toBe('vor 1 Tag');
    expect(backupText(jetzt - 23 * TAG - 5, jetzt)).toBe('vor 23 Tagen');
    expect(tageSeit(jetzt + TAG, jetzt)).toBe(0);
  });
});

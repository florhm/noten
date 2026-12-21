import { describe, expect, it } from 'vitest';
import { beispielDaten, neuesFach, standardDaten, typName } from './defaults';
import { normalisiereDaten } from './storage';
import {
  anstehend,
  countdownText,
  formatTerminDatum,
  istGueltigesDatum,
  lokalesDatum,
  passenderTermin,
  SEMINAR_ID,
  tageBis,
  terminZiel,
  vergangeneOffene,
  zielStand,
  zielText,
} from './termine';
import type { AppDaten, Note, Termin } from './types';

const note = (art: Note['art'], punkte: number): Note => ({ id: Math.random().toString(), art, punkte, gewicht: 1, titel: '', datum: '' });

function mitTerminen(...ts: Omit<Termin, 'id' | 'fachId'>[]): AppDaten {
  const d = standardDaten();
  d.termine = ts.map((t, i) => ({ ...t, id: `t${i}`, fachId: d.faecher[i % 2].id }));
  return d;
}

describe('Datumshilfen', () => {
  it('lokalesDatum nutzt die lokale Zeit (kein UTC-Versatz)', () => {
    // 23:30 Uhr lokal bleibt derselbe Tag
    expect(lokalesDatum(new Date(2026, 11, 18, 23, 30))).toBe('2026-12-18');
    expect(lokalesDatum(new Date(2026, 0, 1, 0, 5))).toBe('2026-01-01');
  });
  it('tageBis zählt Kalendertage, auch über Monats-, Jahres- und Zeitumstellungsgrenzen', () => {
    expect(tageBis('2026-12-18', '2026-12-18')).toBe(0);
    expect(tageBis('2026-12-19', '2026-12-18')).toBe(1);
    expect(tageBis('2027-01-02', '2026-12-30')).toBe(3);
    expect(tageBis('2026-12-15', '2026-12-18')).toBe(-3);
    expect(tageBis('2027-03-29', '2027-03-27')).toBe(2); // Sommerzeit
    expect(tageBis('2028-03-01', '2028-02-28')).toBe(2); // Schaltjahr
  });
  it('countdownText', () => {
    expect(countdownText(0)).toBe('heute');
    expect(countdownText(1)).toBe('morgen');
    expect(countdownText(2)).toBe('übermorgen');
    expect(countdownText(5)).toBe('in 5 Tagen');
    expect(countdownText(-1)).toBe('gestern');
    expect(countdownText(-4)).toBe('vor 4 Tagen');
  });
  it('istGueltigesDatum', () => {
    expect(istGueltigesDatum('2026-12-18')).toBe(true);
    expect(istGueltigesDatum('2028-02-29')).toBe(true);
    expect(istGueltigesDatum('2027-02-29')).toBe(false);
    expect(istGueltigesDatum('2026-13-01')).toBe(false);
    expect(istGueltigesDatum('18.12.2026')).toBe(false);
    expect(istGueltigesDatum(20261218)).toBe(false);
  });
  it('formatTerminDatum mit Wochentag', () => {
    expect(formatTerminDatum('2026-12-18')).toBe('Fr, 18.12.');
  });
});

describe('anstehend / vergangeneOffene', () => {
  const heute = '2026-12-18';
  const d = mitTerminen(
    { hj: 'h1', art: 'klein', titel: 'C', datum: '2027-01-10' },
    { hj: 'h1', art: 'schulaufgabe', titel: 'A', datum: '2026-12-18' },
    { hj: 'h1', art: 'klein', titel: 'alt', datum: '2026-12-10' },
    { hj: 'h1', art: 'klein', titel: 'B', datum: '2026-12-20' },
    { hj: 'h1', art: 'klein', titel: 'gestern', datum: '2026-12-17' },
  );
  it('nur ab heute, nach Datum sortiert', () => {
    const a = anstehend(d, heute);
    expect(a.map((x) => x.termin.titel)).toEqual(['A', 'B', 'C']);
    expect(a.map((x) => x.tage)).toEqual([0, 2, 23]);
    expect(a[0].fach.id).toBe(d.faecher[1].id);
  });
  it('vergangene, älteste zuerst', () => {
    expect(vergangeneOffene(d, heute).map((x) => x.termin.titel)).toEqual(['alt', 'gestern']);
  });
  it('ignoriert Termine zu gelöschten Fächern', () => {
    const e = structuredClone(d);
    e.faecher.splice(0, 2);
    expect(anstehend(e, heute)).toEqual([]);
    expect(vergangeneOffene(e, heute)).toEqual([]);
  });
});

describe('passenderTermin', () => {
  const t = (id: string, datum: string, extra: Partial<Termin> = {}): Termin => ({
    id,
    fachId: 'f',
    hj: 'h1',
    art: 'klein',
    titel: id,
    datum,
    ...extra,
  });
  const termine = [
    t('zukunft', '2026-12-20'),
    t('heute', '2026-12-18'),
    t('alt', '2026-12-01'),
    t('sa', '2026-11-01', { art: 'schulaufgabe' }),
    t('h2', '2026-11-01', { hj: 'h2' }),
    t('anderes', '2026-11-01', { fachId: 'g' }),
  ];
  it('nimmt den ältesten vergangenen oder heutigen Termin gleicher Art', () => {
    expect(passenderTermin(termine, 'f', 'h1', 'klein', '2026-12-18')?.id).toBe('alt');
    expect(passenderTermin(termine, 'f', 'h1', 'schulaufgabe', '2026-12-18')?.id).toBe('sa');
    expect(passenderTermin(termine, 'f', 'h2', 'klein', '2026-12-18')?.id).toBe('h2');
  });
  it('ignoriert zukünftige Termine', () => {
    expect(passenderTermin([t('zukunft', '2026-12-20')], 'f', 'h1', 'klein', '2026-12-18')).toBeNull();
    expect(passenderTermin([t('heute', '2026-12-18')], 'f', 'h1', 'klein', '2026-12-18')?.id).toBe('heute');
  });
});

describe('Leistungsart bei Terminen', () => {
  const arten = [
    { id: 'kurzarbeit', name: 'Kurzarbeit', art: 'klein' as const, gewicht: 2 },
    { id: 'muendlich', name: 'Mündlich', art: 'klein' as const, gewicht: 1 },
  ];
  it('terminZiel rechnet eine Kurzarbeit mit ihrem doppelten Gewicht', () => {
    const f = neuesFach('Mathe', { zielPunkte: 11 });
    f.noten.h1 = [note('klein', 9)];
    const t: Termin = { id: 't', fachId: f.id, hj: 'h1', art: 'klein', typ: 'kurzarbeit', titel: '', datum: '2027-01-01' };
    // (9 + 2x) / 3 ≥ 10,5 → x ≥ 11,25 → 12; mündlich: (9 + x) / 2 ≥ 10,5 → 12
    expect(terminZiel(f, t, arten)?.benoetigt).toBe(12);
    f.noten.h1 = [note('klein', 5)];
    // (5 + 2x) / 3 ≥ 10,5 → 13,25 → 14; mündlich bräuchte 16 → nicht möglich
    expect(terminZiel(f, t, arten)?.benoetigt).toBe(14);
    expect(terminZiel(f, { ...t, typ: 'muendlich' }, arten)?.status).toBe('unmoeglich');
  });
  it('eine mündliche Note hakt keine Kurzarbeit ab', () => {
    const t: Termin = { id: 'ka', fachId: 'f', hj: 'h1', art: 'klein', typ: 'kurzarbeit', titel: '', datum: '2026-12-01' };
    expect(passenderTermin([t], 'f', 'h1', 'klein', '2026-12-18', 'muendlich')).toBeNull();
    expect(passenderTermin([t], 'f', 'h1', 'klein', '2026-12-18', 'kurzarbeit')?.id).toBe('ka');
    // ältere Termine ohne Leistungsart passen weiterhin
    expect(passenderTermin([{ ...t, typ: undefined }], 'f', 'h1', 'klein', '2026-12-18', 'muendlich')?.id).toBe('ka');
  });
});

describe('Fachziel', () => {
  it('terminZiel berechnet die nötigen Punkte für das Ziel', () => {
    const f = neuesFach('Mathe', { zielPunkte: 10 });
    f.noten.h1 = [note('schulaufgabe', 8), note('klein', 10)];
    // (8 + 10 + x) / 3 ≥ 9,5 → x ≥ 10,5 → 11
    const r = terminZiel(f, { id: 't', fachId: f.id, hj: 'h1', art: 'schulaufgabe', titel: '', datum: '2027-01-01' });
    expect(r).toEqual({ status: 'moeglich', benoetigt: 11, ziel: 10 });
  });
  it('terminZiel ohne Ziel oder mit festgesetztem Ergebnis → null', () => {
    const f = neuesFach('Mathe');
    const t: Termin = { id: 't', fachId: f.id, hj: 'h1', art: 'klein', titel: '', datum: '2027-01-01' };
    expect(terminZiel(f, t)).toBeNull();
    f.zielPunkte = 10;
    f.hjFest.h1 = 12;
    expect(terminZiel(f, t)).toBeNull();
  });
  it('zielStand bezieht sich auf das aktuellste Halbjahr mit Ergebnis', () => {
    const f = neuesFach('Mathe', { zielPunkte: 11 });
    expect(zielStand(f)).toEqual({ ziel: 11, hj: null, punkte: null, erreicht: false, fehlt: 11 });
    f.noten.h1 = [note('klein', 12)];
    expect(zielStand(f)).toMatchObject({ hj: 'h1', punkte: 12, erreicht: true, fehlt: 0 });
    f.noten.h2 = [note('klein', 9)];
    expect(zielStand(f)).toMatchObject({ hj: 'h2', punkte: 9, erreicht: false, fehlt: 2 });
    f.hjFest.h2 = 11;
    expect(zielStand(f)).toMatchObject({ hj: 'h2', punkte: 11, erreicht: true });
    expect(zielStand(neuesFach('X'))).toBeNull();
  });
  it('zielText', () => {
    expect(zielText({ ziel: 11, hj: 'h1', punkte: 12, erreicht: true, fehlt: 0 })).toEqual({ text: 'Ziel 11 · erreicht ✓', status: 'erreicht' });
    expect(zielText({ ziel: 11, hj: 'h2', punkte: 9, erreicht: false, fehlt: 2 }).text).toBe('Ziel 11 · noch 2 P');
    expect(zielText({ ziel: 11, hj: null, punkte: null, erreicht: false, fehlt: 11 }).status).toBe('leer');
  });
});

describe('Beispieldaten', () => {
  it('enthalten anstehende Termine in der Zukunft', () => {
    const d = beispielDaten();
    const heute = lokalesDatum();
    expect(d.termine.length).toBeGreaterThanOrEqual(3);
    expect(anstehend(d, heute)).toHaveLength(d.termine.length);
    expect(d.termine.every((t) => tageBis(t.datum, heute) > 0)).toBe(true);
  });
});

describe('Sonder-Termine (Abiturprüfung, Seminar, Abgabe)', () => {
  it('werden angezeigt, aber nicht automatisch erledigt und ohne Ziel', () => {
    const d = standardDaten();
    const de = d.faecher[0];
    de.zielPunkte = 10;
    d.termine = [
      { id: 'a', fachId: de.id, hj: 'h2', art: 'schulaufgabe', typ: 'abitur', titel: 'Abiturprüfung Deutsch', datum: '2027-05-12' },
      { id: 's', fachId: SEMINAR_ID, hj: 'h1', art: 'klein', typ: 'seminar', titel: 'Seminararbeit Abgabe', datum: '2027-01-19' },
    ];
    const liste = anstehend(d, '2027-01-01');
    expect(liste.map((x) => x.fach.name)).toEqual(['Seminar', 'Deutsch']);
    expect(passenderTermin(d.termine, de.id, 'h2', 'schulaufgabe', '2027-06-01')).toBeNull();
    expect(terminZiel(de, d.termine[0])).toBeNull();
    expect(typName(d.termine[0], d.einstellungen.leistungsarten)).toBe('Abiturprüfung');
    // Seminar-Termine überleben Import/Export
    expect(normalisiereDaten(JSON.parse(JSON.stringify(d))).termine).toHaveLength(2);
  });
});

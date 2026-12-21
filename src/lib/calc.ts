/**
 * Rechenregeln für die bayerische Fachoberschule, Jahrgangsstufe 13
 * (Schulordnung für die Berufliche Oberschule – FOBOSO, Fassung ab 01.08.2026).
 *
 *  - § 21 Abs. 1: Aus den Leistungsnachweisen ohne Schulaufgaben wird ein (nach Umfang
 *    und Schwierigkeit gewichteter) Durchschnittswert gebildet. Dieser und jede einzelne
 *    Schulaufgabe haben gleiches Gewicht. Gerundet wird nach § 19 Abs. 6
 *    (ab ,50 auf, Werte unter 1,00 stets auf 0 Punkte ab).
 *  - § 35 Abs. 2: Prüfungsergebnis = (2 · schriftlich + mündlich) / 3, falls mündlich geprüft wird.
 *  - § 35 Abs. 3: Gesamtergebnis eines Fachs aus den eingebrachten Halbjahresergebnissen
 *    und (bei Prüfungsfächern) dem doppelt gewichteten Prüfungsergebnis.
 *  - § 35 Abs. 4 und 7: 16 Halbjahresergebnisse aus 13/1 und 13/2 (höchstens eines pro Fach
 *    gestrichen), Prüfungsergebnisse und Seminar doppelt; bei allgemeiner Hochschulreife über die
 *    fortgeführte 2. Fremdsprache zusätzlich 12/1 und 12/2, über die Ergänzungsprüfung deren
 *    doppelte Punktzahl.
 *  - § 17 Abs. 2: Seminar = (2 · Seminarphase + 2 · Seminararbeit + Prüfungsgespräch) / 5.
 *  - Anlage 4: Durchschnittsnote N = 17/3 − 5 · E / M, ohne Rundung auf eine Nachkommastelle,
 *    Werte unter 1 werden 1,0. M = 390 bzw. 420.
 *  - § 35 Abs. 9, Anlage 4 Nr. 3.2, § 38 Abs. 2: Bestehensregeln.
 */
import type { AppDaten, Einstellungen, Fach, HalbjahrKey, Note } from './types';
import { HALBJAHRE } from './types';

const EPS = 1e-9;

/** Rundung nach § 19 Abs. 6 FOBOSO: ab n,50 aufrunden, Werte unter 1,00 stets auf 0 Punkte abrunden */
export function rundePunkte(x: number): number {
  if (x < 1 - EPS) return 0;
  return Math.floor(x + 0.5 + EPS);
}

/** Auf eine Nachkommastelle abschneiden (nicht runden) */
export function abschneiden1(x: number): number {
  return Math.floor(x * 10 + EPS) / 10;
}

export function formatPunkte(x: number | null | undefined, stellen = 2): string {
  if (x === null || x === undefined || Number.isNaN(x)) return '–';
  return x.toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: stellen });
}

export function formatNote(x: number | null | undefined): string {
  if (x === null || x === undefined || Number.isNaN(x)) return '–';
  return x.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/** Kommazahl mit fester Stellenzahl, z. B. 10,50 */
export function formatExakt(x: number | null | undefined, stellen = 2): string {
  if (x === null || x === undefined || Number.isNaN(x)) return '–';
  return x.toLocaleString('de-DE', { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
}

/**
 * Punkte → Note als Kommazahl nach der üblichen Umrechnung Note = (17 − Punkte) / 3,
 * begrenzt auf 1,0 bis 6,0 (z. B. 11 P → 2,00; 10,5 P → 2,17). Nur zur Orientierung.
 */
export function punkteZuNoteDezimal(p: number): number {
  return Math.min(6, Math.max(1, (17 - p) / 3));
}

/** Punkte → klassische Note (1 bis 6) mit Tendenz, z. B. 11 → "2" (§ 19 Abs. 1) */
export function punkteZuNote(p: number): string {
  const r = rundePunkte(p);
  if (r <= 0) return '6';
  const tabelle = ['6', '5-', '5', '5+', '4-', '4', '4+', '3-', '3', '3+', '2-', '2', '2+', '1-', '1', '1+'];
  return tabelle[Math.min(15, r)];
}

export interface HalbjahrErgebnis {
  /** Gewichteter Schnitt der kleinen Leistungsnachweise (ungerundet) */
  kleinSchnitt: number | null;
  schulaufgaben: number[];
  /** Ungerundetes Halbjahresergebnis */
  roh: number | null;
  /** Gerundetes Halbjahresergebnis (oder festgesetzter Wert) */
  punkte: number | null;
  /** true, wenn das Ergebnis manuell als offizieller Wert eingetragen wurde */
  fest: boolean;
  anzahlNoten: number;
}

export function kleinSchnitt(noten: Note[]): number | null {
  const klein = noten.filter((n) => n.art === 'klein' && n.gewicht > 0);
  const summeGewicht = klein.reduce((s, n) => s + n.gewicht, 0);
  if (summeGewicht === 0) return null;
  return klein.reduce((s, n) => s + n.punkte * n.gewicht, 0) / summeGewicht;
}

/** Halbjahresergebnis nach § 21 FOBOSO */
export function halbjahrAusNoten(noten: Note[]): Omit<HalbjahrErgebnis, 'fest'> {
  const ks = kleinSchnitt(noten);
  const sa = noten.filter((n) => n.art === 'schulaufgabe').map((n) => n.punkte);
  const teile = [...sa, ...(ks === null ? [] : [ks])];
  const roh = teile.length === 0 ? null : teile.reduce((s, x) => s + x, 0) / teile.length;
  return {
    kleinSchnitt: ks,
    schulaufgaben: sa,
    roh,
    punkte: roh === null ? null : rundePunkte(roh),
    anzahlNoten: noten.length,
  };
}

export function halbjahrErgebnis(fach: Fach, hj: HalbjahrKey): HalbjahrErgebnis {
  const basis = halbjahrAusNoten(fach.noten[hj]);
  const fest = fach.hjFest[hj];
  if (fest !== null && fest !== undefined) {
    return { ...basis, punkte: fest, fest: true };
  }
  return { ...basis, fest: false };
}

/** Tatsächliches Prüfungsergebnis (§ 35 Abs. 2), null solange nicht alle Teile vorliegen */
export function pruefungsErgebnis(fach: Fach): number | null {
  if (fach.pruefung === null) return null;
  if (!fach.muendlichePruefung) return fach.pruefung;
  if (fach.pruefungMuendlich === null) return null;
  return rundePunkte((2 * fach.pruefung + fach.pruefungMuendlich) / 3);
}

/**
 * Prüfungswert für die Berechnung: tatsächliches Ergebnis, sonst das erwartete,
 * sonst (falls nur die mündliche Prüfung fehlt) das schriftliche Ergebnis als Schätzung.
 */
export function pruefungsWert(fach: Fach): { punkte: number | null; prognose: boolean } {
  const echt = pruefungsErgebnis(fach);
  if (echt !== null) return { punkte: echt, prognose: false };
  if (fach.pruefungErwartet !== null && fach.pruefungErwartet !== undefined)
    return { punkte: fach.pruefungErwartet, prognose: true };
  if (fach.pruefung !== null) return { punkte: fach.pruefung, prognose: true };
  return { punkte: null, prognose: false };
}

/** Seminarpunktzahl nach § 17 Abs. 2 (eine Teilleistung mit 0 Punkten → 0 Punkte) */
export function seminarPunkte(e: Einstellungen): number | null {
  const s = e.seminar;
  if (s.fest !== null) return s.fest;
  if (s.phase === null || s.arbeit === null || s.gespraech === null) return null;
  if (s.phase === 0 || s.arbeit === 0 || s.gespraech === 0) return 0;
  return rundePunkte((2 * s.phase + 2 * s.arbeit + s.gespraech) / 5);
}

/** Wird die 2. Fremdsprache in der 13 als Fach geführt? */
export function fsIn13(e: Einstellungen): boolean {
  return e.fremdsprache.nachweis === 'unterricht13' || e.fremdsprache.in13Belegt;
}

/** Fächer der Jahrgangsstufe 13, die angezeigt und eingebracht werden */
export function aktiveFaecher(daten: AppDaten): Fach[] {
  return daten.faecher.filter((f) => !f.nurAllgemein || fsIn13(daten.einstellungen));
}

/**
 * Gesamtergebnis eines Fachs (§ 35 Abs. 3) aus den eingebrachten Halbjahresergebnissen:
 * Prüfungsfach: (13/1 + 13/2 + 2 × Prüfung) / 4, sonst Schnitt der Halbjahre; gestrichene
 * Halbjahre zählen nicht mit.
 */
export function gesamtergebnis(fach: Fach, gestrichen: ReadonlySet<HalbjahrKey> = new Set()): { roh: number | null; punkte: number | null } {
  const werte: { p: number; g: number }[] = [];
  for (const hj of HALBJAHRE) {
    if (gestrichen.has(hj)) continue;
    const e = halbjahrErgebnis(fach, hj).punkte;
    if (e !== null) werte.push({ p: e, g: 1 });
  }
  if (fach.pruefungsfach) {
    const pw = pruefungsWert(fach).punkte;
    if (pw !== null) werte.push({ p: pw, g: 2 });
  }
  const g = werte.reduce((s, w) => s + w.g, 0);
  if (g === 0) return { roh: null, punkte: null };
  const roh = werte.reduce((s, w) => s + w.p * w.g, 0) / g;
  return { roh, punkte: rundePunkte(roh) };
}

/**
 * Gesamtergebnis für die Anzeige: Ist das bisher einzige Ergebnis eines Fachs vorläufig gestrichen,
 * zeigt es trotzdem den aktuellen Stand statt „offen“ (höchstens ein Halbjahr kann wegfallen).
 */
export function gesamtergebnisAnzeige(fach: Fach, gestrichen?: ReadonlySet<HalbjahrKey>) {
  const g = gesamtergebnis(fach, gestrichen);
  return g.punkte === null ? gesamtergebnis(fach) : g;
}

export interface Slot {
  fachId: string;
  fachName: string;
  hj: HalbjahrKey;
  punkte: number;
}

export interface Einbringung {
  eingebracht: Slot[];
  gestrichen: Slot[];
  /** Anzahl Halbjahresergebnisse, die noch fehlen */
  fehlend: number;
  /** Wie viele Ergebnisse insgesamt gestrichen werden dürfen */
  streichbar: number;
}

export function istPflicht(f: Fach, e: Einstellungen): boolean {
  return f.pflichtEinbringung || (f.nurAllgemein && e.abschluss === 'allgemein' && e.fremdsprache.nachweis === 'unterricht13');
}

/**
 * Optimale Einbringung: Es werden die schwächsten Halbjahresergebnisse gestrichen,
 * höchstens `maxStreichenProFach` pro Fach und nie bei Pflichtfächern.
 * Das ist optimal, weil pro Fach nur das jeweils schwächste Ergebnis in Frage kommt
 * und dann global die schwächsten Kandidaten gewählt werden.
 */
export function berechneEinbringung(faecher: Fach[], e: Einstellungen): Einbringung {
  const vorhanden: Slot[] = [];
  let fehlend = 0;
  for (const f of faecher) {
    for (const hj of HALBJAHRE) {
      const p = halbjahrErgebnis(f, hj).punkte;
      if (p === null) fehlend++;
      else vorhanden.push({ fachId: f.id, fachName: f.name, hj, punkte: p });
    }
  }
  const gesamtSlots = faecher.length * 2;
  const streichbar = Math.max(0, gesamtSlots - e.anzahlEinbringen);
  // Bei unvollständigen Daten anteilig streichen, damit die Prognose nicht zu optimistisch wird.
  const k =
    gesamtSlots === 0 ? 0 : Math.min(streichbar, Math.floor((streichbar * vorhanden.length) / gesamtSlots + EPS));

  const pflicht = new Set(faecher.filter((f) => istPflicht(f, e)).map((f) => f.id));
  const kandidatenProFach = new Map<string, Slot[]>();
  for (const s of vorhanden) {
    if (pflicht.has(s.fachId)) continue;
    const liste = kandidatenProFach.get(s.fachId) ?? [];
    liste.push(s);
    kandidatenProFach.set(s.fachId, liste);
  }
  const kandidaten: Slot[] = [];
  for (const liste of kandidatenProFach.values()) {
    liste.sort((a, b) => a.punkte - b.punkte);
    kandidaten.push(...liste.slice(0, Math.max(0, e.maxStreichenProFach)));
  }
  kandidaten.sort((a, b) => a.punkte - b.punkte);
  const gestrichen = kandidaten.slice(0, k);
  const gestrichenSet = new Set(gestrichen);
  const eingebracht = vorhanden.filter((s) => !gestrichenSet.has(s));
  return { eingebracht, gestrichen, fehlend, streichbar };
}

/** Gestrichene Halbjahre je Fach (für Gesamtergebnisse) */
export function gestrichenProFach(einbringung: Einbringung): Map<string, Set<HalbjahrKey>> {
  const m = new Map<string, Set<HalbjahrKey>>();
  for (const s of einbringung.gestrichen) {
    const set = m.get(s.fachId) ?? new Set<HalbjahrKey>();
    set.add(s.hj);
    m.set(s.fachId, set);
  }
  return m;
}

export interface AbiPosten {
  name: string;
  punkte: number;
  faktor: number;
  prognose: boolean;
}

/** Ein Bestandteil des Abschlussergebnisses außer den 16 Halbjahresergebnissen */
interface Bestandteil {
  name: string;
  faktor: number;
  /** tatsächlicher Wert */
  echt: number | null;
  /** Wert für die Prognose (tatsächlich oder erwartet) */
  wert: number | null;
  prognose: boolean;
  fachId?: string;
  istPruefung: boolean;
}

function bestandteile(daten: AppDaten): Bestandteil[] {
  const e = daten.einstellungen;
  const liste: Bestandteil[] = [];
  for (const f of aktiveFaecher(daten)) {
    if (!f.pruefungsfach) continue;
    const pw = pruefungsWert(f);
    liste.push({ name: f.name, faktor: e.pruefungsFaktor, echt: pruefungsErgebnis(f), wert: pw.punkte, prognose: pw.prognose, fachId: f.id, istPruefung: true });
  }
  const sem = seminarPunkte(e);
  liste.push({ name: 'Seminar', faktor: 2, echt: sem, wert: sem, prognose: false, istPruefung: false });
  if (e.abschluss === 'allgemein') {
    const fs = e.fremdsprache;
    if (fs.nachweis === 'fortgefuehrt12') {
      liste.push({ name: '2. Fremdsprache 12/1', faktor: 1, echt: fs.h12_1, wert: fs.h12_1, prognose: false, istPruefung: false });
      liste.push({ name: '2. Fremdsprache 12/2', faktor: 1, echt: fs.h12_2, wert: fs.h12_2, prognose: false, istPruefung: false });
    } else if (fs.nachweis === 'ergaenzungspruefung') {
      liste.push({ name: 'Ergänzungsprüfung 2. Fremdsprache', faktor: 2, echt: fs.ergaenzung, wert: fs.ergaenzung, prognose: false, istPruefung: false });
    }
  }
  return liste;
}

export interface AbiErgebnis {
  einbringung: Einbringung;
  pruefungen: (AbiPosten & { fachId: string })[];
  /** Seminar, 2. Fremdsprache aus der 12 bzw. Ergänzungsprüfung */
  extras: AbiPosten[];
  /** erreichte Punktsumme (bisher bekannte Teile) */
  E: number;
  /** höchstmögliche Punktsumme der bisher bekannten Teile */
  M: number;
  /** höchstmögliche Punktsumme bei vollständigen Daten (390 bzw. 420) */
  MGesamt: number;
  /** Ungerundete Durchschnittsnote */
  noteRoh: number | null;
  /** Durchschnittsnote (abgeschnitten auf 1 Nachkommastelle, min. 1,0) */
  note: number | null;
  vollstaendig: boolean;
  enthaeltPrognose: boolean;
  /** Noch fehlende Bestandteile (Namen) */
  fehlendePruefungen: string[];
  fehlendeExtras: string[];
}

export function noteAusPunkten(E: number, M: number): { roh: number; note: number } | null {
  if (M <= 0) return null;
  const roh = 17 / 3 - (5 * E) / M;
  const note = Math.max(1, abschneiden1(roh));
  return { roh, note };
}

export function berechneAbi(daten: AppDaten): AbiErgebnis {
  const e = daten.einstellungen;
  const faecher = aktiveFaecher(daten);
  const einbringung = berechneEinbringung(faecher, e);
  const teile = bestandteile(daten);

  const pruefungen: AbiErgebnis['pruefungen'] = [];
  const extras: AbiPosten[] = [];
  const fehlendePruefungen: string[] = [];
  const fehlendeExtras: string[] = [];
  for (const t of teile) {
    if (t.wert === null) {
      (t.istPruefung ? fehlendePruefungen : fehlendeExtras).push(t.name);
      continue;
    }
    const posten = { name: t.name, punkte: t.wert, faktor: t.faktor, prognose: t.prognose };
    if (t.istPruefung) pruefungen.push({ ...posten, fachId: t.fachId! });
    else extras.push(posten);
  }

  const summe = (xs: { punkte: number; faktor: number }[]) => xs.reduce((s, x) => s + x.punkte * x.faktor, 0);
  const E = einbringung.eingebracht.reduce((s, x) => s + x.punkte, 0) + summe(pruefungen) + summe(extras);
  const M =
    15 * einbringung.eingebracht.length +
    pruefungen.reduce((s, x) => s + 15 * x.faktor, 0) +
    extras.reduce((s, x) => s + 15 * x.faktor, 0);
  const MGesamt = 15 * e.anzahlEinbringen + teile.reduce((s, t) => s + 15 * t.faktor, 0);

  const n = noteAusPunkten(E, M);
  const vollstaendig = einbringung.fehlend === 0 && fehlendePruefungen.length === 0 && fehlendeExtras.length === 0;
  const enthaeltPrognose = pruefungen.some((p) => p.prognose);
  return {
    einbringung,
    pruefungen,
    extras,
    E,
    M,
    MGesamt,
    noteRoh: n?.roh ?? null,
    note: n?.note ?? null,
    vollstaendig,
    enthaeltPrognose,
    fehlendePruefungen,
    fehlendeExtras,
  };
}

/** Mindestpunktsumme E, damit die abgeschnittene Note ≤ ziel ist */
export function minPunktsummeFuerNote(ziel: number, M: number): number {
  // floor(10·N)/10 ≤ ziel  ⇔  N < ziel + 0,1  ⇔  E > M·(17/3 − ziel − 0,1)/5
  // (gilt auch für 1,0, da alle N < 1,1 die Note 1,0 ergeben)
  return Math.floor((M * (17 / 3 - ziel - 0.1)) / 5 + EPS) + 1;
}

export interface AbiZiel {
  status: 'sicher' | 'moeglich' | 'unmoeglich' | 'fertig-erreicht' | 'fertig-verfehlt';
  /** Benötigter Punkteschnitt in den noch offenen Leistungen */
  benoetigterSchnitt: number | null;
  offeneHalbjahre: number;
  offenePruefungen: number;
  offeneExtras: number;
  minE: number;
}

/**
 * Welcher Punkteschnitt wird in allen noch offenen Leistungen (fehlende
 * Halbjahresergebnisse, Prüfungen ohne Ergebnis, Seminar, …) gebraucht,
 * um die Zielnote zu erreichen? Erwartete Prüfungsergebnisse gelten hier als offen.
 */
export function abiZiel(daten: AppDaten, ziel: number): AbiZiel {
  const e = daten.einstellungen;
  const einbringung = berechneEinbringung(aktiveFaecher(daten), e);
  const teile = bestandteile(daten);

  let bekannt = einbringung.eingebracht.reduce((s, x) => s + x.punkte, 0);
  const offeneHalbjahre = Math.max(0, e.anzahlEinbringen - einbringung.eingebracht.length);
  let offeneGewichte = offeneHalbjahre;
  let offenePruefungen = 0;
  let offeneExtras = 0;
  for (const t of teile) {
    if (t.echt !== null) bekannt += t.echt * t.faktor;
    else {
      offeneGewichte += t.faktor;
      if (t.istPruefung) offenePruefungen++;
      else offeneExtras++;
    }
  }
  const M = 15 * e.anzahlEinbringen + teile.reduce((s, t) => s + 15 * t.faktor, 0);
  const minE = minPunktsummeFuerNote(ziel, M);
  const rest = minE - bekannt;

  if (offeneGewichte === 0) {
    return { status: rest <= 0 ? 'fertig-erreicht' : 'fertig-verfehlt', benoetigterSchnitt: null, offeneHalbjahre, offenePruefungen, offeneExtras, minE };
  }
  const schnitt = rest / offeneGewichte;
  return {
    status: schnitt <= 0 ? 'sicher' : schnitt > 15 ? 'unmoeglich' : 'moeglich',
    benoetigterSchnitt: Math.max(0, schnitt),
    offeneHalbjahre,
    offenePruefungen,
    offeneExtras,
    minE,
  };
}

export interface FachZiel {
  status: 'sicher' | 'moeglich' | 'unmoeglich';
  /** Mindestpunkte in der nächsten Leistung */
  benoetigt: number | null;
}

/** Wie viele Punkte brauche ich in der nächsten Leistung, um im Halbjahr mindestens `ziel` Punkte zu haben? */
export function fachZiel(noten: Note[], ziel: number, art: Note['art'], gewicht = 1): FachZiel {
  const mit = (p: number) =>
    halbjahrAusNoten([...noten, { id: '_', art, punkte: p, gewicht: art === 'klein' ? gewicht : 1, titel: '', datum: '' }])
      .punkte ?? 0;
  if (mit(0) >= ziel) return { status: 'sicher', benoetigt: 0 };
  for (let p = 1; p <= 15; p++) {
    if (mit(p) >= ziel) return { status: 'moeglich', benoetigt: p };
  }
  return { status: 'unmoeglich', benoetigt: null };
}

/** Gesamtergebnis der 2. Fremdsprache „unter Berücksichtigung aller Halbjahresergebnisse“ (§ 38 Abs. 2) */
export function fsGesamtergebnis(daten: AppDaten): number | null {
  const e = daten.einstellungen;
  const werte: number[] = [];
  if (e.fremdsprache.nachweis === 'fortgefuehrt12') {
    if (e.fremdsprache.h12_1 !== null) werte.push(e.fremdsprache.h12_1);
    if (e.fremdsprache.h12_2 !== null) werte.push(e.fremdsprache.h12_2);
  }
  if (fsIn13(e)) {
    const fs = daten.faecher.find((f) => f.nurAllgemein);
    if (fs) for (const hj of HALBJAHRE) {
      const p = halbjahrErgebnis(fs, hj).punkte;
      if (p !== null) werte.push(p);
    }
  }
  if (!werte.length) return null;
  return rundePunkte(werte.reduce((a, b) => a + b, 0) / werte.length);
}

/** Mindestpunktsumme bei einem bzw. zwei Gesamtergebnissen unter 4 Punkten */
export function mindestSumme(MGesamt: number, anzahlUnter4: number): number {
  if (anzahlUnter4 <= 0) return 0;
  // M = 420: 140 / 168 (§ 35 Abs. 9 und Anlage 4 übereinstimmend).
  // M = 390: § 35 Abs. 9 nennt 125 / 150, Anlage 4 Nr. 3.2 nennt 130 / 156 → strengerer Wert.
  if (MGesamt >= 420) return anzahlUnter4 === 1 ? 140 : 168;
  return anzahlUnter4 === 1 ? 130 : 156;
}

export type PruefStatus = 'ok' | 'warnung' | 'kritisch' | 'offen';

export interface BestehensCheck {
  titel: string;
  status: PruefStatus;
  text: string;
}

/** Bestehensregeln nach § 35 Abs. 9, Anlage 4 Nr. 3.2 und § 38 Abs. 2 FOBOSO (ohne Gewähr) */
export function bestehensChecks(daten: AppDaten): BestehensCheck[] {
  const e = daten.einstellungen;
  const faecher = aktiveFaecher(daten);
  const abi = berechneAbi(daten);
  const gestrichen = gestrichenProFach(abi.einbringung);
  const checks: BestehensCheck[] = [];

  // 1. Prüfungen: höchstens 2 unter 4 Punkten, keine mit 0 Punkten
  const pr = faecher.filter((f) => f.pruefungsfach).map((f) => ({ f, w: pruefungsWert(f).punkte }));
  const prBekannt = pr.filter((x) => x.w !== null) as { f: Fach; w: number }[];
  const prUnter4 = prBekannt.filter((x) => x.w < 4);
  const prNull = prBekannt.filter((x) => x.w === 0);
  checks.push({
    titel: 'Prüfungen',
    status: prBekannt.length === 0 ? 'offen' : prNull.length > 0 || prUnter4.length > 2 ? 'kritisch' : prUnter4.length > 0 ? 'warnung' : 'ok',
    text:
      prBekannt.length === 0
        ? 'Noch keine (erwarteten) Prüfungsergebnisse eingetragen.'
        : prNull.length > 0
          ? `0 Punkte in ${prNull.map((x) => x.f.name).join(', ')} – damit ist das Abitur nicht bestanden.`
          : `${prUnter4.length} von höchstens 2 Prüfungsergebnissen unter 4 Punkten` +
            (prUnter4.length ? ` (${prUnter4.map((x) => x.f.name).join(', ')})` : '') +
            '. Keine Prüfung darf 0 Punkte haben.',
  });

  // 2. Gesamtergebnisse (inkl. Seminar): höchstens 2 unter 4 Punkten, 0 Punkte zählen doppelt
  const ge = faecher
    .map((f) => ({ name: f.name, g: gesamtergebnis(f, gestrichen.get(f.id)).punkte }))
    .concat([{ name: 'Seminar', g: seminarPunkte(e) }])
    .filter((x): x is { name: string; g: number } => x.g !== null);
  const geUnter4 = ge.filter((x) => x.g < 4);
  const geZaehler = geUnter4.reduce((s, x) => s + (x.g === 0 ? 2 : 1), 0);
  checks.push({
    titel: 'Gesamtergebnisse',
    status: ge.length === 0 ? 'offen' : geZaehler > 2 ? 'kritisch' : geZaehler > 0 ? 'warnung' : 'ok',
    text:
      ge.length === 0
        ? 'Noch keine Noten eingetragen.'
        : `${geZaehler} von höchstens 2 Gesamtergebnissen unter 4 Punkten (0 Punkte zählen doppelt)` +
          (geUnter4.length ? `: ${geUnter4.map((x) => `${x.name} (${x.g})`).join(', ')}` : '.'),
  });

  // 3. Mindestpunktsumme bei Gesamtergebnissen unter 4 Punkten
  if (geZaehler > 0 && geZaehler <= 2) {
    const min = mindestSumme(abi.MGesamt, geZaehler);
    const hochgerechnet = abi.M > 0 ? (abi.E * abi.MGesamt) / abi.M : 0;
    const wert = abi.vollstaendig ? abi.E : hochgerechnet;
    checks.push({
      titel: 'Mindestpunktzahl',
      status: wert >= min ? (abi.vollstaendig ? 'ok' : 'warnung') : 'kritisch',
      text: `Bei ${geZaehler} Gesamtergebnis${geZaehler > 1 ? 'sen' : ''} unter 4 Punkten brauchst du mindestens ${min} von ${abi.MGesamt} Punkten. ${
        abi.vollstaendig ? `Du hast ${formatPunkte(abi.E)}.` : `Hochgerechnet: ${formatPunkte(hochgerechnet, 0)}.`
      }`,
    });
  }

  // 4. Allgemeine Hochschulreife: Mindestleistungen in der 2. Fremdsprache (§ 38 Abs. 2 Satz 3)
  if (e.abschluss === 'allgemein') {
    const fs = e.fremdsprache;
    const fach = daten.faecher.find((f) => f.nurAllgemein);
    const teil: { name: string; wert: number | null }[] = [];
    if (fs.nachweis === 'fortgefuehrt12') teil.push({ name: '12/2', wert: fs.h12_2 });
    if (fs.nachweis === 'unterricht13') teil.push({ name: '13/2', wert: fach ? halbjahrErgebnis(fach, 'h2').punkte : null });
    if (fs.nachweis === 'ergaenzungspruefung') teil.push({ name: 'Ergänzungsprüfung', wert: fs.ergaenzung });
    else teil.push({ name: 'Gesamtergebnis', wert: fsGesamtergebnis(daten) });
    const bekannt = teil.filter((t) => t.wert !== null) as { name: string; wert: number }[];
    const zuWenig = bekannt.filter((t) => t.wert < 4);
    checks.push({
      titel: '2. Fremdsprache (allgemeine HSR)',
      status: zuWenig.length ? 'kritisch' : bekannt.length < teil.length ? 'offen' : 'ok',
      text: zuWenig.length
        ? `Unter 4 Punkten: ${zuWenig.map((t) => `${t.name} (${t.wert})`).join(', ')} – dann gibt es nur die fachgebundene Hochschulreife.`
        : `Mindestens 4 Punkte nötig in: ${teil.map((t) => `${t.name}${t.wert !== null ? ` (${t.wert})` : ''}`).join(', ')}.`,
    });
  }
  return checks;
}

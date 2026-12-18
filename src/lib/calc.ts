/**
 * Rechenregeln für die bayerische Fachoberschule, Jahrgangsstufe 13
 * (Schulordnung für die Berufliche Oberschule – FOBOSO).
 *
 *  - § 21: Aus den Leistungsnachweisen ohne Schulaufgaben wird ein (nach Umfang
 *    gewichteter) Durchschnittswert gebildet. Dieser Durchschnittswert und jede
 *    einzelne Schulaufgabe des Halbjahres haben gleiches Gewicht. Das
 *    Halbjahresergebnis wird auf ganze Punkte gerundet.
 *  - Anlage 4: Durchschnittsnote N = 17/3 − 5 · E / M (E = erreichte, M = höchstens
 *    erreichbare Punktsumme), auf eine Nachkommastelle ohne Rundung; Werte unter
 *    1,0 werden zu 1,0.
 *  - Einbringung: 16 Halbjahresergebnisse aus 13/1 und 13/2, höchstens eines pro
 *    Fach darf gestrichen werden; Prüfungsergebnisse zählen doppelt.
 */
import type { AppDaten, Einstellungen, Fach, HalbjahrKey, Note } from './types';
import { HALBJAHRE } from './types';

const EPS = 1e-9;

/** Kaufmännisch runden (x,5 → aufrunden) */
export function rundePunkte(x: number): number {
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

/** Punkte → klassische Note (1 bis 6) mit Tendenz, z. B. 11 → "2+" */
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

/** Prüfungswert für die Berechnung: tatsächliches Ergebnis, sonst erwartetes */
export function pruefungsWert(fach: Fach): { punkte: number | null; prognose: boolean } {
  if (fach.pruefung !== null && fach.pruefung !== undefined) return { punkte: fach.pruefung, prognose: false };
  if (fach.pruefungErwartet !== null && fach.pruefungErwartet !== undefined)
    return { punkte: fach.pruefungErwartet, prognose: true };
  return { punkte: null, prognose: false };
}

/**
 * Gesamtergebnis eines Fachs (für die Bestehensregeln):
 * Prüfungsfach: (13/1 + 13/2 + 2 × Prüfung) / 4, sonst (13/1 + 13/2) / 2, jeweils gerundet.
 */
export function gesamtergebnis(fach: Fach): { roh: number | null; punkte: number | null } {
  const werte: { p: number; g: number }[] = [];
  for (const hj of HALBJAHRE) {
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

/** Fächer, die für den gewählten Abschluss zählen */
export function aktiveFaecher(daten: AppDaten): Fach[] {
  return daten.faecher.filter((f) => !(f.nurAllgemein && daten.einstellungen.abschluss !== 'allgemein'));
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

export function istPflicht(f: Fach, e: Einstellungen): boolean {
  return f.pflichtEinbringung || (f.nurAllgemein && e.abschluss === 'allgemein');
}

export interface AbiPosten {
  name: string;
  punkte: number;
  faktor: number;
  prognose: boolean;
}

export interface AbiErgebnis {
  einbringung: Einbringung;
  pruefungen: (AbiPosten & { fachId: string })[];
  extras: AbiPosten[];
  /** erreichte Punktsumme (bisher bekannte Teile) */
  E: number;
  /** höchstmögliche Punktsumme der bisher bekannten Teile */
  M: number;
  /** höchstmögliche Punktsumme bei vollständigen Daten */
  MGesamt: number;
  /** Ungerundete Durchschnittsnote */
  noteRoh: number | null;
  /** Durchschnittsnote (abgeschnitten auf 1 Nachkommastelle, min. 1,0) */
  note: number | null;
  vollstaendig: boolean;
  enthaeltPrognose: boolean;
  /** Fehlende Prüfungen (Fachnamen) */
  fehlendePruefungen: string[];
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

  const pruefungen: AbiErgebnis['pruefungen'] = [];
  const fehlendePruefungen: string[] = [];
  let anzahlPruefungsfaecher = 0;
  for (const f of faecher) {
    if (!f.pruefungsfach) continue;
    anzahlPruefungsfaecher++;
    const pw = pruefungsWert(f);
    if (pw.punkte === null) fehlendePruefungen.push(f.name);
    else pruefungen.push({ fachId: f.id, name: f.name, punkte: pw.punkte, faktor: e.pruefungsFaktor, prognose: pw.prognose });
  }

  const extras: AbiPosten[] = [];
  let extraMax = 0;
  let extrasFehlend = false;
  if (e.zusatz.aktiv) {
    extraMax += 15 * e.zusatz.faktor;
    if (e.zusatz.punkte !== null) extras.push({ name: e.zusatz.name, punkte: e.zusatz.punkte, faktor: e.zusatz.faktor, prognose: false });
    else extrasFehlend = true;
  }
  if (e.abschluss === 'allgemein' && e.ergaenzungspruefung.aktiv) {
    extraMax += 15 * e.pruefungsFaktor;
    if (e.ergaenzungspruefung.punkte !== null)
      extras.push({ name: 'Ergänzungsprüfung 2. Fremdsprache', punkte: e.ergaenzungspruefung.punkte, faktor: e.pruefungsFaktor, prognose: false });
    else extrasFehlend = true;
  }

  const summe = (xs: { punkte: number; faktor: number }[]) => xs.reduce((s, x) => s + x.punkte * x.faktor, 0);
  const E =
    einbringung.eingebracht.reduce((s, x) => s + x.punkte, 0) + summe(pruefungen) + summe(extras);
  const M =
    15 * einbringung.eingebracht.length +
    pruefungen.reduce((s, x) => s + 15 * x.faktor, 0) +
    extras.reduce((s, x) => s + 15 * x.faktor, 0);
  const MGesamt = 15 * e.anzahlEinbringen + 15 * e.pruefungsFaktor * anzahlPruefungsfaecher + extraMax;

  const n = noteAusPunkten(E, M);
  const vollstaendig = einbringung.fehlend === 0 && fehlendePruefungen.length === 0 && !extrasFehlend;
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
 * Halbjahresergebnisse, Prüfungen ohne Ergebnis, offene Zusatzleistungen) gebraucht,
 * um die Zielnote zu erreichen? Erwartete Prüfungsergebnisse gelten hier als offen.
 */
export function abiZiel(daten: AppDaten, ziel: number): AbiZiel {
  const e = daten.einstellungen;
  const faecher = aktiveFaecher(daten);
  const einbringung = berechneEinbringung(faecher, e);

  // Bei vollständigen Halbjahren steht die Einbringung fest; sonst: offene Plätze
  const eingebrachtSumme = einbringung.eingebracht.reduce((s, x) => s + x.punkte, 0);
  const offeneHalbjahre = Math.max(0, e.anzahlEinbringen - einbringung.eingebracht.length);

  let bekannt = eingebrachtSumme;
  let offeneGewichte = offeneHalbjahre;
  let offenePruefungen = 0;
  for (const f of faecher) {
    if (!f.pruefungsfach) continue;
    if (f.pruefung !== null) bekannt += f.pruefung * e.pruefungsFaktor;
    else {
      offenePruefungen++;
      offeneGewichte += e.pruefungsFaktor;
    }
  }
  let offeneExtras = 0;
  if (e.zusatz.aktiv) {
    if (e.zusatz.punkte !== null) bekannt += e.zusatz.punkte * e.zusatz.faktor;
    else {
      offeneExtras++;
      offeneGewichte += e.zusatz.faktor;
    }
  }
  if (e.abschluss === 'allgemein' && e.ergaenzungspruefung.aktiv) {
    if (e.ergaenzungspruefung.punkte !== null) bekannt += e.ergaenzungspruefung.punkte * e.pruefungsFaktor;
    else {
      offeneExtras++;
      offeneGewichte += e.pruefungsFaktor;
    }
  }

  const anzahlPruef = faecher.filter((f) => f.pruefungsfach).length;
  const M =
    15 * e.anzahlEinbringen +
    15 * e.pruefungsFaktor * anzahlPruef +
    (e.zusatz.aktiv ? 15 * e.zusatz.faktor : 0) +
    (e.abschluss === 'allgemein' && e.ergaenzungspruefung.aktiv ? 15 * e.pruefungsFaktor : 0);
  const minE = minPunktsummeFuerNote(ziel, M);
  const rest = minE - bekannt;

  if (offeneGewichte === 0) {
    return {
      status: rest <= 0 ? 'fertig-erreicht' : 'fertig-verfehlt',
      benoetigterSchnitt: null,
      offeneHalbjahre,
      offenePruefungen,
      offeneExtras,
      minE,
    };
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

export type PruefStatus = 'ok' | 'warnung' | 'kritisch' | 'offen';

export interface BestehensCheck {
  titel: string;
  status: PruefStatus;
  text: string;
}

/**
 * Vereinfachte Bestehensregeln (ohne Gewähr):
 *  - höchstens 2 Prüfungsergebnisse unter 4 Punkten; bei einer 0 darf kein weiteres unter 4 liegen
 *  - höchstens 2 Gesamtergebnisse unter 4 Punkten; 0 Punkte zählen doppelt
 *  - Durchschnittsnote höchstens 4,0
 */
export function bestehensChecks(daten: AppDaten): BestehensCheck[] {
  const faecher = aktiveFaecher(daten);
  const checks: BestehensCheck[] = [];

  const pr = faecher.filter((f) => f.pruefungsfach).map((f) => ({ f, w: pruefungsWert(f).punkte }));
  const prBekannt = pr.filter((x) => x.w !== null) as { f: Fach; w: number }[];
  const prUnter4 = prBekannt.filter((x) => x.w < 4);
  const prNull = prBekannt.filter((x) => x.w === 0);
  let prStatus: PruefStatus;
  if (prBekannt.length === 0) prStatus = 'offen';
  else if (prUnter4.length > 2 || (prNull.length > 0 && prUnter4.length > 1)) prStatus = 'kritisch';
  else if (prUnter4.length > 0) prStatus = 'warnung';
  else prStatus = 'ok';
  checks.push({
    titel: 'Prüfungen',
    status: prStatus,
    text:
      prBekannt.length === 0
        ? 'Noch keine (erwarteten) Prüfungsergebnisse eingetragen.'
        : `${prUnter4.length} von höchstens 2 Prüfungsergebnissen unter 4 Punkten` +
          (prUnter4.length ? ` (${prUnter4.map((x) => x.f.name).join(', ')})` : '') +
          (prNull.length ? '. Bei 0 Punkten darf kein weiteres unter 4 liegen.' : '.'),
  });

  const ge = faecher.map((f) => ({ f, g: gesamtergebnis(f).punkte })).filter((x) => x.g !== null) as {
    f: Fach;
    g: number;
  }[];
  const geUnter4 = ge.filter((x) => x.g < 4);
  const geZaehler = geUnter4.reduce((s, x) => s + (x.g === 0 ? 2 : 1), 0);
  checks.push({
    titel: 'Gesamtergebnisse',
    status: ge.length === 0 ? 'offen' : geZaehler > 2 ? 'kritisch' : geZaehler > 0 ? 'warnung' : 'ok',
    text:
      ge.length === 0
        ? 'Noch keine Noten eingetragen.'
        : `${geZaehler} von höchstens 2 Gesamtergebnissen unter 4 Punkten (0 Punkte zählen doppelt)` +
          (geUnter4.length ? `: ${geUnter4.map((x) => `${x.f.name} (${x.g})`).join(', ')}` : ''),
  });

  const abi = berechneAbi(daten);
  checks.push({
    titel: 'Durchschnittsnote',
    status: abi.note === null ? 'offen' : abi.note > 4 ? 'kritisch' : abi.note > 3.7 ? 'warnung' : 'ok',
    text:
      abi.note === null
        ? 'Noch nicht berechenbar.'
        : `Aktuell ${formatNote(abi.note)} (muss mindestens 4,0 sein).`,
  });
  return checks;
}

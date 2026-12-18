import { useState } from 'react';
import { Card, PunkteChip, PunkteSelect, StatusBadge } from '../components/ui';
import {
  abiZiel,
  aktiveFaecher,
  berechneAbi,
  bestehensChecks,
  formatNote,
  formatPunkte,
  halbjahrErgebnis,
  istPflicht,
} from '../lib/calc';
import type { AppDaten } from '../lib/types';
import { HALBJAHRE } from '../lib/types';
import type { Updater } from '../store';

const ZIELNOTEN = Array.from({ length: 31 }, (_, i) => Math.round((1 + i * 0.1) * 10) / 10);

export function AbiturSeite({ daten, update }: { daten: AppDaten; update: Updater; navigate: (p: string) => void }) {
  const e = daten.einstellungen;
  const abi = berechneAbi(daten);
  const faecher = aktiveFaecher(daten);
  const checks = bestehensChecks(daten);
  const gestrichen = new Set(abi.einbringung.gestrichen.map((s) => `${s.fachId}:${s.hj}`));
  const [ziel, setZiel] = useState(2.0);
  const z = abiZiel(daten, ziel);
  const hjSumme = abi.einbringung.eingebracht.reduce((s, x) => s + x.punkte, 0);

  return (
    <div className="stack">
      <h1>Abitur</h1>
      <div className="hero-grid">
        <Card className="hero">
          <div className="hero-label">
            Durchschnittsnote {abi.vollstaendig ? '' : '(Hochrechnung aus den bisherigen Ergebnissen)'}
          </div>
          <div className="hero-wert">{formatNote(abi.note)}</div>
          <div className="hero-sub">
            N = 17/3 − 5 · E / M = 17/3 − 5 · {abi.E} / {abi.M || 'M'}
            {abi.noteRoh !== null && <> = {abi.noteRoh.toLocaleString('de-DE', { maximumFractionDigits: 3 })}</>}
          </div>
          <p className="formel muted">
            Die Note wird auf eine Nachkommastelle abgeschnitten (nicht gerundet). Werte unter 1,0 ergeben 1,0.
          </p>
        </Card>

        <Card titel="Zielrechner" className="zielrechner">
          <label className="feld">
            <span>Wunsch-Abischnitt</span>
            <select value={String(ziel)} onChange={(ev) => setZiel(Number(ev.target.value))}>
              {ZIELNOTEN.map((n) => (
                <option key={n} value={n}>
                  {formatNote(n)}
                </option>
              ))}
            </select>
          </label>
          <div className={`ziel-ergebnis ziel-${z.status}`}>
            {z.status === 'sicher' && <>Schon sicher erreicht – egal wie die offenen Leistungen ausfallen.</>}
            {z.status === 'moeglich' && (
              <>
                Du brauchst im Schnitt <strong>{formatPunkte(z.benoetigterSchnitt, 1)} Punkte</strong> in den offenen Leistungen.
              </>
            )}
            {z.status === 'unmoeglich' && <>Leider nicht mehr erreichbar – dafür wären über 15 Punkte im Schnitt nötig.</>}
            {z.status === 'fertig-erreicht' && <>Erreicht! 🎉</>}
            {z.status === 'fertig-verfehlt' && <>Alle Ergebnisse stehen fest – dieses Ziel ist nicht erreicht.</>}
          </div>
          <p className="muted">
            Benötigt: mindestens {z.minE} Punkte insgesamt. Offen: {z.offeneHalbjahre} Halbjahresergebnisse, {z.offenePruefungen}{' '}
            Prüfungen (zählen {formatPunkte(e.pruefungsFaktor)}-fach)
            {z.offeneExtras > 0 && <>, {z.offeneExtras} weitere Leistung(en)</>}. Erwartete Prüfungsergebnisse gelten hier als offen.
          </p>
        </Card>
      </div>

      <Card titel="Einbringung der Halbjahresergebnisse">
        <p className="muted">
          {e.anzahlEinbringen} Halbjahresergebnisse werden eingebracht. Automatisch gestrichen werden die schwächsten – höchstens{' '}
          {e.maxStreichenProFach} pro Fach, nie in Pflichtfächern
          {e.abschluss === 'allgemein' && ' (die 2. Fremdsprache muss für die allgemeine Hochschulreife eingebracht werden)'}.
        </p>
        <div className="tabelle-wrap">
          <table className="tabelle">
            <thead>
              <tr>
                <th scope="col">Fach</th>
                <th scope="col" className="num">13/1</th>
                <th scope="col" className="num">13/2</th>
              </tr>
            </thead>
            <tbody>
              {faecher.map((f) => (
                <tr key={f.id}>
                  <th scope="row">
                    <a href={`#/fach/${f.id}`}>{f.name}</a>
                    {istPflicht(f, e) && <span className="tag">Pflicht</span>}
                  </th>
                  {HALBJAHRE.map((hj) => (
                    <td key={hj} className="num">
                      <PunkteChip punkte={halbjahrErgebnis(f, hj).punkte} gestrichen={gestrichen.has(`${f.id}:${hj}`)} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Eingebracht</th>
                <td className="num" colSpan={2}>
                  {abi.einbringung.eingebracht.length} Ergebnisse · {hjSumme} Punkte
                  {abi.einbringung.fehlend > 0 && <> · {abi.einbringung.fehlend} fehlen noch</>}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>

      <Card titel="Prüfungen & weitere Leistungen">
        <ul className="pruef-liste">
          {faecher
            .filter((f) => f.pruefungsfach)
            .map((f) => (
              <li key={f.id}>
                <span className="pruef-name">{f.name}</span>
                <label className="feld">
                  <span>Ergebnis</span>
                  <PunkteSelect
                    leer="offen"
                    value={f.pruefung}
                    onChange={(v) => update((d) => (d.faecher.find((x) => x.id === f.id)!.pruefung = v))}
                  />
                </label>
                <label className="feld">
                  <span>Erwartet</span>
                  <PunkteSelect
                    leer="–"
                    value={f.pruefungErwartet}
                    onChange={(v) => update((d) => (d.faecher.find((x) => x.id === f.id)!.pruefungErwartet = v))}
                  />
                </label>
              </li>
            ))}
          {e.zusatz.aktiv && (
            <li>
              <span className="pruef-name">
                {e.zusatz.name} <small className="muted">×{formatPunkte(e.zusatz.faktor)}</small>
              </span>
              <label className="feld">
                <span>Ergebnis</span>
                <PunkteSelect leer="offen" value={e.zusatz.punkte} onChange={(v) => update((d) => (d.einstellungen.zusatz.punkte = v))} />
              </label>
            </li>
          )}
          {e.abschluss === 'allgemein' && e.ergaenzungspruefung.aktiv && (
            <li>
              <span className="pruef-name">
                Ergänzungsprüfung 2. FS <small className="muted">×{formatPunkte(e.pruefungsFaktor)}</small>
              </span>
              <label className="feld">
                <span>Ergebnis</span>
                <PunkteSelect
                  leer="offen"
                  value={e.ergaenzungspruefung.punkte}
                  onChange={(v) => update((d) => (d.einstellungen.ergaenzungspruefung.punkte = v))}
                />
              </label>
            </li>
          )}
        </ul>
        <p className="muted">
          Prüfungen zählen {formatPunkte(e.pruefungsFaktor)}-fach. Zusatzleistungen (z. B. Seminar) und die Ergänzungsprüfung kannst du
          in den <a href="#/einstellungen">Einstellungen</a> aktivieren, falls deine Schule sie einrechnet.
        </p>
      </Card>

      <Card titel="Punktsumme">
        <table className="tabelle">
          <tbody>
            <tr>
              <th scope="row">Halbjahresergebnisse ({abi.einbringung.eingebracht.length})</th>
              <td className="num">{hjSumme}</td>
              <td className="num muted">/ {abi.einbringung.eingebracht.length * 15}</td>
            </tr>
            {abi.pruefungen.map((p) => (
              <tr key={p.fachId}>
                <th scope="row">
                  Prüfung {p.name} ({p.punkte} × {formatPunkte(p.faktor)}){p.prognose && <span className="tag">erwartet</span>}
                </th>
                <td className="num">{formatPunkte(p.punkte * p.faktor)}</td>
                <td className="num muted">/ {15 * p.faktor}</td>
              </tr>
            ))}
            {abi.extras.map((p) => (
              <tr key={p.name}>
                <th scope="row">
                  {p.name} ({p.punkte} × {formatPunkte(p.faktor)})
                </th>
                <td className="num">{formatPunkte(p.punkte * p.faktor)}</td>
                <td className="num muted">/ {15 * p.faktor}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Summe E / M</th>
              <td className="num">{formatPunkte(abi.E)}</td>
              <td className="num muted">/ {abi.M}</td>
            </tr>
          </tfoot>
        </table>
        {!abi.vollstaendig && (
          <p className="muted">
            Bei vollständigen Daten ist M = {abi.MGesamt}.
            {abi.fehlendePruefungen.length > 0 && <> Noch ohne Prüfungsergebnis: {abi.fehlendePruefungen.join(', ')}.</>}
          </p>
        )}
      </Card>

      <Card titel="Bestehensregeln">
        <ul className="check-liste">
          {checks.map((c) => (
            <li key={c.titel}>
              <div className="check-kopf">
                <strong>{c.titel}</strong>
                <StatusBadge status={c.status} />
              </div>
              <p className="muted">{c.text}</p>
            </li>
          ))}
        </ul>
        <p className="hinweis">
          Vereinfachte Darstellung der Regeln aus § 35 FOBOSO (u. a. Mindestpunktzahlen sind nicht berücksichtigt). Ohne Gewähr –
          im Zweifel bei deiner Schule nachfragen.
        </p>
      </Card>
    </div>
  );
}

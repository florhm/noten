import { Icon } from '../components/Icon';
import { useState } from 'react';
import { Card, PunkteChip, PunkteSelect, StatusBadge } from '../components/ui';
import { AbiSkala, SegmentBalken, XYLinie } from '../components/visuals';
import { abiSzenario } from '../lib/stats';
import {
  abiZiel,
  aktiveFaecher,
  berechneAbi,
  bestehensChecks,
  formatExakt,
  formatNote,
  formatPunkte,
  halbjahrErgebnis,
  istPflicht,
  pruefungsErgebnis,
  punkteZuNote,
  seminarPunkte,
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
  const szenario = Array.from({ length: 16 }, (_, p) => {
    const n = abiSzenario(daten, p) ?? 5.6;
    return {
      x: p,
      y: n,
      tip: (
        <>
          <strong>Ø {p} Punkte</strong> in den offenen Leistungen
          <br />→ Abischnitt {formatNote(n)}
        </>
      ),
    };
  });
  const pruefSumme = abi.pruefungen.reduce((s, x) => s + x.punkte * x.faktor, 0);
  const extraSumme = abi.extras.reduce((s, x) => s + x.punkte * x.faktor, 0);

  return (
    <div className="stack">
      <div className="seitenkopf-zeile">
        <h1>Abitur</h1>
        <a className="btn btn-sekundaer btn-klein" href="#/druck">
          <Icon name="drucken" groesse={16} /> Zeugnisansicht
        </a>
      </div>
      <div className="hero-grid">
        <Card className="hero">
          <div className="hero-label">
            Durchschnittsnote {abi.vollstaendig ? '' : '(Hochrechnung aus den bisherigen Ergebnissen)'}
          </div>
          <div className="hero-wert">
            {formatNote(abi.note)}
            {abi.noteRoh !== null && <span className="hero-exakt">genau {formatExakt(Math.max(1, abi.noteRoh), 3)}</span>}
          </div>
          <AbiSkala note={abi.note} ziel={ziel} />
          <div className="hero-sub">
            N = 17/3 − 5 · E / M = 17/3 − 5 · {abi.E} / {abi.M || 'M'}
            {abi.noteRoh !== null && <> = {formatExakt(abi.noteRoh, 3)}</>}
            {abi.M > 0 && <> · Punkteschnitt Ø {formatExakt((abi.E / abi.M) * 15)}</>}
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
                Du brauchst im Schnitt <strong>{formatExakt(z.benoetigterSchnitt)} Punkte</strong> in den offenen Leistungen.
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

      <Card titel="Szenario: So hängt dein Abischnitt von den offenen Leistungen ab">
        {szenario.every((p) => p.y === szenario[0].y) ? (
          <p className="muted">Alle Leistungen stehen fest – dein Schnitt ändert sich nicht mehr.</p>
        ) : (
          <>
            <XYLinie
              ariaLabel="Abischnitt in Abhängigkeit vom Punkteschnitt der offenen Leistungen"
              punkte={szenario}
              xMin={0}
              xMax={15}
              yMin={1}
              yMax={Math.max(4.5, ...szenario.map((p) => p.y))}
              yUmkehren
              xTicks={[0, 3, 6, 9, 12, 15]}
              yTicks={[1, 2, 3, 4, 5].filter((t) => t <= Math.max(4.5, ...szenario.map((p) => p.y)))}
              formatY={(v) => formatNote(v)}
              formatX={(v) => `${v} P`}
              beschriftungRechts
              referenzen={[
                { y: ziel, label: `Ziel ${formatNote(ziel)}` },
                { y: 4, label: 'Bestehensgrenze 4,0' },
              ]}
            />
            <p className="muted klein-text">
              Waagrecht: Punkte, die du im Schnitt in allen offenen Leistungen holst (fehlende Halbjahre, Prüfungen ohne Ergebnis). Senkrecht:
              der Abischnitt, der dann herauskommt. Fahr mit dem Finger oder der Maus über die Kurve.
            </p>
          </>
        )}
      </Card>

      <Card titel="Einbringung der Halbjahresergebnisse">
        <p className="muted">
          {e.anzahlEinbringen} Halbjahresergebnisse werden eingebracht. Automatisch gestrichen werden die schwächsten – höchstens{' '}
          {e.maxStreichenProFach} pro Fach, nie in Pflichtfächern
          {e.abschluss === 'allgemein' && e.fremdsprache.nachweis === 'unterricht13' && ' (die 2. Fremdsprache muss für die allgemeine Hochschulreife eingebracht werden)'}.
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
                <td className="fuss-text" colSpan={2}>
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
            .map((f) => {
              const setze = (fn: (x: (typeof daten.faecher)[number]) => void) =>
                update((d) => fn(d.faecher.find((x) => x.id === f.id)!));
              const erg = pruefungsErgebnis(f);
              return (
                <li key={f.id}>
                  <span className="pruef-name">
                    {f.name} <small className="muted">×{formatPunkte(e.pruefungsFaktor)}</small>
                    <label className="check pruef-art">
                      <input type="checkbox" checked={f.muendlichePruefung} onChange={(ev) => setze((x) => (x.muendlichePruefung = ev.target.checked))} />
                      mit mündlicher
                    </label>
                    {erg !== null && f.muendlichePruefung && (
                      <small className="pruef-erg">
                        → {erg} Punkte
                      </small>
                    )}
                  </span>
                  <label className="feld">
                    <span>Schriftlich</span>
                    <PunkteSelect leer="offen" value={f.pruefung} onChange={(v) => setze((x) => (x.pruefung = v))} />
                  </label>
                  {f.muendlichePruefung && (
                    <label className="feld">
                      <span>Mündlich</span>
                      <PunkteSelect leer="offen" value={f.pruefungMuendlich} onChange={(v) => setze((x) => (x.pruefungMuendlich = v))} />
                    </label>
                  )}
                  <label className="feld pruef-erwartet">
                    <span>Erwartet</span>
                    <PunkteSelect leer="–" value={f.pruefungErwartet} onChange={(v) => setze((x) => (x.pruefungErwartet = v))} />
                  </label>
                </li>
              );
            })}
          <li>
            <span className="pruef-name">
              Seminar <small className="muted">×2</small>
            </span>
            <label className="feld">
              <span>Endpunktzahl</span>
              <PunkteSelect
                leer={seminarPunkte(e) === null ? 'offen' : `berechnet: ${seminarPunkte(e)}`}
                value={e.seminar.fest}
                onChange={(v) => update((d) => (d.einstellungen.seminar.fest = v))}
              />
            </label>
            <a className="pruef-link" href="#/einstellungen">
              Teilleistungen eintragen
            </a>
          </li>
          {e.abschluss === 'allgemein' && e.fremdsprache.nachweis === 'fortgefuehrt12' && (
            <li>
              <span className="pruef-name">
                2. Fremdsprache aus der 12 <small className="muted">je ×1</small>
              </span>
              <label className="feld">
                <span>12/1</span>
                <PunkteSelect leer="offen" value={e.fremdsprache.h12_1} onChange={(v) => update((d) => (d.einstellungen.fremdsprache.h12_1 = v))} />
              </label>
              <label className="feld">
                <span>12/2</span>
                <PunkteSelect leer="offen" value={e.fremdsprache.h12_2} onChange={(v) => update((d) => (d.einstellungen.fremdsprache.h12_2 = v))} />
              </label>
            </li>
          )}
          {e.abschluss === 'allgemein' && e.fremdsprache.nachweis === 'ergaenzungspruefung' && (
            <li>
              <span className="pruef-name">
                Ergänzungsprüfung 2. Fremdsprache <small className="muted">×2</small>
              </span>
              <label className="feld">
                <span>Ergebnis</span>
                <PunkteSelect leer="offen" value={e.fremdsprache.ergaenzung} onChange={(v) => update((d) => (d.einstellungen.fremdsprache.ergaenzung = v))} />
              </label>
            </li>
          )}
        </ul>
        <p className="muted">
          Prüfungsergebnis mit mündlicher Prüfung = (2 × schriftlich + mündlich) ÷ 3, in Englisch ist die mündliche Prüfung Pflicht
          (§ 35 Abs. 2 FOBOSO). „Erwartet“ wird nur für die Prognose verwendet. Wie die 2. Fremdsprache zählt, stellst du in den{' '}
          <a href="#/einstellungen">Einstellungen</a> ein.
        </p>
      </Card>

      <Card titel="Punktsumme">
        <SegmentBalken
          gesamt={abi.MGesamt}
          restLabel="noch offen / nicht erreicht"
          segmente={[
            { label: 'Halbjahre', wert: hjSumme, farbe: 'var(--series-1)' },
            { label: 'Prüfungen', wert: pruefSumme, farbe: 'var(--series-2)' },
            ...(abi.extras.length ? [{ label: 'Weitere', wert: extraSumme, farbe: 'var(--series-3)' }] : []),
          ]}
        />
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
            {abi.fehlendeExtras.length > 0 && <> Noch offen: {abi.fehlendeExtras.join(', ')}.</>}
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
          Nach § 35 Abs. 9, Anlage 4 und § 38 FOBOSO. Bei den Mindestpunktzahlen widersprechen sich § 35 (125/150) und Anlage 4
          (130/156) für 390 Punkte, hier gilt der strengere Wert. Ohne Gewähr – im Zweifel bei deiner Schule nachfragen.
        </p>
      </Card>

      <details className="card aufklapp">
        <summary>
          <h2>Notenschlüssel: Punkte ↔ Note</h2>
        </summary>
        <div className="schluessel">
          {Array.from({ length: 16 }, (_, i) => 15 - i).map((p) => (
            <div key={p} className={`chip chip-${p >= 10 ? 'gut' : p >= 5 ? 'mittel' : p >= 4 ? 'knapp' : 'schlecht'}`}>
              <strong>{p}</strong>
              <span>{punkteZuNote(p)}</span>
            </div>
          ))}
        </div>
        <p className="muted klein-text">
          Abischnitt aus dem Punkteschnitt: 15 P → 1,0 · 12 P → 1,6 · 10 P → 2,3 · 8 P → 3,0 · 6 P → 3,6 · 5 P → 4,0 (bei gleichem Schnitt in
          allen Leistungen).
        </p>
      </details>
    </div>
  );
}

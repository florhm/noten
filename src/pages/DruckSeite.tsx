import { Icon } from '../components/Icon';
import { StatusBadge } from '../components/ui';
import {
  aktiveFaecher,
  berechneAbi,
  bestehensChecks,
  formatNote,
  formatPunkte,
  gesamtergebnisAnzeige,
  gestrichenProFach,
  halbjahrErgebnis,
  istPflicht,
  pruefungsWert,
} from '../lib/calc';
import type { AppDaten } from '../lib/types';
import { HALBJAHRE } from '../lib/types';

/** Kompakte, druckoptimierte Zeugnisübersicht */
export function DruckSeite({ daten }: { daten: AppDaten }) {
  const e = daten.einstellungen;
  const abi = berechneAbi(daten);
  const gestr = gestrichenProFach(abi.einbringung);
  const faecher = aktiveFaecher(daten);
  const checks = bestehensChecks(daten);
  const gestrichen = new Set(abi.einbringung.gestrichen.map((s) => `${s.fachId}:${s.hj}`));
  const hjSumme = abi.einbringung.eingebracht.reduce((s, x) => s + x.punkte, 0);
  const stand = new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });

  return (
    <div className="stack druck-seite">
      <div className="seitenkopf-zeile druck-aktionen">
        <a className="btn btn-text" href="#/abitur">
          ← Abitur
        </a>
        <button className="btn btn-primaer" onClick={() => window.print()}>
          <Icon name="drucken" groesse={16} /> Drucken / als PDF speichern
        </button>
      </div>

      <article className="druck-blatt">
        <header className="druck-kopf">
          <div>
            <h1>Notenübersicht FOS 13</h1>
            <p className="muted">{e.abschluss === 'allgemein' ? 'Allgemeine Hochschulreife' : 'Fachgebundene Hochschulreife'} · Bayern</p>
          </div>
          <div className="druck-note">
            <span className="muted">Durchschnittsnote{abi.vollstaendig ? '' : ' (Hochrechnung)'}</span>
            <strong>{formatNote(abi.note)}</strong>
          </div>
        </header>

        <div className="tabelle-wrap">
          <table className="tabelle druck-tabelle">
            <thead>
              <tr>
                <th scope="col">Fach</th>
                <th scope="col" className="num">
                  13/1
                </th>
                <th scope="col" className="num">
                  13/2
                </th>
                <th scope="col" className="num">
                  <span className="lang">Prüfung</span>
                  <span className="kurz" aria-hidden="true">
                    Prüf.
                  </span>
                </th>
                <th scope="col" className="num">
                  <span className="lang">Gesamt</span>
                  <span className="kurz" aria-hidden="true">
                    Ges.
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {faecher.map((f) => {
                const pw = pruefungsWert(f);
                const ge = gesamtergebnisAnzeige(f, gestr.get(f.id));
                return (
                  <tr key={f.id}>
                    <th scope="row">
                      {f.name.replace(/\//g, '/\u200b')}
                      {f.pruefungsfach && <span className="tag">Prüfungsfach</span>}
                      {istPflicht(f, e) && <span className="tag">Pflicht</span>}
                    </th>
                    {HALBJAHRE.map((hj) => {
                      const p = halbjahrErgebnis(f, hj).punkte;
                      const weg = gestrichen.has(`${f.id}:${hj}`);
                      return (
                        <td key={hj} className={`num ${weg ? 'druck-gestrichen' : ''}`}>
                          {p === null ? '–' : weg ? <s title="gestrichen">({p})</s> : p}
                        </td>
                      );
                    })}
                    <td className="num">
                      {f.pruefungsfach ? (
                        pw.punkte === null ? (
                          '–'
                        ) : (
                          <>
                            {pw.punkte}
                            {pw.prognose && <sup title="erwartet">*</sup>}
                          </>
                        )
                      ) : (
                        <span className="muted">·</span>
                      )}
                    </td>
                    <td className="num">
                      <strong>{ge.punkte ?? '–'}</strong>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="hinweis">
          (x) = gestrichenes Halbjahresergebnis · * = erwartetes Prüfungsergebnis (Prognose) · Gesamt = gerundetes Gesamtergebnis des Fachs
          {abi.einbringung.fehlend > 0 && <> · {abi.einbringung.fehlend} Halbjahresergebnisse fehlen noch</>}
        </p>

        <div className="druck-unten">
          <section>
            <h2>Punktsumme</h2>
            <table className="tabelle tabelle-kompakt">
              <tbody>
                <tr>
                  <th scope="row">Halbjahresergebnisse ({abi.einbringung.eingebracht.length})</th>
                  <td className="num">{hjSumme}</td>
                </tr>
                <tr>
                  <th scope="row">Prüfungen (×{formatPunkte(e.pruefungsFaktor)})</th>
                  <td className="num">{formatPunkte(abi.pruefungen.reduce((s, p) => s + p.punkte * p.faktor, 0))}</td>
                </tr>
                {abi.extras.map((x) => (
                  <tr key={x.name}>
                    <th scope="row">
                      {x.name} (×{formatPunkte(x.faktor)})
                    </th>
                    <td className="num">{formatPunkte(x.punkte * x.faktor)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">E / M</th>
                  <td className="num">
                    {formatPunkte(abi.E)} / {abi.M}
                  </td>
                </tr>
              </tfoot>
            </table>
            <p className="hinweis">
              N = 17/3 − 5 · E / M{abi.noteRoh !== null && <> = {abi.noteRoh.toLocaleString('de-DE', { maximumFractionDigits: 3 })}</>},
              abgeschnitten auf eine Nachkommastelle.
              {!abi.vollstaendig && <> Bei vollständigen Daten ist M = {abi.MGesamt}.</>}
            </p>
          </section>
          <section>
            <h2>Bestehensregeln</h2>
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
          </section>
        </div>

        <footer className="druck-fuss">
          <span>Stand: {stand}</span>
          <span>Berechnet mit dem Notenrechner FOS 13 – ohne Gewähr, verbindlich ist allein das Zeugnis der Schule.</span>
        </footer>
      </article>
    </div>
  );
}

import { useState } from 'react';
import { Card, PunkteChip, StatusBadge } from '../components/ui';
import { AbiSkala, Fortschritt, PunkteGross } from '../components/visuals';
import {
  aktiveFaecher,
  berechneAbi,
  bestehensChecks,
  formatNote,
  formatPunkte,
  gesamtergebnis,
  halbjahrErgebnis,
  istPflicht,
  pruefungsWert,
} from '../lib/calc';
import { beispielDaten } from '../lib/defaults';
import { fortschritt } from '../lib/stats';
import type { AppDaten } from '../lib/types';
import { HALBJAHR_LABEL, HALBJAHRE } from '../lib/types';

export function Uebersicht({
  daten,
  navigate,
  setDaten,
}: {
  daten: AppDaten;
  navigate: (p: string) => void;
  setDaten: (d: AppDaten) => void;
}) {
  const abi = berechneAbi(daten);
  const checks = bestehensChecks(daten);
  const faecher = aktiveFaecher(daten);
  const fs = fortschritt(daten);
  const gestrichen = new Set(abi.einbringung.gestrichen.map((s) => `${s.fachId}:${s.hj}`));
  const anzahlNoten = daten.faecher.reduce((s, f) => s + f.noten.h1.length + f.noten.h2.length, 0);
  const ausgeblendet = daten.faecher.filter((f) => !faecher.includes(f));
  const [ansicht, setAnsicht] = useState<'kacheln' | 'tabelle'>(() => {
    try {
      return localStorage.getItem('notenrechner.ansicht') === 'tabelle' ? 'tabelle' : 'kacheln';
    } catch {
      return 'kacheln';
    }
  });
  const wechsleAnsicht = (a: 'kacheln' | 'tabelle') => {
    setAnsicht(a);
    try {
      localStorage.setItem('notenrechner.ansicht', a);
    } catch {
      /* egal */
    }
  };

  const gesamtstatus = checks.some((c) => c.status === 'kritisch')
    ? 'kritisch'
    : checks.some((c) => c.status === 'warnung')
      ? 'warnung'
      : checks.every((c) => c.status === 'offen')
        ? 'offen'
        : 'ok';

  return (
    <div className="stack">
      {anzahlNoten === 0 && (
        <div className="willkommen">
          <div>
            <h1>Willkommen 👋</h1>
            <p>
              Tippe unten auf ein Fach und trag deine erste Note ein. Der Rechner kümmert sich um Halbjahresergebnisse, Einbringung und
              Abischnitt.
            </p>
          </div>
          <button className="btn btn-sekundaer" onClick={() => setDaten(beispielDaten())}>
            Mit Beispieldaten ausprobieren
          </button>
        </div>
      )}

      <div className="hero-grid">
        <section className="card hero hero-akzent">
          <div className="hero-label">
            Dein Abischnitt
            {!abi.vollstaendig && abi.note !== null && <span className="pille">Hochrechnung</span>}
            {abi.vollstaendig && abi.enthaeltPrognose && <span className="pille">mit erwarteten Prüfungen</span>}
          </div>
          <div className="hero-wert">{formatNote(abi.note)}</div>
          <AbiSkala note={abi.note} hell />
          <div className="hero-sub">
            {abi.note === null ? (
              'Sobald du Noten einträgst, erscheint hier deine Prognose.'
            ) : (
              <>
                {formatPunkte(abi.E)} von {abi.M} Punkten
                {abi.noteRoh !== null && <> · exakt {abi.noteRoh.toLocaleString('de-DE', { maximumFractionDigits: 3 })}</>}
              </>
            )}
          </div>
          <a className="btn btn-hell" href="#/abitur">
            Details & Zielrechner →
          </a>
        </section>

        <Card titel={<>Stand <StatusBadge status={gesamtstatus} text={{ ok: 'Auf Kurs', warnung: 'Achtung', kritisch: 'Gefährdet', offen: 'Noch offen' }[gesamtstatus]} /></>}>
          <div className="stack-klein">
            <Fortschritt label="Halbjahresergebnisse" wert={fs.halbjahre} gesamt={fs.halbjahreGesamt} />
            <Fortschritt label="Prüfungen geschrieben" wert={fs.pruefungen} gesamt={fs.pruefungenGesamt} />
          </div>
          <ul className="check-liste check-kompakt">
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
          <p className="hinweis">Vereinfachte Prüfung ohne Gewähr. Verbindlich sind die FOBOSO und deine Schule.</p>
        </Card>
      </div>

      <section className="stack">
        <div className="abschnitt-kopf">
          <h2>Fächer</h2>
          <div className="segment segment-klein" role="radiogroup" aria-label="Ansicht">
            <button role="radio" aria-checked={ansicht === 'kacheln'} className={ansicht === 'kacheln' ? 'aktiv' : ''} onClick={() => wechsleAnsicht('kacheln')}>
              Kacheln
            </button>
            <button role="radio" aria-checked={ansicht === 'tabelle'} className={ansicht === 'tabelle' ? 'aktiv' : ''} onClick={() => wechsleAnsicht('tabelle')}>
              Tabelle
            </button>
          </div>
        </div>

        {ansicht === 'kacheln' ? (
          <div className="fach-grid">
            {faecher.map((f) => {
              const pw = pruefungsWert(f);
              const ge = gesamtergebnis(f);
              const h = HALBJAHRE.map((hj) => halbjahrErgebnis(f, hj).punkte);
              const delta = h[0] !== null && h[1] !== null ? h[1] - h[0] : null;
              const n = f.noten.h1.length + f.noten.h2.length;
              return (
                <a key={f.id} className="fach-kachel" href={`#/fach/${f.id}`}>
                  <div className="fach-kachel-kopf">
                    <div>
                      <h3>{f.name}</h3>
                      <div className="tags">
                        {f.pruefungsfach && <span className="tag">Prüfung</span>}
                        {istPflicht(f, daten.einstellungen) && <span className="tag">Pflicht</span>}
                        <span className="tag tag-leise">{n} {n === 1 ? 'Note' : 'Noten'}</span>
                      </div>
                    </div>
                    <PunkteGross punkte={ge.punkte} unter={ge.punkte === null ? 'offen' : 'gesamt'} />
                  </div>
                  <div className="fach-kachel-werte">
                    {HALBJAHRE.map((hj, i) => (
                      <div key={hj}>
                        <span className="muted">{HALBJAHR_LABEL[hj]}</span>
                        <PunkteChip punkte={h[i]} gestrichen={gestrichen.has(`${f.id}:${hj}`)} />
                      </div>
                    ))}
                    {f.pruefungsfach && (
                      <div>
                        <span className="muted">Prüfung</span>
                        <PunkteChip punkte={pw.punkte} prognose={pw.prognose} />
                      </div>
                    )}
                    <div className="trend">
                      <span className="muted">Trend</span>
                      <span className={`trend-wert ${delta === null ? '' : delta > 0 ? 'plus' : delta < 0 ? 'minus' : ''}`}>
                        {delta === null ? '–' : delta > 0 ? `▲ ${delta}` : delta < 0 ? `▼ ${-delta}` : '● 0'}
                      </span>
                    </div>
                  </div>
                </a>
              );
            })}
          </div>
        ) : (
          <Card>
            <div className="tabelle-wrap">
              <table className="tabelle faecher-tabelle">
                <thead>
                  <tr>
                    <th scope="col">Fach</th>
                    <th scope="col" className="num">13/1</th>
                    <th scope="col" className="num">13/2</th>
                    <th scope="col" className="num">Prüfung</th>
                    <th scope="col" className="num">Gesamt</th>
                  </tr>
                </thead>
                <tbody>
                  {faecher.map((f) => {
                    const pw = pruefungsWert(f);
                    const ge = gesamtergebnis(f);
                    return (
                      <tr key={f.id} className="klickbar" onClick={() => navigate(`/fach/${f.id}`)}>
                        <th scope="row">
                          <a href={`#/fach/${f.id}`} onClick={(e) => e.stopPropagation()}>
                            {f.name}
                          </a>
                        </th>
                        {HALBJAHRE.map((hj) => {
                          const e = halbjahrErgebnis(f, hj);
                          return (
                            <td key={hj} className="num">
                              <PunkteChip punkte={e.punkte} gestrichen={gestrichen.has(`${f.id}:${hj}`)} />
                              {e.roh !== null && !e.fest && (
                                <span className="roh" title="ungerundet">
                                  {formatPunkte(e.roh)}
                                </span>
                              )}
                            </td>
                          );
                        })}
                        <td className="num">
                          {f.pruefungsfach ? <PunkteChip punkte={pw.punkte} prognose={pw.prognose} /> : <span className="muted">–</span>}
                        </td>
                        <td className="num">
                          <PunkteChip punkte={ge.punkte} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        )}
        <p className="legende muted">
          <span className="chip chip-gut chip-gestrichen">7</span> durchgestrichen = wird nicht eingebracht ·{' '}
          <span className="chip chip-gut chip-prognose">9</span> gestrichelt = erwartetes Ergebnis · Trend = 13/2 im Vergleich zu 13/1
        </p>
        {ausgeblendet.length > 0 && (
          <p className="muted">Nicht angezeigt (nur allgemeine Hochschulreife): {ausgeblendet.map((f) => f.name).join(', ')}</p>
        )}
      </section>
    </div>
  );
}

import { useState } from 'react';
import type { Dispatch, ReactNode, SetStateAction } from 'react';
import { useToast } from '../components/Toast';
import { Card, PunkteChip, StatusBadge } from '../components/ui';
import { AbiSkala, Fortschritt, PunkteGross, stufe } from '../components/visuals';
import {
  aktiveFaecher,
  berechneAbi,
  bestehensChecks,
  formatExakt,
  formatNote,
  formatPunkte,
  gesamtergebnis,
  gestrichenProFach,
  halbjahrErgebnis,
  istPflicht,
  pruefungsWert,
} from '../lib/calc';
import { beispielDaten, typName } from '../lib/defaults';
import { fortschritt } from '../lib/stats';
import {
  anstehend,
  countdownText,
  formatTerminDatum,
  lokalesDatum,
  terminZiel,
  vergangeneOffene,
  zielStand,
  zielText, SEMINAR_ID } from '../lib/termine';
import type { TerminInfo } from '../lib/termine';
import type { AppDaten, Leistungstyp, Termin } from '../lib/types';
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
  const gestr = gestrichenProFach(abi.einbringung);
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

  const toast = useToast();
  // setDaten ist Reacts State-Setter (store.ts) und nimmt daher auch eine Funktion an –
  // so arbeitet „Rückgängig“ immer mit dem aktuellen Stand statt mit einer alten Kopie.
  const aendere = (fn: (d: AppDaten) => AppDaten) => (setDaten as Dispatch<SetStateAction<AppDaten>>)(fn);
  const heute = lokalesDatum();
  const naechste = anstehend(daten, heute);
  const vorbei = vergangeneOffene(daten, heute);
  const entferneTermin = (t: Termin) => {
    const i = daten.termine.findIndex((x) => x.id === t.id);
    aendere((d) => ({ ...d, termine: d.termine.filter((x) => x.id !== t.id) }));
    toast(`Termin „${t.titel || typName(t, daten.einstellungen.leistungsarten)}“ entfernt`, {
      rueckgaengig: () =>
        aendere((d) =>
          d.termine.some((x) => x.id === t.id) ? d : { ...d, termine: [...d.termine.slice(0, i), t, ...d.termine.slice(i)] },
        ),
    });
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
          <div className="hero-wert">
            {formatNote(abi.note)}
            {abi.noteRoh !== null && <span className="hero-exakt">genau {formatExakt(Math.max(1, abi.noteRoh), 3)}</span>}
          </div>
          <AbiSkala note={abi.note} hell />
          {abi.note === null ? (
            <div className="hero-sub">Sobald du Noten einträgst, erscheint hier deine Prognose.</div>
          ) : (
            <div className="hero-minis">
              <div>
                <small>Punkte</small>
                <strong>{formatPunkte(abi.E)}</strong>
                <span>von {abi.M}</span>
              </div>
              <div>
                <small>Punkteschnitt</small>
                <strong>{abi.M > 0 ? formatExakt((abi.E / abi.M) * 15) : '–'}</strong>
                <span>von 15</span>
              </div>
              <div>
                <small>Höchstwert</small>
                <strong>{abi.MGesamt}</strong>
                <span>Punkte möglich</span>
              </div>
            </div>
          )}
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

      {(daten.termine.length > 0 || anzahlNoten > 0) && (
        <Card titel="Nächste Leistungen" className="termine-karte">
          {naechste.length === 0 ? (
            <p className="muted">
              Keine anstehenden Leistungen eingetragen. Öffne ein Fach und trag dort deine nächste Schulaufgabe oder Ex ein – dann siehst du hier
              den Countdown und was du für dein Ziel brauchst.
            </p>
          ) : (
            <ul className="termin-liste">
              {naechste.slice(0, 6).map((x) => (
                <TerminZeile key={x.termin.id} info={x} arten={daten.einstellungen.leistungsarten} />
              ))}
            </ul>
          )}
          {naechste.length > 6 && <p className="muted klein-text">… und {naechste.length - 6} weitere</p>}
          {vorbei.length > 0 && (
            <div className="termin-offen">
              <h3>Vorbei – schon eine Note bekommen?</h3>
              <ul className="termin-liste">
                {vorbei.map((x) => (
                  <TerminZeile key={x.termin.id} info={x} vorbei arten={daten.einstellungen.leistungsarten}>
                    <a className="btn btn-klein btn-primaer" href={`#/fach/${x.fach.id}/${x.termin.hj}`}>
                      Note eintragen
                    </a>
                    <button className="btn btn-klein btn-sekundaer" onClick={() => entferneTermin(x.termin)}>
                      Entfernen
                    </button>
                  </TerminZeile>
                ))}
              </ul>
            </div>
          )}
        </Card>
      )}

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
              const ge = gesamtergebnis(f, gestr.get(f.id));
              const hErg = HALBJAHRE.map((hj) => halbjahrErgebnis(f, hj));
              const h = hErg.map((x) => x.punkte);
              const delta = h[0] !== null && h[1] !== null ? h[1] - h[0] : null;
              const n = f.noten.h1.length + f.noten.h2.length;
              const zs = zielStand(f);
              const zt = zs && zielText(zs);
              return (
                <a key={f.id} className={`fach-kachel ${ge.punkte === null ? 'stufe-leer' : `stufe-${stufe(ge.punkte)}`}`} href={`#/fach/${f.id}`}>
                  <div className="fach-kachel-kopf">
                    <div>
                      <h3>{f.name}</h3>
                      <div className="tags">
                        {f.pruefungsfach && <span className="tag">Prüfung</span>}
                        {istPflicht(f, daten.einstellungen) && <span className="tag">Pflicht</span>}
                        <span className="tag tag-leise">{n} {n === 1 ? 'Note' : 'Noten'}</span>
                      </div>
                      {zs && zt && (
                        <div className="fach-ziel-zeile">
                          <span
                            className={`ziel-anzeige ${zt.status}`}
                            title={
                              zs.hj ? `Bezogen auf das Halbjahresergebnis ${HALBJAHR_LABEL[zs.hj]} (${zs.punkte} Punkte)` : 'Noch kein Halbjahresergebnis'
                            }
                          >
                            {zt.text}
                          </span>
                        </div>
                      )}
                    </div>
                    <PunkteGross punkte={ge.punkte} exakt={ge.roh} unter={ge.punkte === null ? 'offen' : 'gesamt'} />
                  </div>
                  <div className="fach-kachel-werte">
                    {HALBJAHRE.map((hj, i) => (
                      <div key={hj}>
                        <span className="muted">{HALBJAHR_LABEL[hj]}</span>
                        <PunkteChip punkte={h[i]} gestrichen={gestrichen.has(`${f.id}:${hj}`)} />
                        {hErg[i].roh !== null && !hErg[i].fest && <span className="roh">{formatExakt(hErg[i].roh)}</span>}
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
                    const ge = gesamtergebnis(f, gestr.get(f.id));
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
                                  {formatExakt(e.roh)}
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

/** Ein Termin mit Countdown, Fach, Art und dem, was man fürs Fachziel braucht */
export function TerminZeile({
  info,
  vorbei,
  mitFach = true,
  arten = [],
  children,
}: {
  arten?: Leistungstyp[];
  info: TerminInfo;
  vorbei?: boolean;
  mitFach?: boolean;
  children?: ReactNode;
}) {
  const { termin: t, fach, tage } = info;
  const z = vorbei ? null : terminZiel(fach, t);
  return (
    <li className="termin">
      <div className={`termin-countdown ${vorbei ? 'vorbei' : tage <= 3 ? 'bald' : ''}`}>
        <span>{countdownText(tage)}</span>
        <small>{formatTerminDatum(t.datum)}</small>
      </div>
      <div className="termin-info">
        <strong>
          {mitFach ? (
            <a href={fach.id === SEMINAR_ID || t.typ === 'abitur' ? '#/abitur' : `#/fach/${fach.id}/${t.hj}`}>{fach.name}</a>
          ) : (
            t.titel || typName(t, arten)
          )}
        </strong>
        <span className="termin-meta">
          {mitFach && t.titel && t.titel !== typName(t, arten) ? `${t.titel} · ` : ''}
          {typName(t, arten)} · {HALBJAHR_LABEL[t.hj]}
        </span>
        {z && (
          <span className={`termin-bedarf bedarf-${z.status}`}>
            {z.status === 'sicher' && <>✓ Dein Ziel ({z.ziel} P) ist hier schon sicher</>}
            {z.status === 'moeglich' && (
              <>
                Für dein Ziel ({z.ziel} P) brauchst du <strong>mind. {z.benoetigt} P</strong>
              </>
            )}
            {z.status === 'unmoeglich' && <>✕ Ziel {z.ziel} P ist mit dieser Leistung allein nicht mehr erreichbar</>}
          </span>
        )}
      </div>
      {children && <div className="termin-aktionen">{children}</div>}
    </li>
  );
}

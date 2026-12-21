import { useState } from 'react';
import type { Dispatch, ReactNode, SetStateAction } from 'react';
import { useToast } from '../components/Toast';
import { Card, PunkteChip, StatusBadge } from '../components/ui';
import { Icon } from '../components/Icon';
import { AbiSkala, Fortschritt, Leiter, stufe } from '../components/visuals';
import {
  aktiveFaecher,
  berechneAbi,
  bestehensChecks,
  formatExakt,
  formatNote,
  formatPunkte,
  gesamtergebnisAnzeige,
  gestrichenProFach,
  halbjahrErgebnis,
  istPflicht,
  pruefungsWert,
  punkteZuNote,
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
  zielText,
  SEMINAR_ID,
} from '../lib/termine';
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

  const [alleTermine, setAlleTermine] = useState(false);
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
            <h1>Willkommen</h1>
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

      <section className="held">
        <div className="held-note">
          <div className="held-label">
            Dein Abischnitt
            {!abi.vollstaendig && abi.note !== null && <span className="pille">Hochrechnung</span>}
            {abi.vollstaendig && abi.enthaeltPrognose && <span className="pille">mit erwarteten Prüfungen</span>}
          </div>
          <div className="held-wert">{formatNote(abi.note)}</div>
          {abi.noteRoh !== null && <div className="held-genau">genau {formatExakt(Math.max(1, abi.noteRoh), 3)}</div>}
        </div>
        <div className="held-rechts">
          <AbiSkala note={abi.note} hell />
          {abi.note === null ? (
            <p className="held-leer">Sobald du Noten einträgst, erscheint hier deine Prognose.</p>
          ) : (
            <dl className="held-fakten">
              <div>
                <dt>Punkte bisher</dt>
                <dd>
                  {formatPunkte(abi.E)} <small>von {abi.M}</small>
                </dd>
              </div>
              <div>
                <dt>Punkteschnitt</dt>
                <dd>
                  {abi.M > 0 ? formatExakt((abi.E / abi.M) * 15) : '–'} <small>von 15</small>
                </dd>
              </div>
              <div>
                <dt>Am Ende möglich</dt>
                <dd>
                  {abi.MGesamt} <small>Punkte</small>
                </dd>
              </div>
            </dl>
          )}
          <a className="held-link" href="#/abitur">
            Zielrechner öffnen <Icon name="weiter" groesse={18} />
          </a>
        </div>
      </section>

      <div className="uebersicht-grid">
      {(daten.termine.length > 0 || anzahlNoten > 0) && (
        <Card titel="Nächste Leistungen" className="termine-karte">
          {naechste.length === 0 ? (
            <p className="muted">
              Keine anstehenden Leistungen eingetragen. Öffne ein Fach und trag dort deine nächste Schulaufgabe oder Ex ein – dann siehst du hier
              den Countdown und was du für dein Ziel brauchst.
            </p>
          ) : (
            <ul className="termin-liste">
              {(alleTermine ? naechste : naechste.slice(0, 5)).map((x) => (
                <TerminZeile key={x.termin.id} info={x} arten={daten.einstellungen.leistungsarten} />
              ))}
            </ul>
          )}
          {naechste.length > 5 && (
            <button className="btn btn-sekundaer btn-klein termine-mehr" aria-expanded={alleTermine} onClick={() => setAlleTermine((x) => !x)}>
              {alleTermine ? 'Weniger anzeigen' : `Alle ${naechste.length} Termine anzeigen`}
            </button>
          )}
          {vorbei.length > 0 && (
            <div className="termin-offen">
              <h3>Vorbei – schon eine Note bekommen?</h3>
              <ul className="termin-liste">
                {vorbei.map((x) => (
                  <TerminZeile key={x.termin.id} info={x} vorbei arten={daten.einstellungen.leistungsarten}>
                    <a
                      className="btn btn-klein btn-primaer"
                      href={x.fach.id === SEMINAR_ID || x.termin.typ === 'abitur' ? '#/abitur' : `#/fach/${x.fach.id}/${x.termin.hj}`}
                    >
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
              const ge = gesamtergebnisAnzeige(f, gestr.get(f.id));
              const hErg = HALBJAHRE.map((hj) => halbjahrErgebnis(f, hj));
              const h = hErg.map((x) => x.punkte);
              const delta = h[0] !== null && h[1] !== null ? h[1] - h[0] : null;
              const zs = zielStand(f);
              const zt = zs && zielText(zs);
              return (
                <a key={f.id} className="fach-kachel" href={`#/fach/${f.id}`}>
                  <div className="fach-kachel-kopf">
                    <div>
                      <h3>{f.name}</h3>
                      <div className="tags">
                        {f.pruefungsfach && <span className="tag">Prüfungsfach</span>}
                        {istPflicht(f, daten.einstellungen) && <span className="tag">Pflicht</span>}
                        {zs && zt && (
                          <span
                            className={`ziel-anzeige ${zt.status}`}
                            title={
                              zs.hj ? `Bezogen auf das Halbjahresergebnis ${HALBJAHR_LABEL[zs.hj]} (${zs.punkte} Punkte)` : 'Noch kein Halbjahresergebnis'
                            }
                          >
                            {zt.text}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="fach-gesamt" title="Gesamtergebnis des Fachs">
                      <strong className={ge.punkte === null ? '' : `text-${stufe(ge.punkte)}`}>{ge.punkte ?? '–'}</strong>
                      <small>{ge.punkte === null ? 'offen' : `Note ${punkteZuNote(ge.punkte)}`}</small>
                    </div>
                  </div>
                  <div className="fach-leitern">
                    {HALBJAHRE.map((hj, i) => {
                      const weg = gestrichen.has(`${f.id}:${hj}`);
                      return (
                        <div key={hj}>
                          <span>{HALBJAHR_LABEL[hj]}</span>
                          <Leiter punkte={h[i]} ziel={f.zielPunkte} gestrichen={weg} />
                          <strong className={weg ? 'gestrichen' : ''} title={weg ? 'wird nach jetzigem Stand nicht eingebracht' : undefined}>
                            {h[i] ?? '–'}
                          </strong>
                          <small>
                            {hj === 'h2' && delta !== null && delta !== 0 && (
                              <b className={delta > 0 ? 'plus' : 'minus'}>{delta > 0 ? `▲${delta}` : `▼${-delta}`} </b>
                            )}
                            {hErg[i].roh !== null && !hErg[i].fest && formatExakt(hErg[i].roh)}
                          </small>
                        </div>
                      );
                    })}
                    {f.pruefungsfach && (
                      <div>
                        <span>Abi</span>
                        <Leiter punkte={pw.punkte} prognose={pw.prognose} />
                        <strong>{pw.punkte ?? '–'}</strong>
                        <small>{pw.punkte !== null && pw.prognose ? 'erwartet' : ''}</small>
                      </div>
                    )}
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
                    const ge = gesamtergebnisAnzeige(f, gestr.get(f.id));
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
          Ein Kästchen steht für einen Punkt, 15 sind voll. <s>7</s> durchgestrichen = wird nach jetzigem Stand nicht eingebracht. ▲▼ = 13/2 im
          Vergleich zu 13/1.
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
  const z = vorbei ? null : terminZiel(fach, t, arten);
  const [wochentag, tagMonat] = formatTerminDatum(t.datum).split(', ');
  const art = typName(t, arten);
  // „2. Kurzarbeit · Kurzarbeit“ vermeiden
  const zeigeArt = !mitFach || !t.titel || !t.titel.toLowerCase().includes(art.toLowerCase());
  return (
    <li className="termin">
      <div className="termin-datum">
        <small>{wochentag}</small>
        <strong>{tagMonat}</strong>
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
          {[mitFach && t.titel, zeigeArt && t.titel !== art && art, HALBJAHR_LABEL[t.hj]].filter(Boolean).join(' · ')}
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
      <span className={`termin-countdown ${vorbei ? 'vorbei' : tage <= 3 ? 'bald' : ''}`}>{countdownText(tage)}</span>
      {children && <div className="termin-aktionen">{children}</div>}
    </li>
  );
}

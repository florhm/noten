import { Icon } from '../components/Icon';
import { useState } from 'react';
import { Card, PunkteChip, PunkteSelect } from '../components/ui';
import { berechneAbi, formatNote, formatPunkte, halbjahrAusNoten, punkteZuNote } from '../lib/calc';
import type { AppDaten, LeistungsArt, Note } from '../lib/types';
import {
  abinoteAusSchnitt,
  abiSchwellen,
  beGrenzen,
  ladeSchluessel,
  NOTEN_MIT_TENDENZ,
  noteZuPunkte,
  prozentAusBE,
  punkteAusProzent,
  schluesselFehler,
  speichereSchluessel,
  STANDARD_SCHLUESSEL,
  type Notenschluessel,
} from '../lib/werkzeuge';

/** Zahl aus einem Textfeld lesen (Komma oder Punkt), leer → null */
function leseZahl(s: string): number | null {
  const t = s.trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

const fmt = (x: number, stellen = 1) => x.toLocaleString('de-DE', { maximumFractionDigits: stellen });

export function WerkzeugeSeite({ daten }: { daten: AppDaten }) {
  return (
    <div className="stack">
      <div className="seitenkopf-zeile">
        <h1>Werkzeuge</h1>
        <a className="btn btn-sekundaer btn-klein" href="#/druck">
          <Icon name="drucken" groesse={16} /> Zeugnisansicht
        </a>
      </div>
      <p className="muted werkzeug-intro">Kleine Rechner für zwischendurch. Nichts hiervon verändert deine gespeicherten Noten.</p>
      <div className="werkzeug-grid">
        <PunkteNoteRechner />
        <AbinoteRechner daten={daten} />
      </div>
      <ProzentRechner />
      <HalbjahrSchnellrechner />
    </div>
  );
}

/* ---------- Punkte ↔ Note ---------- */

function PunkteNoteRechner() {
  const [punkte, setPunkte] = useState<number | null>(11);
  const [note, setNote] = useState<string>('2');
  const ausNote = noteZuPunkte(note);
  return (
    <Card titel="Punkte ↔ Note">
      <div className="umrechner">
        <label className="feld">
          <span>Punkte</span>
          <PunkteSelect value={punkte} onChange={setPunkte} />
        </label>
        <div className="umrechner-ergebnis" aria-live="polite">
          <span className="muted">Note</span>
          <strong>{punkte === null ? '–' : punkteZuNote(punkte)}</strong>
        </div>
      </div>
      <hr />
      <div className="umrechner">
        <label className="feld">
          <span>Note</span>
          <select value={note} onChange={(e) => setNote(e.target.value)}>
            {[...NOTEN_MIT_TENDENZ].reverse().map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <div className="umrechner-ergebnis" aria-live="polite">
          <span className="muted">Punkte</span>
          <strong>{ausNote ?? '–'}</strong>
        </div>
      </div>
      <p className="hinweis">1+ = 15 Punkte, 1 = 14, 1− = 13 … 5− = 1, 6 = 0. Ab 4 Punkten (4−) ist eine Leistung ausreichend.</p>
    </Card>
  );
}

/* ---------- Punkteschnitt → Abinote ---------- */

function AbinoteRechner({ daten }: { daten: AppDaten }) {
  const [eingabe, setEingabe] = useState('10');
  const schnitt = leseZahl(eingabe);
  const ergebnis = schnitt === null ? null : abinoteAusSchnitt(schnitt);
  const abi = berechneAbi(daten);
  const M = abi.MGesamt > 0 ? abi.MGesamt : 360;
  const schwellen = abiSchwellen(M);
  const aktivIndex = ergebnis ? schwellen.findIndex((s) => ergebnis.note <= s.note) : -1;
  return (
    <Card titel="Punkteschnitt → Abinote">
      <div className="umrechner">
        <label className="feld">
          <span>Ø Punkte (0–15)</span>
          <input
            type="text"
            inputMode="decimal"
            value={eingabe}
            onChange={(e) => setEingabe(e.target.value)}
            aria-invalid={schnitt !== null && ergebnis === null}
          />
        </label>
        <div className="umrechner-ergebnis" aria-live="polite">
          <span className="muted">Abinote</span>
          <strong>{ergebnis ? formatNote(ergebnis.note) : '–'}</strong>
        </div>
      </div>
      {schnitt !== null && ergebnis === null && <p className="meldung meldung-fehler">Bitte einen Wert zwischen 0 und 15 eingeben.</p>}
      {ergebnis && (
        <p className="hinweis werkzeug-formel">
          N = 17/3 − 5 · {fmt(schnitt!, 2)} / 15 = {fmt(ergebnis.roh, 3)} → abgeschnitten {formatNote(ergebnis.note)}
        </p>
      )}
      <div className="tabelle-wrap">
        <table className="tabelle tabelle-kompakt">
          <caption className="muted">
            Benötigt für … (bei M = {M}
            {abi.MGesamt > 0 ? ', deine Fächer' : ''})
          </caption>
          <thead>
            <tr>
              <th scope="col">Abinote</th>
              <th scope="col" className="num">
                Punktsumme
              </th>
              <th scope="col" className="num">
                Ø Punkte
              </th>
            </tr>
          </thead>
          <tbody>
            {schwellen.map((s, i) => (
              <tr key={s.note} className={i === aktivIndex ? 'zeile-aktiv' : ''}>
                <th scope="row">{formatNote(s.note)}</th>
                <td className="num">≥ {s.minE}</td>
                <td className="num">≥ {fmt(s.schnitt, 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

/* ---------- Prozent → Punkte ---------- */

function ProzentRechner() {
  const [erreicht, setErreicht] = useState('48');
  const [maximal, setMaximal] = useState('60');
  const [schluessel, setSchluessel] = useState<Notenschluessel>(() => ladeSchluessel());
  const [bearbeiten, setBearbeiten] = useState(false);

  const e = leseZahl(erreicht);
  const m = leseZahl(maximal);
  const prozent = e === null || m === null ? null : prozentAusBE(e, m);
  const punkte = prozent === null ? null : punkteAusProzent(prozent, schluessel);
  const grenzen = m !== null && m > 0 ? beGrenzen(m, schluessel) : [];
  const fehler = schluesselFehler(schluessel);
  const istStandard = schluessel.every((v, i) => v === STANDARD_SCHLUESSEL[i]);
  const naechste = punkte !== null && punkte < 15 ? grenzen.find((g) => g.punkte === punkte + 1) : undefined;

  const setzeGrenze = (p: number, wert: string) => {
    const v = leseZahl(wert);
    if (v === null || v < 0 || v > 100) return;
    const neu = [...schluessel];
    neu[p] = v;
    setSchluessel(neu);
    speichereSchluessel(neu);
  };

  return (
    <Card
      titel="Prozent → Punkte"
      aktion={
        <button className="btn btn-sekundaer btn-klein" onClick={() => setBearbeiten((b) => !b)} aria-pressed={bearbeiten}>
          {bearbeiten ? 'Fertig' : 'Schlüssel bearbeiten'}
        </button>
      }
    >
      <div className="prozent-layout">
        <div className="prozent-links">
          <div className="be-eingabe">
            <label className="feld">
              <span>Erreichte BE</span>
              <input type="text" inputMode="decimal" value={erreicht} onChange={(ev) => setErreicht(ev.target.value)} />
            </label>
            <span className="be-trenner" aria-hidden="true">
              von
            </span>
            <label className="feld">
              <span>Maximale BE</span>
              <input type="text" inputMode="decimal" value={maximal} onChange={(ev) => setMaximal(ev.target.value)} />
            </label>
          </div>

          <div className="be-ergebnis" aria-live="polite">
            {prozent === null ? (
              <span className="muted">
                {m !== null && m <= 0 ? 'Die maximale BE-Zahl muss größer als 0 sein.' : 'Gib erreichte und maximale BE ein.'}
              </span>
            ) : (
              <>
                <div>
                  <span className="muted">Prozent</span>
                  <strong>{fmt(prozent, 1)} %</strong>
                </div>
                <div>
                  <span className="muted">Punkte</span>
                  <strong>
                    <PunkteChip punkte={punkte} /> <span className="be-note">Note {punkteZuNote(punkte!)}</span>
                  </strong>
                </div>
              </>
            )}
          </div>
          {prozent !== null && prozent > 100 && <p className="meldung meldung-fehler">Mehr BE als möglich? Prüf die Eingabe.</p>}
          {naechste && e !== null && m !== null && prozent !== null && prozent <= 100 && (
            <p className="muted be-tipp">
              Für {naechste.punkte} Punkte hätten {formatPunkte(Math.max(0, naechste.minBE - e), 1)} BE mehr gereicht.
            </p>
          )}

          <p className="hinweis">
            {istStandard ? 'Häufig verwendeter Notenschlüssel' : 'Dein eigener Notenschlüssel'} – bitte an deine Schule bzw. Lehrkraft
            anpassen.
            {!istStandard && (
              <>
                {' '}
                <button
                  className="btn btn-text btn-klein"
                  onClick={() => {
                    setSchluessel([...STANDARD_SCHLUESSEL]);
                    speichereSchluessel(null);
                  }}
                >
                  Zurücksetzen
                </button>
              </>
            )}
          </p>
          {fehler.length > 0 && (
            <p className="meldung meldung-fehler">Achtung: Die Grenzen sollten von 15 nach 1 Punkt fallen. {fehler[0]}</p>
          )}
          {grenzen.length > 0 && (
            <p className="hinweis">
              Beispiel: Für 12 Punkte brauchst du mindestens {fmt(grenzen.find((x) => x.punkte === 12)!.minBE, 1)} von {fmt(m!, 1)} BE.
              BE-Grenzen sind auf halbe BE aufgerundet.
            </p>
          )}
        </div>

        <div className="tabelle-wrap">
          <table className="tabelle tabelle-kompakt be-tabelle">
            <thead>
              <tr>
                <th scope="col">Punkte</th>
                <th scope="col">Note</th>
                <th scope="col" className="num">
                  ab %
                </th>
                <th scope="col" className="num">
                  {m !== null && m > 0 ? `ab BE (von ${fmt(m, 1)})` : 'ab BE'}
                </th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 16 }, (_, i) => 15 - i).map((p) => {
                const g = grenzen.find((x) => x.punkte === p);
                return (
                  <tr key={p} className={punkte === p ? 'zeile-aktiv' : ''}>
                    <th scope="row">
                      <PunkteChip punkte={p} />
                    </th>
                    <td>{punkteZuNote(p)}</td>
                    <td className="num">
                      {p === 0 ? (
                        'darunter'
                      ) : bearbeiten ? (
                        <input
                          key={`${p}-${schluessel[p]}`}
                          className="prozent-input"
                          type="text"
                          inputMode="decimal"
                          aria-label={`Mindestprozent für ${p} Punkte`}
                          defaultValue={String(schluessel[p]).replace('.', ',')}
                          onBlur={(ev) => setzeGrenze(p, ev.target.value)}
                          onKeyDown={(ev) => {
                            if (ev.key === 'Enter') (ev.target as HTMLInputElement).blur();
                          }}
                        />
                      ) : (
                        `${fmt(schluessel[p], 1)} %`
                      )}
                    </td>
                    <td className="num">
                      {g ? (p === 0 ? `< ${fmt(grenzen.find((x) => x.punkte === 1)!.minBE, 1)}` : fmt(g.minBE, 1)) : '–'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </Card>
  );
}

/* ---------- Schnellrechner Halbjahr ---------- */

interface TempNote {
  id: number;
  art: LeistungsArt;
  punkte: number;
  gewicht: number;
}

function HalbjahrSchnellrechner() {
  const [liste, setListe] = useState<TempNote[]>([]);
  const [art, setArt] = useState<LeistungsArt>('schulaufgabe');
  const [punkte, setPunkte] = useState<number | null>(10);
  const [gewicht, setGewicht] = useState('1');
  const [naechsteId, setNaechsteId] = useState(1);

  const noten: Note[] = liste.map((n) => ({ id: String(n.id), art: n.art, punkte: n.punkte, gewicht: n.gewicht, titel: '', datum: '' }));
  const erg = halbjahrAusNoten(noten);
  const g = leseZahl(gewicht);
  const gewichtOk = art === 'schulaufgabe' || (g !== null && g > 0 && g <= 10);

  const hinzufuegen = () => {
    if (punkte === null || !gewichtOk) return;
    setListe((l) => [...l, { id: naechsteId, art, punkte, gewicht: art === 'klein' ? g! : 1 }]);
    setNaechsteId((i) => i + 1);
  };

  const sa = liste.filter((n) => n.art === 'schulaufgabe');
  const klein = liste.filter((n) => n.art === 'klein');

  return (
    <Card
      titel="Schnellrechner Halbjahr"
      aktion={
        liste.length > 0 && (
          <button className="btn btn-sekundaer btn-klein" onClick={() => setListe([])}>
            Leeren
          </button>
        )
      }
    >
      <p className="muted">
        Probier aus, was herauskommt – ohne etwas zu speichern. Jede Schulaufgabe zählt so viel wie der (gewichtete) Schnitt aller kleinen
        Leistungsnachweise.
      </p>
      <div className="schnell-form">
        <label className="feld">
          <span>Art</span>
          <select value={art} onChange={(e) => setArt(e.target.value as LeistungsArt)}>
            <option value="schulaufgabe">Schulaufgabe</option>
            <option value="klein">Kleiner LN</option>
          </select>
        </label>
        <label className="feld">
          <span>Punkte</span>
          <PunkteSelect value={punkte} onChange={setPunkte} />
        </label>
        <label className="feld">
          <span>Gewicht</span>
          <input
            type="text"
            inputMode="decimal"
            value={art === 'klein' ? gewicht : '1'}
            disabled={art !== 'klein'}
            onChange={(e) => setGewicht(e.target.value)}
            aria-invalid={!gewichtOk}
          />
        </label>
        <button className="btn btn-primaer" onClick={hinzufuegen} disabled={punkte === null || !gewichtOk}>
          + Hinzufügen
        </button>
      </div>

      {liste.length > 0 && (
        <div className="schnell-listen">
          {[
            { titel: 'Schulaufgaben', eintraege: sa },
            { titel: 'Kleine LN', eintraege: klein },
          ].map((gruppe) => (
            <div key={gruppe.titel}>
              <h3 className="schnell-titel">{gruppe.titel}</h3>
              {gruppe.eintraege.length === 0 ? (
                <p className="muted schnell-leer">keine</p>
              ) : (
                <ul className="schnell-chips">
                  {gruppe.eintraege.map((n) => (
                    <li key={n.id}>
                      <PunkteChip punkte={n.punkte} />
                      {n.art === 'klein' && n.gewicht !== 1 && <small className="muted">×{fmt(n.gewicht, 2)}</small>}
                      <button
                        className="btn btn-icon btn-gefahr schnell-weg"
                        aria-label={`${n.punkte} Punkte entfernen`}
                        onClick={() => setListe((l) => l.filter((x) => x.id !== n.id))}
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="schnell-ergebnis" aria-live="polite">
        <div>
          <span className="muted">Halbjahresergebnis</span>
          <strong>
            <PunkteChip punkte={erg.punkte} />
            {erg.punkte !== null && <span className="be-note">Note {punkteZuNote(erg.punkte)}</span>}
          </strong>
        </div>
        <div>
          <span className="muted">ungerundet</span>
          <strong>{erg.roh === null ? '–' : fmt(erg.roh, 2)}</strong>
        </div>
        <div>
          <span className="muted">Ø kleine LN</span>
          <strong>{erg.kleinSchnitt === null ? '–' : fmt(erg.kleinSchnitt, 2)}</strong>
        </div>
      </div>
      {erg.roh !== null && (
        <p className="hinweis werkzeug-formel">
          ({[...erg.schulaufgaben.map((p) => String(p)), ...(erg.kleinSchnitt === null ? [] : [fmt(erg.kleinSchnitt, 2)])].join(' + ')}) /{' '}
          {erg.schulaufgaben.length + (erg.kleinSchnitt === null ? 0 : 1)} = {fmt(erg.roh, 2)} → gerundet {erg.punkte}
        </p>
      )}
    </Card>
  );
}

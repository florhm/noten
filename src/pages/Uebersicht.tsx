import { Card, PunkteChip, StatusBadge } from '../components/ui';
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
import type { AppDaten } from '../lib/types';
import { HALBJAHRE } from '../lib/types';

export function Uebersicht({ daten, navigate }: { daten: AppDaten; navigate: (p: string) => void }) {
  const abi = berechneAbi(daten);
  const checks = bestehensChecks(daten);
  const faecher = aktiveFaecher(daten);
  const gestrichen = new Set(abi.einbringung.gestrichen.map((s) => `${s.fachId}:${s.hj}`));
  const anzahlNoten = daten.faecher.reduce((s, f) => s + f.noten.h1.length + f.noten.h2.length, 0);
  const ausgeblendet = daten.faecher.filter((f) => !faecher.includes(f));

  return (
    <div className="stack">
      <div className="hero-grid">
        <Card className="hero">
          <div className="hero-label">
            Abischnitt {abi.vollstaendig ? (abi.enthaeltPrognose ? '(mit erwarteten Prüfungen)' : '') : '(Hochrechnung)'}
          </div>
          <div className="hero-wert">{formatNote(abi.note)}</div>
          <div className="hero-sub">
            {abi.note === null ? (
              anzahlNoten === 0 ? (
                'Trag deine ersten Noten ein: Fach unten antippen.'
              ) : (
                'Noch nicht genug Daten.'
              )
            ) : (
              <>
                {abi.E} von {abi.M} Punkten
                {!abi.vollstaendig && <> · am Ende max. {abi.MGesamt}</>}
                {abi.noteRoh !== null && <> · exakt {abi.noteRoh.toLocaleString('de-DE', { maximumFractionDigits: 3 })}</>}
              </>
            )}
          </div>
          <a className="btn btn-sekundaer" href="#/abitur">
            Details & Zielrechner →
          </a>
        </Card>
        <Card titel="Bestehen" className="checks">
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
          <p className="hinweis">Vereinfachte Prüfung ohne Gewähr. Verbindlich ist die FOBOSO bzw. deine Schule.</p>
        </Card>
      </div>

      <Card titel="Fächer" aktion={<a className="btn btn-klein btn-sekundaer" href="#/einstellungen">Fächer bearbeiten</a>}>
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
                      <span className="tags">
                        {f.pruefungsfach && <span className="tag">Prüfung</span>}
                        {istPflicht(f, daten.einstellungen) && <span className="tag">Pflicht</span>}
                      </span>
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
                    <td className="num">{f.pruefungsfach ? <PunkteChip punkte={pw.punkte} prognose={pw.prognose} /> : <span className="muted">–</span>}</td>
                    <td className="num">
                      <PunkteChip punkte={ge.punkte} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="legende muted">
          <span className="chip chip-gut chip-gestrichen">7</span> durchgestrichen = wird nicht eingebracht ·{' '}
          <span className="chip chip-gut chip-prognose">9</span> gestrichelt = erwartetes Ergebnis
        </p>
        {ausgeblendet.length > 0 && (
          <p className="muted">
            Nicht angezeigt (nur allgemeine Hochschulreife): {ausgeblendet.map((f) => f.name).join(', ')}
          </p>
        )}
      </Card>
    </div>
  );
}

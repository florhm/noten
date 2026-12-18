import { useState } from 'react';
import { GruppierteBalken, VerlaufLinie } from '../components/charts';
import type { VerlaufPunkt } from '../components/charts';
import { Card } from '../components/ui';
import { aktiveFaecher, formatPunkte, gesamtergebnis, halbjahrErgebnis } from '../lib/calc';
import type { AppDaten } from '../lib/types';
import { HALBJAHR_LABEL } from '../lib/types';

export function StatistikSeite({ daten }: { daten: AppDaten; navigate: (p: string) => void }) {
  const faecher = aktiveFaecher(daten);
  const [tabelleVergleich, setTabelleVergleich] = useState(false);
  const [tabelleVerlauf, setTabelleVerlauf] = useState(false);
  const [fachId, setFachId] = useState<string>(
    () => faecher.find((f) => f.noten.h1.length + f.noten.h2.length > 0)?.id ?? 'alle',
  );

  const zeilen = faecher.map((f) => ({
    label: f.name,
    werte: [halbjahrErgebnis(f, 'h1').punkte, halbjahrErgebnis(f, 'h2').punkte],
  }));

  const mitSchnitt = faecher
    .map((f) => ({ f, g: gesamtergebnis(f).roh }))
    .filter((x): x is { f: (typeof faecher)[number]; g: number } => x.g !== null)
    .sort((a, b) => b.g - a.g);
  const alleNoten = faecher.flatMap((f) => [...f.noten.h1, ...f.noten.h2]);
  const alleHj = faecher.flatMap((f) => [halbjahrErgebnis(f, 'h1').punkte, halbjahrErgebnis(f, 'h2').punkte]).filter((x): x is number => x !== null);
  const hjSchnitt = alleHj.length ? alleHj.reduce((s, x) => s + x, 0) / alleHj.length : null;

  const verlauf: (VerlaufPunkt & { fach: string })[] = (fachId === 'alle' ? faecher : faecher.filter((f) => f.id === fachId))
    .flatMap((f) =>
      [...f.noten.h1, ...f.noten.h2].map((n) => ({
        datum: n.datum,
        punkte: n.punkte,
        titel: fachId === 'alle' ? `${f.name}: ${n.titel || (n.art === 'schulaufgabe' ? 'Schulaufgabe' : 'Kleiner LN')}` : n.titel,
        schulaufgabe: n.art === 'schulaufgabe',
        fach: f.name,
      })),
    )
    .sort((a, b) => (a.datum || '').localeCompare(b.datum || ''));
  const verlaufSchnitt = verlauf.length ? verlauf.reduce((s, p) => s + p.punkte, 0) / verlauf.length : null;

  return (
    <div className="stack">
      <h1>Statistik</h1>
      <div className="stat-grid">
        <div className="stat">
          <div className="stat-label">Ø Halbjahresergebnisse</div>
          <div className="stat-wert">{formatPunkte(hjSchnitt, 1)}</div>
          <div className="stat-sub muted">{alleHj.length} Ergebnisse</div>
        </div>
        <div className="stat">
          <div className="stat-label">Bestes Fach</div>
          <div className="stat-wert stat-text">{mitSchnitt[0]?.f.name ?? '–'}</div>
          <div className="stat-sub muted">{mitSchnitt[0] ? `${formatPunkte(mitSchnitt[0].g, 1)} Punkte` : ''}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Schwächstes Fach</div>
          <div className="stat-wert stat-text">{mitSchnitt.length > 1 ? mitSchnitt[mitSchnitt.length - 1].f.name : '–'}</div>
          <div className="stat-sub muted">
            {mitSchnitt.length > 1 ? `${formatPunkte(mitSchnitt[mitSchnitt.length - 1].g, 1)} Punkte` : ''}
          </div>
        </div>
        <div className="stat">
          <div className="stat-label">Eingetragene Noten</div>
          <div className="stat-wert">{alleNoten.length}</div>
          <div className="stat-sub muted">
            {alleNoten.filter((n) => n.art === 'schulaufgabe').length} Schulaufgaben
          </div>
        </div>
      </div>

      <Card
        titel="Fächervergleich"
        aktion={
          <button className="btn btn-klein btn-sekundaer" onClick={() => setTabelleVergleich((v) => !v)}>
            {tabelleVergleich ? 'Diagramm' : 'Tabelle'}
          </button>
        }
      >
        <div className="legende-chart" aria-hidden={tabelleVergleich}>
          <span>
            <i className="swatch" style={{ background: 'var(--series-1)' }} /> {HALBJAHR_LABEL.h1}
          </span>
          <span>
            <i className="swatch" style={{ background: 'var(--series-2)' }} /> {HALBJAHR_LABEL.h2}
          </span>
        </div>
        {tabelleVergleich ? (
          <table className="tabelle">
            <thead>
              <tr>
                <th scope="col">Fach</th>
                <th scope="col" className="num">13/1</th>
                <th scope="col" className="num">13/2</th>
              </tr>
            </thead>
            <tbody>
              {zeilen.map((z) => (
                <tr key={z.label}>
                  <th scope="row">{z.label}</th>
                  <td className="num">{z.werte[0] ?? '–'}</td>
                  <td className="num">{z.werte[1] ?? '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <GruppierteBalken
            zeilen={zeilen}
            serien={[HALBJAHR_LABEL.h1, HALBJAHR_LABEL.h2]}
            referenz={{ wert: 4, label: 'Grenze' }}
          />
        )}
      </Card>

      <Card
        titel="Notenverlauf"
        aktion={
          <button className="btn btn-klein btn-sekundaer" onClick={() => setTabelleVerlauf((v) => !v)}>
            {tabelleVerlauf ? 'Diagramm' : 'Tabelle'}
          </button>
        }
      >
        <div className="filter-reihe">
          <label className="feld feld-inline">
            <span>Fach</span>
            <select value={fachId} onChange={(e) => setFachId(e.target.value)}>
              <option value="alle">Alle Fächer (nur Punkte)</option>
              {faecher.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>
          <span className="muted legende-formen">
            <i className="form-quadrat" /> Schulaufgabe <i className="form-kreis" /> Kleiner LN
          </span>
        </div>
        {verlauf.length === 0 ? (
          <p className="muted">Noch keine Noten eingetragen.</p>
        ) : tabelleVerlauf ? (
          <table className="tabelle">
            <thead>
              <tr>
                <th scope="col">Datum</th>
                <th scope="col">Leistung</th>
                <th scope="col" className="num">Punkte</th>
              </tr>
            </thead>
            <tbody>
              {verlauf.map((p, i) => (
                <tr key={i}>
                  <td>{p.datum ? p.datum.split('-').reverse().join('.') : '–'}</td>
                  <td>{p.titel || (p.schulaufgabe ? 'Schulaufgabe' : 'Kleiner LN')}</td>
                  <td className="num">{p.punkte}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <VerlaufLinie
            punkte={verlauf}
            linie={fachId !== 'alle'}
            referenz={verlaufSchnitt !== null ? { wert: Math.round(verlaufSchnitt * 10) / 10, label: 'Ø' } : undefined}
          />
        )}
      </Card>
    </div>
  );
}

import { typName } from '../lib/defaults';
import { useState } from 'react';
import { GruppierteBalken, VerlaufLinie } from '../components/charts';
import type { VerlaufPunkt } from '../components/charts';
import { Card } from '../components/ui';
import { Hantel, Saeulen, XYLinie } from '../components/visuals';
import { aktiveFaecher, formatExakt, gesamtergebnis, halbjahrErgebnis, punkteZuNote, punkteZuNoteDezimal } from '../lib/calc';
import { alleNoten, kennzahlen, monatsSchnitt, saVsKlein, trends, verteilung } from '../lib/stats';
import type { AppDaten } from '../lib/types';
import { HALBJAHR_LABEL } from '../lib/types';

const MONATE = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const monatLabel = (m: string) => `${MONATE[Number(m.slice(5, 7)) - 1]} ${m.slice(2, 4)}`;

function TabellenUmschalter({ an, set }: { an: boolean; set: (v: boolean) => void }) {
  return (
    <button className="btn btn-klein btn-sekundaer" onClick={() => set(!an)}>
      {an ? 'Diagramm' : 'Tabelle'}
    </button>
  );
}

export function StatistikSeite({ daten }: { daten: AppDaten; navigate: (p: string) => void }) {
  const faecher = aktiveFaecher(daten);
  const noten = alleNoten(daten);
  const [tVergleich, setTVergleich] = useState(false);
  const [tVerlauf, setTVerlauf] = useState(false);
  const [tVerteilung, setTVerteilung] = useState(false);
  const [tMonat, setTMonat] = useState(false);
  const [sortierung, setSortierung] = useState<'reihenfolge' | 'beste'>('reihenfolge');
  const [fachIdWahl, setFachId] = useState<string>(
    () => faecher.find((f) => f.noten.h1.length + f.noten.h2.length > 0)?.id ?? 'alle',
  );
  const fachId = fachIdWahl === 'alle' || faecher.some((f) => f.id === fachIdWahl) ? fachIdWahl : 'alle';

  if (noten.length === 0) {
    return (
      <div className="stack">
        <h1>Statistik</h1>
        <Card>
          <p className="muted">Noch keine Noten eingetragen. Sobald du Noten hast, siehst du hier Verteilung, Entwicklung und Vergleiche.</p>
        </Card>
      </div>
    );
  }

  const k = kennzahlen(noten.map((n) => n.punkte));
  const sk = saVsKlein(noten);
  const v = verteilung(noten);
  const monate = monatsSchnitt(noten);
  const tr = trends(daten);
  const mitSchnitt = faecher
    .map((f) => ({ f, g: gesamtergebnis(f).roh }))
    .filter((x): x is { f: (typeof faecher)[number]; g: number } => x.g !== null)
    .sort((a, b) => b.g - a.g);
  const besserGeworden = tr.filter((t) => t.delta !== null && t.delta > 0).length;
  const schlechterGeworden = tr.filter((t) => t.delta !== null && t.delta < 0).length;
  const unter5 = noten.filter((n) => n.punkte < 5).length;

  let zeilen = faecher.map((f) => ({
    label: f.name,
    werte: [halbjahrErgebnis(f, 'h1').punkte, halbjahrErgebnis(f, 'h2').punkte],
    schnitt: gesamtergebnis(f).roh ?? -1,
  }));
  if (sortierung === 'beste') zeilen = [...zeilen].sort((a, b) => b.schnitt - a.schnitt);

  const verlauf: VerlaufPunkt[] = (fachId === 'alle' ? faecher : faecher.filter((f) => f.id === fachId))
    .flatMap((f) =>
      [...f.noten.h1, ...f.noten.h2].map((n) => ({
        datum: n.datum,
        punkte: n.punkte,
        titel: `${fachId === 'alle' ? `${f.name}: ` : ''}${n.titel || typName(n, daten.einstellungen.leistungsarten)}`,
        schulaufgabe: n.art === 'schulaufgabe',
      })),
    )
    .sort((a, b) => (a.datum || '').localeCompare(b.datum || ''));
  const verlaufSchnitt = verlauf.length ? verlauf.reduce((s, p) => s + p.punkte, 0) / verlauf.length : null;

  return (
    <div className="stack">
      <h1>Statistik</h1>

      <div className="stat-grid">
        <div className="stat">
          <div className="stat-label">Ø aller Noten</div>
          <div className="stat-wert">{formatExakt(k.mittel)}</div>
          <div className="stat-sub muted">
            Note {k.mittel !== null ? `${punkteZuNote(k.mittel)} ≈ ${formatExakt(punkteZuNoteDezimal(k.mittel))}` : '–'} · {k.n} Noten
          </div>
        </div>
        <div className="stat">
          <div className="stat-label">Median</div>
          <div className="stat-wert">{formatExakt(k.median)}</div>
          <div className="stat-sub muted">die Hälfte deiner Noten liegt darüber</div>
        </div>
        <div className="stat">
          <div className="stat-label">Schwankung</div>
          <div className="stat-wert">±{formatExakt(k.streuung)}</div>
          <div className="stat-sub muted">
            {k.streuung === null ? '' : k.streuung < 2 ? 'sehr konstant' : k.streuung < 3.5 ? 'normal' : 'starke Schwankungen'}
          </div>
        </div>
        <div className="stat">
          <div className="stat-label">Schulaufgaben / andere Noten</div>
          <div className="stat-wert stat-vergleich">
            {formatExakt(sk.sa)} <span className="muted">/</span> {formatExakt(sk.klein)}
          </div>
          <div className="stat-sub muted">
            {sk.sa !== null && sk.klein !== null
              ? sk.sa >= sk.klein
                ? 'in Schulaufgaben stärker'
                : `in Schulaufgaben ${formatExakt(sk.klein - sk.sa)} P schwächer`
              : 'Ø Punkte'}
          </div>
        </div>
        <div className="stat">
          <div className="stat-label">Bestes Fach</div>
          <div className="stat-wert stat-text">{mitSchnitt[0]?.f.name ?? '–'}</div>
          <div className="stat-sub muted">{mitSchnitt[0] ? `${formatExakt(mitSchnitt[0].g)} Punkte` : ''}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Schwächstes Fach</div>
          <div className="stat-wert stat-text">{mitSchnitt.length > 1 ? mitSchnitt[mitSchnitt.length - 1].f.name : '–'}</div>
          <div className="stat-sub muted">
            {mitSchnitt.length > 1 ? `${formatExakt(mitSchnitt[mitSchnitt.length - 1].g)} Punkte` : ''}
          </div>
        </div>
        <div className="stat">
          <div className="stat-label">Entwicklung 13/1 → 13/2</div>
          <div className="stat-wert stat-vergleich">
            <span className="plus">▲ {besserGeworden}</span> <span className="minus">▼ {schlechterGeworden}</span>
          </div>
          <div className="stat-sub muted">Fächer besser / schlechter</div>
        </div>
        <div className="stat">
          <div className="stat-label">Spannweite</div>
          <div className="stat-wert">
            {k.min}–{k.max}
          </div>
          <div className="stat-sub muted">
            {unter5} {unter5 === 1 ? 'Note' : 'Noten'} unter 5 Punkten
          </div>
        </div>
      </div>

      <div className="zwei-spalten">
        <Card titel="Notenverteilung" aktion={<TabellenUmschalter an={tVerteilung} set={setTVerteilung} />}>
          {tVerteilung ? (
            <table className="tabelle">
              <thead>
                <tr>
                  <th scope="col">Punkte</th>
                  <th scope="col">Note</th>
                  <th scope="col" className="num">Anzahl</th>
                </tr>
              </thead>
              <tbody>
                {v.map((n, p) => (n > 0 ? (
                  <tr key={p}>
                    <td>{p}</td>
                    <td>{punkteZuNote(p)}</td>
                    <td className="num">{n}</td>
                  </tr>
                ) : null))}
              </tbody>
            </table>
          ) : (
            <Saeulen werte={v} labels={v.map((_, p) => String(p))} einheit={v.length === 1 ? 'Note' : 'Noten'} />
          )}
          <p className="muted klein-text">Wie oft du welche Punktzahl bekommen hast (alle Fächer, beide Halbjahre).</p>
        </Card>

        <Card titel="Entwicklung pro Fach">
          <Hantel
            labelA={HALBJAHR_LABEL.h1}
            labelB={HALBJAHR_LABEL.h2}
            zeilen={tr.map((t) => ({ label: t.fach.name, a: t.h1, b: t.h2, href: `#/fach/${t.fach.id}` }))}
          />
        </Card>
      </div>

      <Card
        titel="Fächervergleich"
        aktion={
          <div className="knopfreihe knopfreihe-eng">
            <select aria-label="Sortierung" value={sortierung} onChange={(e) => setSortierung(e.target.value as typeof sortierung)}>
              <option value="reihenfolge">Fächer-Reihenfolge</option>
              <option value="beste">Beste zuerst</option>
            </select>
            <TabellenUmschalter an={tVergleich} set={setTVergleich} />
          </div>
        }
      >
        <div className="legende-chart">
          <span>
            <i className="swatch" style={{ background: 'var(--series-1)' }} /> {HALBJAHR_LABEL.h1}
          </span>
          <span>
            <i className="swatch" style={{ background: 'var(--series-2)' }} /> {HALBJAHR_LABEL.h2}
          </span>
        </div>
        {tVergleich ? (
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
          <GruppierteBalken zeilen={zeilen} serien={[HALBJAHR_LABEL.h1, HALBJAHR_LABEL.h2]} referenz={{ wert: 4, label: 'Grenze' }} />
        )}
      </Card>

      {monate.length > 1 && (
        <Card titel="Monatsschnitt" aktion={<TabellenUmschalter an={tMonat} set={setTMonat} />}>
          {tMonat ? (
            <table className="tabelle">
              <thead>
                <tr>
                  <th scope="col">Monat</th>
                  <th scope="col" className="num">Ø Punkte</th>
                  <th scope="col" className="num">Noten</th>
                </tr>
              </thead>
              <tbody>
                {monate.map((m) => (
                  <tr key={m.monat}>
                    <td>{monatLabel(m.monat)}</td>
                    <td className="num">{formatExakt(m.schnitt)}</td>
                    <td className="num">{m.anzahl}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <XYLinie
              ariaLabel="Durchschnittliche Punkte pro Monat"
              punkte={monate.map((m, i) => ({
                x: i,
                y: m.schnitt,
                tip: (
                  <>
                    <strong>{monatLabel(m.monat)}</strong>
                    <br />Ø {formatExakt(m.schnitt)} Punkte · {m.anzahl} {m.anzahl === 1 ? 'Note' : 'Noten'}
                  </>
                ),
              }))}
              xMin={0}
              xMax={monate.length - 1}
              yMin={0}
              yMax={15}
              xTicks={monate.map((_, i) => i).filter((i) => monate.length <= 8 || i % Math.ceil(monate.length / 8) === 0)}
              formatX={(i) => monatLabel(monate[i].monat)}
              yTicks={[0, 5, 10, 15]}
              referenzen={k.mittel !== null ? [{ y: k.mittel, label: `Ø ${formatExakt(k.mittel)}` }] : []}
            />
          )}
          <p className="muted klein-text">Durchschnitt aller Noten, die in einem Monat geschrieben wurden.</p>
        </Card>
      )}

      <Card titel="Notenverlauf" aktion={<TabellenUmschalter an={tVerlauf} set={setTVerlauf} />}>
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
            <span>
              <i className="form-quadrat" /> Schulaufgabe
            </span>
            <span>
              <i className="form-kreis" /> Ex, Kurzarbeit, mündlich
            </span>
          </span>
        </div>
        {verlauf.length === 0 ? (
          <p className="muted">In diesem Fach gibt es noch keine Noten.</p>
        ) : tVerlauf ? (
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

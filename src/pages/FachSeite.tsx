import { useState } from 'react';
import { VerlaufLinie } from '../components/charts';
import { Card, PunkteChip, PunkteSelect, Zahlenfeld } from '../components/ui';
import { ErgebnisStreifen, SegmentBalken } from '../components/visuals';
import { anteile, fachSzenario } from '../lib/stats';
import {
  fachZiel,
  formatPunkte,
  gesamtergebnis,
  halbjahrErgebnis,
  punkteZuNote,
} from '../lib/calc';
import { neueId } from '../lib/defaults';
import type { AppDaten, Fach, HalbjahrKey, LeistungsArt, Note } from '../lib/types';
import { HALBJAHR_LABEL, HALBJAHRE } from '../lib/types';
import type { Updater } from '../store';

function heute(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatDatum(iso: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y.slice(2)}`;
}

interface Props {
  daten: AppDaten;
  fach: Fach;
  update: Updater;
  navigate: (p: string) => void;
  hj: HalbjahrKey;
}

export function FachSeite({ fach, update, navigate, hj }: Props) {
  const ergebnis = halbjahrErgebnis(fach, hj);
  const ge = gesamtergebnis(fach);
  const noten = [...fach.noten[hj]].sort((a, b) => (a.datum || '').localeCompare(b.datum || ''));

  const setFach = (fn: (f: Fach) => void) =>
    update((d) => {
      const f = d.faecher.find((x) => x.id === fach.id);
      if (f) fn(f);
    });

  const [bearbeite, setBearbeite] = useState<Note | null>(null);
  // Zähler, damit das Formular nach dem Speichern geleert wird
  const [formularNr, setFormularNr] = useState(0);
  const ant = anteile(fach.noten[hj]);
  const anzahlSa = fach.noten[hj].filter((n) => n.art === 'schulaufgabe').length;

  return (
    <div className="stack">
      <div className="seitenkopf">
        <button className="btn btn-text" onClick={() => navigate('/uebersicht')}>
          ← Übersicht
        </button>
        <h1>{fach.name}</h1>
        <div className="tags">
          {fach.pruefungsfach && <span className="tag">Prüfungsfach</span>}
          {fach.nurAllgemein && <span className="tag">nur allg. HSR</span>}
        </div>
      </div>

      <div className="segment" role="tablist" aria-label="Halbjahr">
        {HALBJAHRE.map((h) => {
          const e = halbjahrErgebnis(fach, h);
          return (
            <button
              key={h}
              role="tab"
              aria-selected={h === hj}
              className={h === hj ? 'aktiv' : ''}
              onClick={() => navigate(`/fach/${fach.id}/${h}`)}
            >
              {HALBJAHR_LABEL[h]}
              <span className="segment-wert">{e.punkte === null ? '–' : `${e.punkte} P`}</span>
            </button>
          );
        })}
      </div>

      <div className="hero-grid">
        <Card className="hero">
          <div className="hero-label">Halbjahresergebnis {HALBJAHR_LABEL[hj]}</div>
          <div className="hero-wert">
            {ergebnis.punkte ?? '–'}
            {ergebnis.punkte !== null && <span className="hero-einheit"> Punkte · Note {punkteZuNote(ergebnis.punkte)}</span>}
          </div>
          <div className="hero-sub">
            {ergebnis.fest ? (
              <>Offiziell festgesetzt{ergebnis.roh !== null && <> (berechnet wären {formatPunkte(ergebnis.roh)})</>}</>
            ) : ergebnis.roh === null ? (
              'Noch keine Noten in diesem Halbjahr.'
            ) : (
              <>
                {ergebnis.schulaufgaben.length > 0 && <>Schulaufgaben: {ergebnis.schulaufgaben.join(', ')} · </>}
                Kleine LN Ø {formatPunkte(ergebnis.kleinSchnitt)} → exakt {formatPunkte(ergebnis.roh, 3)}
              </>
            )}
          </div>
          <p className="formel muted">
            Formel: (Summe der Schulaufgaben + Ø kleine Leistungsnachweise) ÷ (Anzahl Schulaufgaben + 1), gerundet
          </p>
        </Card>
        <Zielrechner noten={fach.noten[hj]} />
      </div>

      {fach.noten[hj].length > 0 && (
        <Card titel="So setzt sich das Ergebnis zusammen">
          <SegmentBalken
            gesamt={0}
            restLabel=""
            segmente={[
              ...Array.from({ length: anzahlSa }, (_, i) => ({
                label: anzahlSa > 1 ? `${i + 1}. Schulaufgabe` : 'Schulaufgabe',
                wert: ant.schulaufgaben / anzahlSa,
                farbe: 'var(--series-1)',
              })),
              ...(ant.klein > 0 ? [{ label: 'Kleine Leistungsnachweise', wert: ant.klein, farbe: 'var(--series-2)' }] : []),
            ].map((x) => ({ ...x, wert: Math.round(x.wert * 1000) / 10 }))}
          />
          <p className="muted klein-text">
            Angaben in Prozent. Jede Schulaufgabe zählt so viel wie alle kleinen Leistungsnachweise zusammen (deren Schnitt:{' '}
            {formatPunkte(ergebnis.kleinSchnitt)} Punkte).
          </p>
          {fach.noten[hj].length > 1 && (
            <VerlaufLinie
              punkte={[...fach.noten[hj]]
                .sort((a, b) => (a.datum || '').localeCompare(b.datum || ''))
                .map((n) => ({ datum: n.datum, punkte: n.punkte, titel: n.titel, schulaufgabe: n.art === 'schulaufgabe' }))}
              referenz={ergebnis.punkte !== null ? { wert: ergebnis.punkte, label: 'Halbjahr' } : undefined}
            />
          )}
        </Card>
      )}

      <Card titel={`Noten ${HALBJAHR_LABEL[hj]}`}>
        {noten.length === 0 ? (
          <p className="muted">Noch keine Noten. Füge unten deine erste hinzu.</p>
        ) : (
          <ul className="noten-liste">
            {noten.map((n) => (
              <li key={n.id} className={bearbeite?.id === n.id ? 'bearbeitet' : ''}>
                <PunkteChip punkte={n.punkte} />
                <div className="noten-info">
                  <strong>{n.titel || (n.art === 'schulaufgabe' ? 'Schulaufgabe' : 'Kleiner Leistungsnachweis')}</strong>
                  <span className="muted">
                    {n.art === 'schulaufgabe' ? 'Schulaufgabe' : `Kleiner LN${n.gewicht !== 1 ? ` · Gewicht ${formatPunkte(n.gewicht)}` : ''}`}
                    {n.datum && ` · ${formatDatum(n.datum)}`}
                  </span>
                </div>
                <div className="noten-aktionen">
                  <button className="btn btn-icon" aria-label={`${n.titel || 'Note'} bearbeiten`} onClick={() => setBearbeite(n)}>
                    ✎
                  </button>
                  <button
                    className="btn btn-icon btn-gefahr"
                    aria-label={`${n.titel || 'Note'} löschen`}
                    onClick={() => {
                      if (confirm('Diese Note löschen?')) {
                        setFach((f) => (f.noten[hj] = f.noten[hj].filter((x) => x.id !== n.id)));
                        if (bearbeite?.id === n.id) setBearbeite(null);
                      }
                    }}
                  >
                    🗑
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <NotenFormular
          key={bearbeite?.id ?? `neu-${formularNr}`}
          start={bearbeite}
          onAbbrechen={() => setBearbeite(null)}
          onSpeichern={(n) => {
            setFach((f) => {
              const i = f.noten[hj].findIndex((x) => x.id === n.id);
              if (i >= 0) f.noten[hj][i] = n;
              else f.noten[hj].push(n);
            });
            setBearbeite(null);
            setFormularNr((x) => x + 1);
          }}
        />
      </Card>

      <Card titel="Offizielles Halbjahresergebnis">
        <p className="muted">
          Optional: Wenn dein Zeugnis/Notenbogen ein anderes Ergebnis zeigt (z. B. weil Leistungen anders gewichtet wurden),
          trag es hier ein. Es ersetzt dann die Berechnung.
        </p>
        <label className="feld">
          <span>{HALBJAHR_LABEL[hj]}</span>
          <PunkteSelect
            leer="automatisch berechnen"
            value={fach.hjFest[hj]}
            onChange={(v) => setFach((f) => (f.hjFest[hj] = v))}
            label={`Offizielles Ergebnis ${HALBJAHR_LABEL[hj]}`}
          />
        </label>
      </Card>

      {fach.pruefungsfach && (
        <Card titel="Abschlussprüfung">
          <div className="form-grid">
            <label className="feld">
              <span>Ergebnis</span>
              <PunkteSelect leer="noch nicht geschrieben" value={fach.pruefung} onChange={(v) => setFach((f) => (f.pruefung = v))} />
            </label>
            <label className="feld">
              <span>Erwartet (für die Prognose)</span>
              <PunkteSelect
                leer="keine Angabe"
                value={fach.pruefungErwartet}
                onChange={(v) => setFach((f) => (f.pruefungErwartet = v))}
              />
            </label>
          </div>
          <p className="muted">
            Gesamtergebnis des Fachs = (13/1 + 13/2 + 2 × Prüfung) ÷ 4 →{' '}
            <strong>{ge.punkte === null ? '–' : `${ge.punkte} Punkte`}</strong>
            {ge.roh !== null && <> (exakt {formatPunkte(ge.roh)})</>}
          </p>
        </Card>
      )}
      {!fach.pruefungsfach && (
        <p className="muted zentriert">
          Gesamtergebnis (Ø beider Halbjahre): <strong>{ge.punkte === null ? '–' : `${ge.punkte} Punkte`}</strong>
        </p>
      )}
    </div>
  );
}

function NotenFormular({
  start,
  onSpeichern,
  onAbbrechen,
}: {
  start: Note | null;
  onSpeichern: (n: Note) => void;
  onAbbrechen: () => void;
}) {
  const [art, setArt] = useState<LeistungsArt>(start?.art ?? 'klein');
  const [punkte, setPunkte] = useState<number | null>(start?.punkte ?? null);
  const [gewicht, setGewicht] = useState<number>(start?.gewicht ?? 1);
  const [titel, setTitel] = useState(start?.titel ?? '');
  const [datum, setDatum] = useState(start?.datum ?? heute());

  return (
    <form
      className="noten-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (punkte === null) return;
        onSpeichern({
          id: start?.id ?? neueId(),
          art,
          punkte,
          gewicht: art === 'klein' ? Math.max(0.1, gewicht) : 1,
          titel: titel.trim(),
          datum,
        });
      }}
    >
      <h3>{start ? 'Note bearbeiten' : 'Note hinzufügen'}</h3>
      <div className="segment segment-klein" role="radiogroup" aria-label="Art der Leistung">
        <button type="button" role="radio" aria-checked={art === 'klein'} className={art === 'klein' ? 'aktiv' : ''} onClick={() => setArt('klein')}>
          Kleiner LN
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={art === 'schulaufgabe'}
          className={art === 'schulaufgabe' ? 'aktiv' : ''}
          onClick={() => setArt('schulaufgabe')}
        >
          Schulaufgabe
        </button>
      </div>
      <div className="form-grid">
        <label className="feld">
          <span>Punkte</span>
          <PunkteSelect leer="Punkte wählen" value={punkte} onChange={setPunkte} />
        </label>
        {art === 'klein' && (
          <label className="feld">
            <span>Gewicht</span>
            <select value={String(gewicht)} onChange={(e) => setGewicht(Number(e.target.value))}>
              <option value="0.5">½ (z. B. kurze Abfrage)</option>
              <option value="1">1 (normal: Ex, mündlich)</option>
              <option value="2">2 (z. B. Kurzarbeit, Referat)</option>
              <option value="3">3</option>
              {![0.5, 1, 2, 3].includes(gewicht) && <option value={String(gewicht)}>{formatPunkte(gewicht)}</option>}
            </select>
          </label>
        )}
        <label className="feld">
          <span>Bezeichnung</span>
          <input
            type="text"
            value={titel}
            placeholder={art === 'schulaufgabe' ? 'z. B. 1. Schulaufgabe' : 'z. B. Ex, Abfrage, Referat'}
            onChange={(e) => setTitel(e.target.value)}
          />
        </label>
        <label className="feld">
          <span>Datum</span>
          <input type="date" value={datum} onChange={(e) => setDatum(e.target.value)} />
        </label>
      </div>
      <div className="knopfreihe">
        <button type="submit" className="btn btn-primaer" disabled={punkte === null}>
          {start ? 'Speichern' : 'Hinzufügen'}
        </button>
        {start && (
          <button type="button" className="btn btn-sekundaer" onClick={onAbbrechen}>
            Abbrechen
          </button>
        )}
      </div>
    </form>
  );
}

function Zielrechner({ noten }: { noten: Note[] }) {
  const [ziel, setZiel] = useState(10);
  const [art, setArt] = useState<LeistungsArt>('schulaufgabe');
  const [gewicht, setGewicht] = useState(1);
  const r = fachZiel(noten, ziel, art, gewicht);
  return (
    <Card titel="Was brauche ich?" className="zielrechner">
      <div className="form-grid">
        <label className="feld">
          <span>Ziel im Halbjahr</span>
          <PunkteSelect value={ziel} onChange={(v) => setZiel(v ?? 0)} />
        </label>
        <label className="feld">
          <span>Nächste Leistung</span>
          <select value={art} onChange={(e) => setArt(e.target.value as LeistungsArt)}>
            <option value="schulaufgabe">Schulaufgabe</option>
            <option value="klein">Kleiner LN</option>
          </select>
        </label>
        {art === 'klein' && (
          <label className="feld">
            <span>Gewicht</span>
            <Zahlenfeld value={gewicht} min={0.5} step={0.5} onChange={setGewicht} />
          </label>
        )}
      </div>
      <div className={`ziel-ergebnis ziel-${r.status}`}>
        {r.status === 'sicher' && <>Schon sicher – selbst mit 0 Punkten bleibst du bei mindestens {ziel} Punkten.</>}
        {r.status === 'moeglich' && (
          <>
            Du brauchst mindestens <strong>{r.benoetigt} Punkte</strong> (Note {punkteZuNote(r.benoetigt!)}).
          </>
        )}
        {r.status === 'unmoeglich' && <>Mit einer einzigen Leistung nicht mehr erreichbar – selbst 15 Punkte reichen nicht.</>}
      </div>
      <h3 className="unterueberschrift">Was wäre wenn …</h3>
      <ErgebnisStreifen werte={fachSzenario(noten, art, gewicht)} ziel={ziel} beschriftung="Halbjahresergebnis je nach Punkten in der nächsten Leistung" />
    </Card>
  );
}

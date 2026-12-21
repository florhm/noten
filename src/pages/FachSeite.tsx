import { useState } from 'react';
import { Icon } from '../components/Icon';
import { VerlaufLinie } from '../components/charts';
import { useToast } from '../components/Toast';
import { Card, PunkteChip, PunkteSelect } from '../components/ui';
import { ErgebnisStreifen, Leiter, SegmentBalken } from '../components/visuals';
import { anteile, fachSzenario } from '../lib/stats';
import {
  berechneAbi,
  fachZiel,
  gestrichenProFach,
  formatExakt,
  formatPunkte,
  punkteZuNoteDezimal,
  gesamtergebnisAnzeige,
  halbjahrErgebnis,
  pruefungsErgebnis,
  punkteZuNote,
} from '../lib/calc';
import { neueId, typName } from '../lib/defaults';
import { istGueltigesDatum, lokalesDatum, passenderTermin, tageBis, zielText } from '../lib/termine';
import type { AppDaten, Fach, HalbjahrKey, Leistungstyp, Note, Termin } from '../lib/types';
import { HALBJAHR_LABEL, HALBJAHRE } from '../lib/types';
import type { Updater } from '../store';
import { TerminZeile } from './Uebersicht';

const heute = () => lokalesDatum();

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

export function FachSeite({ daten, fach, update, navigate, hj }: Props) {
  const ergebnis = halbjahrErgebnis(fach, hj);
  const gestr = gestrichenProFach(berechneAbi(daten).einbringung).get(fach.id);
  const ge = gesamtergebnisAnzeige(fach, gestr);
  const arten = daten.einstellungen.leistungsarten;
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
  const toast = useToast();
  const termine = daten.termine
    .filter((t) => t.fachId === fach.id)
    .sort((a, b) => a.datum.localeCompare(b.datum));
  // Zielstatus bezogen auf das gerade angezeigte Halbjahr
  const zielHj =
    fach.zielPunkte !== null && ergebnis.punkte !== null
      ? zielText({
          ziel: fach.zielPunkte,
          hj,
          punkte: ergebnis.punkte,
          erreicht: ergebnis.punkte >= fach.zielPunkte,
          fehlt: Math.max(0, fach.zielPunkte - ergebnis.punkte),
        })
      : null;

  const loescheNote = (n: Note) => {
    const i = fach.noten[hj].findIndex((x) => x.id === n.id);
    setFach((f) => (f.noten[hj] = f.noten[hj].filter((x) => x.id !== n.id)));
    if (bearbeite?.id === n.id) setBearbeite(null);
    toast(`Note „${n.titel || typName(n, arten)}“ (${n.punkte} P) gelöscht`, {
      rueckgaengig: () =>
        setFach((f) => {
          if (!f.noten[hj].some((x) => x.id === n.id)) f.noten[hj].splice(Math.min(i, f.noten[hj].length), 0, n);
        }),
    });
  };

  const entferneTermin = (t: Termin) => {
    const i = daten.termine.findIndex((x) => x.id === t.id);
    update((d) => {
      d.termine = d.termine.filter((x) => x.id !== t.id);
    });
    toast(`Termin „${t.titel || typName(t, arten)}“ entfernt`, {
      rueckgaengig: () =>
        update((d) => {
          if (!d.termine.some((x) => x.id === t.id)) d.termine.splice(Math.min(i, d.termine.length), 0, t);
        }),
    });
  };

  /** Fälliger Termin, zu dem die neue Note wahrscheinlich gehört */
  const faellig = (typ: Pick<Note, 'art' | 'typ'>) => passenderTermin(daten.termine, fach.id, hj, typ.art, heute(), typ.typ);

  return (
    <div className="stack">
      <div className="seitenkopf">
        <button className="btn btn-text" onClick={() => navigate('/uebersicht')}>
          <Icon name="zurueck" groesse={16} /> Übersicht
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
          <Leiter punkte={ergebnis.punkte} ziel={fach.zielPunkte} gross />
          {ergebnis.roh !== null && !ergebnis.fest && (
            <div className="hero-genau">
              genau <strong>{formatExakt(ergebnis.roh)} Punkte</strong> · Note ≈ <strong>{formatExakt(punkteZuNoteDezimal(ergebnis.roh))}</strong>
            </div>
          )}
          <div className="hero-sub">
            {ergebnis.fest ? (
              <>Offiziell festgesetzt{ergebnis.roh !== null && <> (berechnet wären {formatExakt(ergebnis.roh)})</>}</>
            ) : ergebnis.roh === null ? (
              'Noch keine Noten in diesem Halbjahr.'
            ) : (
              <>
                {ergebnis.schulaufgaben.length > 0 && <>Schulaufgaben: {ergebnis.schulaufgaben.join(', ')} · </>}
                Ø Ex/Kurzarbeit/Mündlich {formatExakt(ergebnis.kleinSchnitt)}
              </>
            )}
          </div>
          <p className="formel muted">
            Formel: (Summe der Schulaufgaben + Ø kleine Leistungsnachweise) ÷ (Anzahl Schulaufgaben + 1), gerundet
          </p>
          <div className="fach-ziel-feld">
            <label className="feld">
              <span>Mein Ziel in diesem Fach</span>
              <PunkteSelect
                leer="kein Ziel"
                value={fach.zielPunkte}
                onChange={(v) => setFach((f) => (f.zielPunkte = v))}
                label="Mein Ziel in diesem Fach"
              />
            </label>
            {zielHj && <span className={`ziel-anzeige ${zielHj.status}`}>{zielHj.text} in {HALBJAHR_LABEL[hj]}</span>}
          </div>
        </Card>
        <Zielrechner key={`${fach.id}-${fach.zielPunkte}`} noten={fach.noten[hj]} start={fach.zielPunkte} arten={arten} />
      </div>

      <Card titel={`Noten ${HALBJAHR_LABEL[hj]}`}>
        {noten.length === 0 ? (
          <p className="muted">Noch keine Noten. Füge unten deine erste hinzu.</p>
        ) : (
          <ul className="noten-liste">
            {noten.map((n) => (
              <li key={n.id} className={bearbeite?.id === n.id ? 'bearbeitet' : ''}>
                <PunkteChip punkte={n.punkte} />
                <div className="noten-info">
                  <strong>{n.titel || typName(n, arten)}</strong>
                  <span className="muted">
                    {typName(n, arten)}
                    {n.art === 'klein' && ` · ${formatPunkte(n.gewicht)}-fach`}
                    {n.datum && ` · ${formatDatum(n.datum)}`}
                  </span>
                </div>
                <div className="noten-aktionen">
                  <button className="btn btn-icon" aria-label={`${n.titel || 'Note'} bearbeiten`} onClick={() => setBearbeite(n)}>
                    <Icon name="bearbeiten" groesse={18} />
                  </button>
                  <button
                    className="btn btn-icon btn-gefahr"
                    aria-label={`${n.titel || 'Note'} löschen`}
                    onClick={() => loescheNote(n)}
                  >
                    <Icon name="loeschen" groesse={18} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <NotenFormular
          key={bearbeite?.id ?? `neu-${formularNr}`}
          start={bearbeite}
          arten={arten}
          vorschlag={(typ) => {
            const t = faellig({ art: typ.art, typ: typ.id });
            return t?.titel || undefined;
          }}
          onAbbrechen={() => setBearbeite(null)}
          onSpeichern={(n) => {
            const neu = !fach.noten[hj].some((x) => x.id === n.id);
            const erledigt = neu ? faellig(n) : null;
            const ti = erledigt ? daten.termine.findIndex((x) => x.id === erledigt.id) : -1;
            update((d) => {
              const f = d.faecher.find((x) => x.id === fach.id);
              if (!f) return;
              const i = f.noten[hj].findIndex((x) => x.id === n.id);
              if (i >= 0) f.noten[hj][i] = n;
              else f.noten[hj].push(n);
              if (erledigt) d.termine = d.termine.filter((x) => x.id !== erledigt.id);
            });
            if (erledigt) {
              toast(`Note gespeichert · Termin „${erledigt.titel || typName(erledigt, arten)}“ als erledigt entfernt`, {
                rueckgaengig: () =>
                  update((d) => {
                    if (!d.termine.some((x) => x.id === erledigt.id)) d.termine.splice(Math.min(ti, d.termine.length), 0, erledigt);
                  }),
              });
            }
            setBearbeite(null);
            setFormularNr((x) => x + 1);
          }}
        />
      </Card>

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
            {formatExakt(ergebnis.kleinSchnitt)} Punkte).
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

      <Card titel="Termine">
        {termine.length === 0 ? (
          <p className="muted">Keine angekündigten Leistungen. Trag deine nächste Schulaufgabe oder Ex ein, dann erscheint sie mit Countdown in der Übersicht.</p>
        ) : (
          <ul className="termin-liste">
            {termine.map((t) => {
              const tage = tageBis(t.datum, heute());
              return (
                <TerminZeile key={t.id} info={{ termin: t, fach, tage }} vorbei={tage < 0} mitFach={false} arten={arten}>
                  {tage < 0 && t.hj !== hj && (
                    <a className="btn btn-klein btn-sekundaer" href={`#/fach/${fach.id}/${t.hj}`}>
                      Zu {HALBJAHR_LABEL[t.hj]}
                    </a>
                  )}
                  <button className="btn btn-icon btn-gefahr" aria-label={`Termin ${t.titel || typName(t, arten)} löschen`} onClick={() => entferneTermin(t)}>
                    <Icon name="loeschen" groesse={18} />
                  </button>
                </TerminZeile>
              );
            })}
          </ul>
        )}
        <TerminFormular arten={arten}
          key={`termin-${hj}-${termine.length}`}
          hj={hj}
          onSpeichern={(t) =>
            update((d) => {
              d.termine.push({ ...t, id: neueId(), fachId: fach.id });
            })
          }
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
              <span>Schriftlich</span>
              <PunkteSelect leer="noch nicht geschrieben" value={fach.pruefung} onChange={(v) => setFach((f) => (f.pruefung = v))} />
            </label>
            {fach.muendlichePruefung && (
              <label className="feld">
                <span>Mündlich</span>
                <PunkteSelect leer="noch offen" value={fach.pruefungMuendlich} onChange={(v) => setFach((f) => (f.pruefungMuendlich = v))} />
              </label>
            )}
            <label className="feld">
              <span>Erwartet (für die Prognose)</span>
              <PunkteSelect
                leer="keine Angabe"
                value={fach.pruefungErwartet}
                onChange={(v) => setFach((f) => (f.pruefungErwartet = v))}
              />
            </label>
          </div>
          <label className="check">
            <input type="checkbox" checked={fach.muendlichePruefung} onChange={(ev) => setFach((f) => (f.muendlichePruefung = ev.target.checked))} />
            Mit mündlicher Prüfung (Englisch: Pflicht, sonst auf Antrag)
          </label>
          {fach.muendlichePruefung && (
            <p className="muted">
              Prüfungsergebnis = (2 × schriftlich + mündlich) ÷ 3 →{' '}
              <strong>{pruefungsErgebnis(fach) === null ? 'noch offen' : `${pruefungsErgebnis(fach)} Punkte`}</strong>
            </p>
          )}
          <p className="muted">
            Gesamtergebnis des Fachs = ({gestr?.size ? 'eingebrachtes Halbjahr' : '13/1 + 13/2'} + 2 × Prüfung) ÷ {gestr?.size ? 3 : 4} →{' '}
            <strong>{ge.punkte === null ? '–' : `${ge.punkte} Punkte`}</strong>
            {ge.roh !== null && <> (genau {formatExakt(ge.roh)} · Note ≈ {formatExakt(punkteZuNoteDezimal(ge.roh))})</>}
          </p>
        </Card>
      )}
      {!fach.pruefungsfach && (
        <p className="muted zentriert">
          Gesamtergebnis ({gestr?.size ? 'nur eingebrachtes Halbjahr' : 'Ø beider Halbjahre'}): <strong>{ge.punkte === null ? '–' : `${ge.punkte} Punkte`}</strong>
          {ge.roh !== null && <> (genau {formatExakt(ge.roh)})</>}
        </p>
      )}
    </div>
  );
}

/** Auswahl der Leistungsart als Knopfreihe (Ex · Kurzarbeit · Mündlich · Schulaufgabe …) */
function TypWahl({ arten, wert, onChange }: { arten: Leistungstyp[]; wert: string; onChange: (t: Leistungstyp) => void }) {
  return (
    <div className="segment segment-klein typ-wahl" role="radiogroup" aria-label="Art der Leistung">
      {arten.map((t) => (
        <button key={t.id} type="button" role="radio" aria-checked={wert === t.id} className={wert === t.id ? 'aktiv' : ''} onClick={() => onChange(t)}>
          {t.name}
        </button>
      ))}
    </div>
  );
}

/** Passende Leistungsart zu einer vorhandenen Note (auch für alte Noten ohne `typ`) */
function typVon(n: Pick<Note, 'typ' | 'art'> | null, arten: Leistungstyp[]): Leistungstyp {
  return (
    (n?.typ && arten.find((t) => t.id === n.typ)) ||
    (n && arten.find((t) => t.art === n.art)) ||
    arten.find((t) => t.id === 'muendlich') ||
    arten[0]
  );
}

function NotenFormular({
  start,
  arten,
  vorschlag,
  onSpeichern,
  onAbbrechen,
}: {
  start: Note | null;
  arten: Leistungstyp[];
  /** Titelvorschlag aus einem fälligen Termin */
  vorschlag: (typ: Leistungstyp) => string | undefined;
  onSpeichern: (n: Note) => void;
  onAbbrechen: () => void;
}) {
  const [typ, setTyp] = useState<Leistungstyp>(() => typVon(start, arten));
  const art = typ.art;
  const [punkte, setPunkte] = useState<number | null>(start?.punkte ?? null);
  const [gewicht, setGewicht] = useState<number>(start?.gewicht ?? typ.gewicht);
  const [titel, setTitel] = useState(start?.titel ?? '');
  const [datum, setDatum] = useState(start?.datum ?? heute());
  const titelVorschlag = start ? undefined : vorschlag(typ);
  const gewichte = [0.5, 1, 1.5, 2, 3];

  return (
    <form
      className="noten-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (punkte === null) return;
        onSpeichern({
          id: start?.id ?? neueId(),
          art,
          typ: typ.id,
          punkte,
          gewicht: art === 'klein' ? Math.max(0.1, gewicht) : 1,
          titel: titel.trim() || titelVorschlag || '',
          datum,
        });
      }}
    >
      <h3>{start ? 'Note bearbeiten' : 'Note hinzufügen'}</h3>
      <TypWahl
        arten={arten}
        wert={typ.id}
        onChange={(t) => {
          setTyp(t);
          setGewicht(t.gewicht);
        }}
      />
      <div className="form-grid">
        <label className="feld">
          <span>Punkte</span>
          <PunkteSelect leer="Punkte wählen" value={punkte} onChange={setPunkte} />
        </label>
        {art === 'klein' && (
          <label className="feld">
            <span>Gewicht</span>
            <select value={String(gewicht)} onChange={(e) => setGewicht(Number(e.target.value))}>
              {gewichte.map((g) => (
                <option key={g} value={String(g)}>
                  {formatPunkte(g)}-fach{g === typ.gewicht ? ' (Standard)' : ''}
                </option>
              ))}
              {!gewichte.includes(gewicht) && <option value={String(gewicht)}>{formatPunkte(gewicht)}-fach</option>}
            </select>
          </label>
        )}
        <label className="feld">
          <span>Bezeichnung (optional)</span>
          <input
            type="text"
            value={titel}
            placeholder={titelVorschlag ?? `z. B. ${art === 'schulaufgabe' ? '1. Schulaufgabe' : typ.name + ' Kapitel 3'}`}
            onChange={(e) => setTitel(e.target.value)}
          />
        </label>
        <label className="feld">
          <span>Datum</span>
          <input type="date" value={datum} onChange={(e) => setDatum(e.target.value)} />
        </label>
      </div>
      {art === 'schulaufgabe' ? (
        <p className="muted klein-text">Jede Schulaufgabe zählt so viel wie der Schnitt aller anderen Noten zusammen.</p>
      ) : (
        <p className="muted klein-text">
          Geht mit Gewicht {formatPunkte(gewicht)} in den Schnitt aus Exen, Kurzarbeiten und mündlichen Noten ein.
        </p>
      )}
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

function TerminFormular({
  hj,
  arten,
  onSpeichern,
}: {
  hj: HalbjahrKey;
  arten: Leistungstyp[];
  onSpeichern: (t: Omit<Termin, 'id' | 'fachId'>) => void;
}) {
  const [typ, setTyp] = useState<Leistungstyp>(() => arten.find((t) => t.art === 'schulaufgabe') ?? arten[0]);
  const art = typ.art;
  const [titel, setTitel] = useState('');
  const [datum, setDatum] = useState('');
  const gueltig = istGueltigesDatum(datum);
  return (
    <form
      className="noten-form termin-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!gueltig) return;
        onSpeichern({ hj, art, typ: typ.id, titel: titel.trim() || typ.name, datum });
      }}
    >
      <h3>Termin für {HALBJAHR_LABEL[hj]} eintragen</h3>
      <TypWahl arten={arten} wert={typ.id} onChange={setTyp} />
      <div className="form-grid">
        <label className="feld">
          <span>Bezeichnung</span>
          <input
            type="text"
            value={titel}
            maxLength={200}
            placeholder={art === 'schulaufgabe' ? 'z. B. 2. Schulaufgabe' : `z. B. ${typ.name}`}
            onChange={(e) => setTitel(e.target.value)}
          />
        </label>
        <label className="feld">
          <span>Datum</span>
          <input type="date" required value={datum} min={heute()} onChange={(e) => setDatum(e.target.value)} />
        </label>
      </div>
      <div className="knopfreihe">
        <button type="submit" className="btn btn-primaer" disabled={!gueltig}>
          Termin hinzufügen
        </button>
      </div>
    </form>
  );
}

function Zielrechner({ noten, start, arten }: { noten: Note[]; start: number | null; arten: Leistungstyp[] }) {
  const [ziel, setZiel] = useState(start ?? 10);
  const [typId, setTypId] = useState(() => (arten.find((t) => t.art === 'schulaufgabe') ?? arten[0]).id);
  const typ = arten.find((t) => t.id === typId) ?? arten[0];
  const art = typ.art;
  const gewicht = typ.gewicht;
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
          <select value={typId} onChange={(e) => setTypId(e.target.value)}>
            {arten.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
                {t.art === 'klein' ? ` (${formatPunkte(t.gewicht)}-fach)` : ''}
              </option>
            ))}
          </select>
        </label>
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

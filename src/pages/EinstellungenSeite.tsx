import { Icon } from '../components/Icon';
import { useRef, useState } from 'react';
import { useToast } from '../components/Toast';
import { Card, PunkteSelect } from '../components/ui';
import { seminarPunkte } from '../lib/calc';
import { beispielDaten, neueId, neuesFach, standardDaten, standardLeistungsarten } from '../lib/defaults';
import { exportiereCsv, exportiereJson, normalisiereDaten } from '../lib/storage';
import { lokalesDatum } from '../lib/termine';
import { LETZTER_EXPORT_KEY, setzeZeitstempel } from '../lib/werkzeuge';
import type { AppDaten, Fach, FsNachweis, LeistungsArt, Theme } from '../lib/types';
import type { Updater } from '../store';

function download(name: string, inhalt: string, typ: string) {
  const blob = new Blob([inhalt], { type: typ });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function EinstellungenSeite({
  daten,
  update,
  setDaten,
}: {
  daten: AppDaten;
  update: Updater;
  setDaten: (d: AppDaten) => void;
}) {
  const e = daten.einstellungen;
  const toast = useToast();

  /** Löscht ein Fach samt seiner Termine sofort; „Rückgängig“ stellt beides an der alten Position wieder her */
  const loescheFach = (f: Fach) => {
    const i = daten.faecher.findIndex((x) => x.id === f.id);
    const termine = daten.termine.map((t, ti) => ({ t, ti })).filter((x) => x.t.fachId === f.id);
    update((d) => {
      d.faecher = d.faecher.filter((x) => x.id !== f.id);
      d.termine = d.termine.filter((t) => t.fachId !== f.id);
    });
    const anzahl = f.noten.h1.length + f.noten.h2.length;
    toast(`„${f.name}“ gelöscht${anzahl ? ` (mit ${anzahl} ${anzahl === 1 ? 'Note' : 'Noten'})` : ''}`, {
      rueckgaengig: () =>
        update((d) => {
          if (d.faecher.some((x) => x.id === f.id)) return;
          d.faecher.splice(Math.min(i, d.faecher.length), 0, f);
          for (const { t, ti } of termine) {
            if (!d.termine.some((x) => x.id === t.id)) d.termine.splice(Math.min(ti, d.termine.length), 0, t);
          }
        }),
    });
  };
  const [neuerName, setNeuerName] = useState('');
  const [meldung, setMeldung] = useState<{ text: string; fehler?: boolean } | null>(null);
  const datei = useRef<HTMLInputElement>(null);
  const datum = lokalesDatum();

  return (
    <div className="stack">
      <h1>Einstellungen</h1>

      <Card titel="Abschluss & Darstellung">
        <div className="form-grid">
          <label className="feld">
            <span>Angestrebter Abschluss</span>
            <select
              value={e.abschluss}
              onChange={(ev) => update((d) => (d.einstellungen.abschluss = ev.target.value as AppDaten['einstellungen']['abschluss']))}
            >
              <option value="allgemein">Allgemeine Hochschulreife (mit 2. Fremdsprache)</option>
              <option value="fachgebunden">Fachgebundene Hochschulreife</option>
            </select>
          </label>
          <label className="feld">
            <span>Design</span>
            <select value={e.theme} onChange={(ev) => update((d) => (d.einstellungen.theme = ev.target.value as Theme))}>
              <option value="system">Wie System</option>
              <option value="light">Hell</option>
              <option value="dark">Dunkel</option>
            </select>
          </label>
        </div>
      </Card>

      <Card titel="Fächer">
        <ul className="fach-verwaltung">
          {daten.faecher.map((f, i) => (
            <li key={f.id}>
              <input
                type="text"
                aria-label="Fachname"
                value={f.name}
                onChange={(ev) => update((d) => (d.faecher[i].name = ev.target.value))}
              />
              <div className="fach-optionen">
                <label className="check">
                  <input
                    type="checkbox"
                    checked={f.pruefungsfach}
                    onChange={(ev) => update((d) => (d.faecher[i].pruefungsfach = ev.target.checked))}
                  />
                  Prüfungsfach
                </label>
                <label className="check" title="Halbjahresergebnisse dürfen nicht gestrichen werden">
                  <input
                    type="checkbox"
                    checked={f.pflichtEinbringung}
                    onChange={(ev) => update((d) => (d.faecher[i].pflichtEinbringung = ev.target.checked))}
                  />
                  Pflicht einbringen
                </label>
                <label className="check" title="Wird über die Einstellungen zur 2. Fremdsprache ein- oder ausgeblendet">
                  <input
                    type="checkbox"
                    checked={f.nurAllgemein}
                    onChange={(ev) => update((d) => (d.faecher[i].nurAllgemein = ev.target.checked))}
                  />
                  2. Fremdsprache
                </label>
              </div>
              <div className="fach-knoepfe">
                <button
                  className="btn btn-icon"
                  aria-label={`${f.name} nach oben`}
                  disabled={i === 0}
                  onClick={() => update((d) => d.faecher.splice(i - 1, 0, d.faecher.splice(i, 1)[0]))}
                >
                  <Icon name="hoch" groesse={18} />
                </button>
                <button
                  className="btn btn-icon"
                  aria-label={`${f.name} nach unten`}
                  disabled={i === daten.faecher.length - 1}
                  onClick={() => update((d) => d.faecher.splice(i + 1, 0, d.faecher.splice(i, 1)[0]))}
                >
                  <Icon name="runter" groesse={18} />
                </button>
                <button
                  className="btn btn-icon btn-gefahr"
                  aria-label={`${f.name} löschen`}
                  onClick={() => loescheFach(f)}
                >
                  <Icon name="loeschen" groesse={18} />
                </button>
              </div>
            </li>
          ))}
        </ul>
        <form
          className="knopfreihe"
          onSubmit={(ev) => {
            ev.preventDefault();
            if (!neuerName.trim()) return;
            update((d) => d.faecher.push(neuesFach(neuerName.trim())));
            setNeuerName('');
          }}
        >
          <input type="text" placeholder="Neues Fach, z. B. Biologie" value={neuerName} onChange={(ev) => setNeuerName(ev.target.value)} />
          <button type="submit" className="btn btn-primaer" disabled={!neuerName.trim()}>
            Hinzufügen
          </button>
        </form>
      </Card>

      <Card titel="Leistungsarten">
        <p className="muted">
          Exen, Kurzarbeiten und mündliche Noten bilden zusammen einen gewichteten Schnitt. Dieser Schnitt zählt so viel wie eine
          Schulaufgabe (§ 21 FOBOSO). Das Gewicht ist die Vorgabe beim Eintragen und lässt sich pro Note ändern.
        </p>
        <ul className="arten-liste">
          {e.leistungsarten.map((t, i) => (
            <li key={t.id}>
              <input
                type="text"
                aria-label="Bezeichnung"
                value={t.name}
                onChange={(ev) => update((d) => (d.einstellungen.leistungsarten[i].name = ev.target.value))}
              />
              <select
                aria-label={`Zählt als (${t.name})`}
                value={t.art}
                onChange={(ev) => update((d) => (d.einstellungen.leistungsarten[i].art = ev.target.value as LeistungsArt))}
              >
                <option value="schulaufgabe">Schulaufgabe</option>
                <option value="klein">Kleiner Leistungsnachweis</option>
              </select>
              {t.art === 'klein' ? (
                <select
                  aria-label={`Gewicht (${t.name})`}
                  value={t.gewicht}
                  onChange={(ev) => update((d) => (d.einstellungen.leistungsarten[i].gewicht = Number(ev.target.value)))}
                >
                  {[0.5, 1, 1.5, 2, 3].map((g) => (
                    <option key={g} value={g}>
                      {g.toLocaleString('de-DE')}-fach
                    </option>
                  ))}
                </select>
              ) : (
                <span className="muted klein-text">zählt wie der Schnitt</span>
              )}
              <button
                className="btn btn-icon btn-gefahr"
                aria-label={`${t.name} löschen`}
                disabled={e.leistungsarten.length <= 1}
                onClick={() => update((d) => d.einstellungen.leistungsarten.splice(i, 1))}
              >
                <Icon name="loeschen" groesse={18} />
              </button>
            </li>
          ))}
        </ul>
        <div className="knopfreihe">
          <button
            className="btn btn-sekundaer"
            onClick={() => update((d) => d.einstellungen.leistungsarten.push({ id: neueId(), name: 'Referat', art: 'klein', gewicht: 1 }))}
          >
            + Leistungsart
          </button>
          <button className="btn btn-sekundaer" onClick={() => update((d) => (d.einstellungen.leistungsarten = standardLeistungsarten()))}>
            Standard wiederherstellen
          </button>
        </div>
      </Card>

      <Card titel="Seminar">
        <p className="muted">
          Das Seminar zählt doppelt im Abschlussergebnis. Punkte = (2 × Seminarphase + 2 × Seminararbeit + Prüfungsgespräch) ÷ 5
          (§ 17 FOBOSO). Wenn du die Endpunktzahl schon kennst, trag sie direkt ein.
        </p>
        <div className="form-grid">
          <label className="feld">
            <span>Seminarphase</span>
            <PunkteSelect leer="noch offen" value={e.seminar.phase} onChange={(v) => update((d) => (d.einstellungen.seminar.phase = v))} />
          </label>
          <label className="feld">
            <span>Seminararbeit</span>
            <PunkteSelect leer="noch offen" value={e.seminar.arbeit} onChange={(v) => update((d) => (d.einstellungen.seminar.arbeit = v))} />
          </label>
          <label className="feld">
            <span>Prüfungsgespräch</span>
            <PunkteSelect leer="noch offen" value={e.seminar.gespraech} onChange={(v) => update((d) => (d.einstellungen.seminar.gespraech = v))} />
          </label>
          <label className="feld">
            <span>Endpunktzahl (optional)</span>
            <PunkteSelect leer="berechnen" value={e.seminar.fest} onChange={(v) => update((d) => (d.einstellungen.seminar.fest = v))} />
          </label>
        </div>
        <p>
          Seminar: <strong>{seminarPunkte(e) === null ? 'noch offen' : `${seminarPunkte(e)} Punkte`}</strong>
        </p>
      </Card>

      <Card titel="2. Fremdsprache">
        <div className="form-grid">
          <label className="feld">
            <span>Nachweis für die allgemeine Hochschulreife</span>
            <select
              value={e.fremdsprache.nachweis}
              onChange={(ev) => update((d) => (d.einstellungen.fremdsprache.nachweis = ev.target.value as FsNachweis))}
            >
              <option value="unterricht13">Unterricht in der 13 (13/1 und 13/2 Pflicht)</option>
              <option value="fortgefuehrt12">Fortgeführt aus der 12 (12/1 und 12/2 zählen zusätzlich)</option>
              <option value="ergaenzungspruefung">Ergänzungsprüfung (zählt doppelt)</option>
            </select>
          </label>
          {e.fremdsprache.nachweis !== 'unterricht13' && (
            <label className="check feld-check">
              <input
                type="checkbox"
                checked={e.fremdsprache.in13Belegt}
                onChange={(ev) => update((d) => (d.einstellungen.fremdsprache.in13Belegt = ev.target.checked))}
              />
              Auch in der 13 als Fach belegt
            </label>
          )}
        </div>
        {e.fremdsprache.nachweis === 'fortgefuehrt12' && (
          <div className="form-grid">
            <label className="feld">
              <span>Halbjahresergebnis 12/1</span>
              <PunkteSelect leer="noch offen" value={e.fremdsprache.h12_1} onChange={(v) => update((d) => (d.einstellungen.fremdsprache.h12_1 = v))} />
            </label>
            <label className="feld">
              <span>Halbjahresergebnis 12/2</span>
              <PunkteSelect leer="noch offen" value={e.fremdsprache.h12_2} onChange={(v) => update((d) => (d.einstellungen.fremdsprache.h12_2 = v))} />
            </label>
          </div>
        )}
        {e.fremdsprache.nachweis === 'ergaenzungspruefung' && (
          <div className="form-grid">
            <label className="feld">
              <span>Ergebnis der Ergänzungsprüfung</span>
              <PunkteSelect leer="noch offen" value={e.fremdsprache.ergaenzung} onChange={(v) => update((d) => (d.einstellungen.fremdsprache.ergaenzung = v))} />
            </label>
          </div>
        )}
        <p className="muted">
          {e.abschluss === 'allgemein'
            ? e.fremdsprache.nachweis === 'unterricht13'
              ? 'Höchstpunktzahl 390. Mindestens 4 Punkte in 13/2 und im Gesamtergebnis der 2. Fremdsprache nötig (§ 38 FOBOSO).'
              : e.fremdsprache.nachweis === 'fortgefuehrt12'
                ? 'Höchstpunktzahl 420. Mindestens 4 Punkte in 12/2 und im Gesamtergebnis über alle Halbjahre nötig (§ 38 FOBOSO).'
                : 'Höchstpunktzahl 420. Mindestens 4 Punkte in der Ergänzungsprüfung nötig (§ 38 FOBOSO).'
            : 'Du strebst die fachgebundene Hochschulreife an: Die 2. Fremdsprache zählt nur, wenn du sie in der 13 belegst, wie ein normales Fach.'}
        </p>
      </Card>

      <Card titel="Daten sichern & übertragen">
        <p className="muted">
          Deine Noten werden nur in diesem Browser gespeichert. Exportiere sie regelmäßig als Sicherung oder um sie auf ein anderes
          Gerät zu übertragen.
        </p>
        <div className="knopfreihe">
          <button className="btn btn-primaer" onClick={() => {
              download(`noten-${datum}.json`, exportiereJson(daten), 'application/json');
              setzeZeitstempel(LETZTER_EXPORT_KEY);
            }}>
            Export (JSON)
          </button>
          <button
            className="btn btn-sekundaer"
            onClick={() => download(`noten-${datum}.csv`, '\uFEFF' + exportiereCsv(daten), 'text/csv;charset=utf-8')}
          >
            Export für Excel (CSV)
          </button>
          <button className="btn btn-sekundaer" onClick={() => datei.current?.click()}>
            Import (JSON)
          </button>
          <input
            ref={datei}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={async (ev) => {
              const f = ev.target.files?.[0];
              ev.target.value = '';
              if (!f) return;
              try {
                const neu = normalisiereDaten(JSON.parse(await f.text()));
                if (confirm(`${neu.faecher.length} Fächer importieren? Die aktuellen Daten werden ersetzt.`)) {
                  setDaten(neu);
                  setMeldung({ text: 'Import erfolgreich.' });
                }
              } catch (err) {
                setMeldung({ text: err instanceof Error ? err.message : 'Import fehlgeschlagen.', fehler: true });
              }
            }}
          />
        </div>
        {meldung && (
          <p className={meldung.fehler ? 'meldung meldung-fehler' : 'meldung'} role="status">
            {meldung.text}
          </p>
        )}
        <hr />
        <div className="knopfreihe">
        <button
          className="btn btn-sekundaer"
          onClick={() => {
            if (confirm('Beispieldaten laden? Deine aktuellen Noten werden dabei ersetzt – exportiere sie vorher, falls du sie behalten willst.'))
              setDaten(beispielDaten());
          }}
        >
          Beispieldaten laden
        </button>
        <button
          className="btn btn-gefahr-voll"
          onClick={() => {
            if (confirm('Wirklich ALLE Noten und Einstellungen löschen? Das kann nicht rückgängig gemacht werden.')) setDaten(standardDaten());
          }}
        >
          Alles zurücksetzen
        </button>
        </div>
      </Card>

      <Card titel="Über diesen Rechner">
        <p className="muted">
          Berechnung nach der Schulordnung für die Berufliche Oberschule in Bayern (FOBOSO): Halbjahresergebnis nach § 21
          (Schulaufgaben und Ø der kleinen Leistungsnachweise zählen gleich, gerundet), Durchschnittsnote nach Anlage 4 (N = 17/3 − 5·E/M,
          abgeschnitten auf eine Nachkommastelle). Alle Angaben ohne Gewähr.
        </p>
      </Card>
    </div>
  );
}

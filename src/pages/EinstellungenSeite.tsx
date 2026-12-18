import { useRef, useState } from 'react';
import { Card, Zahlenfeld } from '../components/ui';
import { beispielDaten, neuesFach, standardDaten, standardEinstellungen } from '../lib/defaults';
import { exportiereCsv, exportiereJson, normalisiereDaten } from '../lib/storage';
import type { AppDaten, Theme } from '../lib/types';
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
  const [neuerName, setNeuerName] = useState('');
  const [meldung, setMeldung] = useState<{ text: string; fehler?: boolean } | null>(null);
  const datei = useRef<HTMLInputElement>(null);
  const datum = new Date().toISOString().slice(0, 10);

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
                <label className="check" title="z. B. 2. Fremdsprache: zählt nur bei allgemeiner Hochschulreife (dann Pflicht)">
                  <input
                    type="checkbox"
                    checked={f.nurAllgemein}
                    onChange={(ev) => update((d) => (d.faecher[i].nurAllgemein = ev.target.checked))}
                  />
                  Nur allg. HSR
                </label>
              </div>
              <div className="fach-knoepfe">
                <button
                  className="btn btn-icon"
                  aria-label={`${f.name} nach oben`}
                  disabled={i === 0}
                  onClick={() => update((d) => d.faecher.splice(i - 1, 0, d.faecher.splice(i, 1)[0]))}
                >
                  ↑
                </button>
                <button
                  className="btn btn-icon"
                  aria-label={`${f.name} nach unten`}
                  disabled={i === daten.faecher.length - 1}
                  onClick={() => update((d) => d.faecher.splice(i + 1, 0, d.faecher.splice(i, 1)[0]))}
                >
                  ↓
                </button>
                <button
                  className="btn btn-icon btn-gefahr"
                  aria-label={`${f.name} löschen`}
                  onClick={() => {
                    const anzahl = f.noten.h1.length + f.noten.h2.length;
                    if (confirm(`„${f.name}“ löschen?${anzahl ? ` Dabei gehen ${anzahl} Noten verloren.` : ''}`))
                      update((d) => d.faecher.splice(i, 1));
                  }}
                >
                  🗑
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

      <Card titel="Berechnungsregeln">
        <p className="muted">
          Voreingestellt nach FOBOSO für FOS 13. Nur ändern, wenn deine Schule es anders handhabt.
        </p>
        <div className="form-grid">
          <label className="feld">
            <span>Einzubringende Halbjahresergebnisse</span>
            <Zahlenfeld value={e.anzahlEinbringen} min={1} onChange={(v) => update((d) => (d.einstellungen.anzahlEinbringen = Math.max(1, Math.round(v))))} />
          </label>
          <label className="feld">
            <span>Max. Streichungen pro Fach</span>
            <Zahlenfeld
              value={e.maxStreichenProFach}
              min={0}
              max={2}
              onChange={(v) => update((d) => (d.einstellungen.maxStreichenProFach = Math.min(2, Math.max(0, Math.round(v)))))}
            />
          </label>
          <label className="feld">
            <span>Faktor Prüfungsergebnisse</span>
            <Zahlenfeld value={e.pruefungsFaktor} min={1} step={1} onChange={(v) => update((d) => (d.einstellungen.pruefungsFaktor = Math.max(1, v)))} />
          </label>
        </div>
        <fieldset className="unterbereich">
          <legend>
            <label className="check">
              <input
                type="checkbox"
                checked={e.zusatz.aktiv}
                onChange={(ev) => update((d) => (d.einstellungen.zusatz.aktiv = ev.target.checked))}
              />
              Zusätzliche Leistung einrechnen (z. B. Seminar)
            </label>
          </legend>
          {e.zusatz.aktiv && (
            <div className="form-grid">
              <label className="feld">
                <span>Bezeichnung</span>
                <input type="text" value={e.zusatz.name} onChange={(ev) => update((d) => (d.einstellungen.zusatz.name = ev.target.value))} />
              </label>
              <label className="feld">
                <span>Faktor</span>
                <Zahlenfeld value={e.zusatz.faktor} min={1} onChange={(v) => update((d) => (d.einstellungen.zusatz.faktor = Math.max(1, v)))} />
              </label>
            </div>
          )}
        </fieldset>
        {e.abschluss === 'allgemein' && (
          <fieldset className="unterbereich">
            <legend>
              <label className="check">
                <input
                  type="checkbox"
                  checked={e.ergaenzungspruefung.aktiv}
                  onChange={(ev) => update((d) => (d.einstellungen.ergaenzungspruefung.aktiv = ev.target.checked))}
                />
                Ergänzungsprüfung in der 2. Fremdsprache
              </label>
            </legend>
          </fieldset>
        )}
        <button
          className="btn btn-sekundaer"
          onClick={() =>
            update((d) => {
              const theme = d.einstellungen.theme;
              d.einstellungen = { ...standardEinstellungen(), abschluss: d.einstellungen.abschluss, theme };
            })
          }
        >
          Regeln zurücksetzen
        </button>
      </Card>

      <Card titel="Daten sichern & übertragen">
        <p className="muted">
          Deine Noten werden nur in diesem Browser gespeichert. Exportiere sie regelmäßig als Sicherung oder um sie auf ein anderes
          Gerät zu übertragen.
        </p>
        <div className="knopfreihe">
          <button className="btn btn-primaer" onClick={() => download(`noten-${datum}.json`, exportiereJson(daten), 'application/json')}>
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

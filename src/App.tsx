import { useEffect, useState } from 'react';
import { useAppDaten, useRoute } from './store';
import { Uebersicht } from './pages/Uebersicht';
import { FachSeite } from './pages/FachSeite';
import { AbiturSeite } from './pages/AbiturSeite';
import { StatistikSeite } from './pages/StatistikSeite';
import { EinstellungenSeite } from './pages/EinstellungenSeite';
import { WerkzeugeSeite } from './pages/WerkzeugeSeite';
import { DruckSeite } from './pages/DruckSeite';
import {
  BACKUP_SPAETER_KEY,
  backupText,
  LETZTER_EXPORT_KEY,
  leseZeitstempel,
  setzeZeitstempel,
  zeigeBackupBanner,
} from './lib/werkzeuge';
import { Icon } from './components/Icon';
import type { IconName } from './components/Icon';
import type { AppDaten } from './lib/types';
import './werkzeuge.css';

const NAV: { pfad: string; label: string; kurz: string; icon: IconName }[] = [
  { pfad: 'uebersicht', label: 'Übersicht', kurz: 'Übersicht', icon: 'uebersicht' },
  { pfad: 'abitur', label: 'Abitur', kurz: 'Abitur', icon: 'abitur' },
  { pfad: 'statistik', label: 'Statistik', kurz: 'Statistik', icon: 'statistik' },
  { pfad: 'werkzeuge', label: 'Werkzeuge', kurz: 'Rechner', icon: 'werkzeuge' },
  { pfad: 'einstellungen', label: 'Einstellungen', kurz: 'Optionen', icon: 'einstellungen' },
];

/** Erinnerung an die JSON-Sicherung (Daten liegen nur im Browser) */
function BackupBanner({ daten, seite }: { daten: AppDaten; seite: string }) {
  const [spaeter, setSpaeter] = useState(() => leseZeitstempel(BACKUP_SPAETER_KEY));
  if (seite === 'druck' || seite === 'einstellungen') return null;
  const anzahlNoten = daten.faecher.reduce((s, f) => s + f.noten.h1.length + f.noten.h2.length, 0);
  const letzterExport = leseZeitstempel(LETZTER_EXPORT_KEY);
  const jetzt = Date.now();
  if (!zeigeBackupBanner({ anzahlNoten, letzterExport, spaeter, jetzt })) return null;
  const schliessen = () => {
    const ts = Date.now();
    setzeZeitstempel(BACKUP_SPAETER_KEY, ts);
    setSpaeter(ts);
  };
  return (
    <div className="backup-banner" role="status">
      <span className="backup-icon" aria-hidden="true">
        <Icon name="sichern" />
      </span>
      <p>
        <strong>Sicher deine Noten:</strong> letzte Sicherung {backupText(letzterExport, jetzt)}. Deine Daten liegen nur in diesem Browser.
      </p>
      <div className="backup-knoepfe">
        <a className="btn btn-primaer btn-klein" href="#/einstellungen">
          Jetzt sichern
        </a>
        <button className="btn btn-sekundaer btn-klein" onClick={schliessen}>
          Später
        </button>
      </div>
    </div>
  );
}

export function App() {
  const [daten, update, setDaten] = useAppDaten();
  const [route, navigate] = useRoute();
  const seite = route[0] ?? 'uebersicht';

  // Theme anwenden
  useEffect(() => {
    const t = daten.einstellungen.theme;
    if (t === 'system') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', t);
  }, [daten.einstellungen.theme]);

  let inhalt;
  if (seite === 'fach') {
    const fach = daten.faecher.find((f) => f.id === route[1]);
    inhalt = fach ? (
      // key: beim Wechsel von Fach oder Halbjahr startet alles frisch – sonst würde eine Note,
      // die gerade bearbeitet wird, im falschen Halbjahr gespeichert
      <FachSeite key={`${fach.id}-${route[2] === 'h2' ? 'h2' : 'h1'}`} daten={daten} fach={fach} update={update} navigate={navigate} hj={route[2] === 'h2' ? 'h2' : 'h1'} />
    ) : (
      <Uebersicht daten={daten} navigate={navigate} setDaten={setDaten} />
    );
  } else if (seite === 'abitur') inhalt = <AbiturSeite daten={daten} update={update} navigate={navigate} />;
  else if (seite === 'statistik') inhalt = <StatistikSeite daten={daten} navigate={navigate} />;
  else if (seite === 'werkzeuge') inhalt = <WerkzeugeSeite daten={daten} />;
  else if (seite === 'druck') inhalt = <DruckSeite daten={daten} />;
  else if (seite === 'einstellungen') inhalt = <EinstellungenSeite daten={daten} update={update} setDaten={setDaten} />;
  else inhalt = <Uebersicht daten={daten} navigate={navigate} setDaten={setDaten} />;

  const aktiv = seite === 'fach' ? 'uebersicht' : seite === 'druck' ? 'abitur' : seite;

  return (
    <div className="app">
      <header className="topbar">
        <a className="brand" href="#/uebersicht">
          <span className="brand-logo" aria-hidden="true">15</span>
          <span>
            Notenrechner <small>FOS 13 · Bayern</small>
          </span>
        </a>
        <nav className="nav-top" aria-label="Hauptnavigation">
          {NAV.map((n) => (
            <a key={n.pfad} href={`#/${n.pfad}`} className={aktiv === n.pfad ? 'aktiv' : ''} aria-current={aktiv === n.pfad ? 'page' : undefined}>
              {n.label}
            </a>
          ))}
        </nav>
      </header>
      <main className="inhalt">
        <BackupBanner daten={daten} seite={seite} />
        {inhalt}
        <footer className="haftung">
          Alle Angaben und Berechnungen ohne Gewähr. Es wird keine Haftung für die Richtigkeit, Vollständigkeit oder Aktualität
          übernommen. Verbindlich sind allein die Schulordnung (FOBOSO) und die Auskünfte deiner Schule.
        </footer>
      </main>
      <nav className="nav-bottom" aria-label="Hauptnavigation">
        {NAV.map((n) => (
          <a key={n.pfad} href={`#/${n.pfad}`} className={aktiv === n.pfad ? 'aktiv' : ''} aria-current={aktiv === n.pfad ? 'page' : undefined}>
            <span className="nav-icon" aria-hidden="true">
              <Icon name={n.icon} groesse={22} />
            </span>
            <span className="nav-label">{n.kurz}</span>
          </a>
        ))}
      </nav>
    </div>
  );
}

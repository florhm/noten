import { useEffect } from 'react';
import { useAppDaten, useRoute } from './store';
import { Uebersicht } from './pages/Uebersicht';
import { FachSeite } from './pages/FachSeite';
import { AbiturSeite } from './pages/AbiturSeite';
import { StatistikSeite } from './pages/StatistikSeite';
import { EinstellungenSeite } from './pages/EinstellungenSeite';

const NAV = [
  { pfad: 'uebersicht', label: 'Übersicht', icon: '◫' },
  { pfad: 'abitur', label: 'Abitur', icon: '★' },
  { pfad: 'statistik', label: 'Statistik', icon: '▤' },
  { pfad: 'einstellungen', label: 'Einstellungen', icon: '⚙' },
];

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
      <FachSeite daten={daten} fach={fach} update={update} navigate={navigate} hj={route[2] === 'h2' ? 'h2' : 'h1'} />
    ) : (
      <Uebersicht daten={daten} navigate={navigate} setDaten={setDaten} />
    );
  } else if (seite === 'abitur') inhalt = <AbiturSeite daten={daten} update={update} navigate={navigate} />;
  else if (seite === 'statistik') inhalt = <StatistikSeite daten={daten} navigate={navigate} />;
  else if (seite === 'einstellungen') inhalt = <EinstellungenSeite daten={daten} update={update} setDaten={setDaten} />;
  else inhalt = <Uebersicht daten={daten} navigate={navigate} setDaten={setDaten} />;

  const aktiv = seite === 'fach' ? 'uebersicht' : seite;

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
      <main className="inhalt">{inhalt}</main>
      <nav className="nav-bottom" aria-label="Hauptnavigation">
        {NAV.map((n) => (
          <a key={n.pfad} href={`#/${n.pfad}`} className={aktiv === n.pfad ? 'aktiv' : ''} aria-current={aktiv === n.pfad ? 'page' : undefined}>
            <span className="nav-icon" aria-hidden="true">
              {n.icon}
            </span>
            {n.label}
          </a>
        ))}
      </nav>
    </div>
  );
}

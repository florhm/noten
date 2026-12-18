import { useCallback, useEffect, useState } from 'react';
import { ladeDaten, speichereDaten, STORAGE_KEY } from './lib/storage';
import type { AppDaten } from './lib/types';

export type Updater = (fn: (d: AppDaten) => void) => void;

/** Globaler App-Zustand mit automatischem Speichern im Browser */
export function useAppDaten(): [AppDaten, Updater, (d: AppDaten) => void] {
  const [daten, setDaten] = useState<AppDaten>(() => ladeDaten());

  useEffect(() => {
    speichereDaten(daten);
  }, [daten]);

  // Änderungen aus anderen Tabs übernehmen
  useEffect(() => {
    const h = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) setDaten(ladeDaten());
    };
    window.addEventListener('storage', h);
    return () => window.removeEventListener('storage', h);
  }, []);

  const update: Updater = useCallback((fn) => {
    setDaten((alt) => {
      const neu = structuredClone(alt);
      fn(neu);
      return neu;
    });
  }, []);

  return [daten, update, setDaten];
}

/** Minimaler Hash-Router: #/fach/<id> → ['fach', '<id>'] */
export function useRoute(): [string[], (pfad: string) => void] {
  const lese = () =>
    window.location.hash
      .replace(/^#\/?/, '')
      .split('/')
      .filter(Boolean)
      .map(decodeURIComponent);
  const [route, setRoute] = useState<string[]>(lese);
  useEffect(() => {
    const h = () => {
      setRoute(lese());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', h);
    return () => window.removeEventListener('hashchange', h);
  }, []);
  const navigate = useCallback((pfad: string) => {
    window.location.hash = pfad;
  }, []);
  return [route, navigate];
}

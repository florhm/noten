import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import '../termine.css';

export interface ToastOptionen {
  /** Wird beim Klick auf „Rückgängig“ aufgerufen; ohne Funktion gibt es keinen Knopf */
  rueckgaengig?: () => void;
  /** Anzeigedauer in ms (Standard 6000) */
  dauer?: number;
}

interface ToastEintrag extends ToastOptionen {
  id: number;
  text: string;
}

type ZeigeToast = (text: string, optionen?: ToastOptionen) => void;

const ToastContext = createContext<ZeigeToast>(() => {});

/** Kurze Meldung unten mittig, optional mit „Rückgängig“ */
export function useToast(): ZeigeToast {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastEintrag | null>(null);
  const zaehler = useRef(0);
  const zeige: ZeigeToast = useCallback((text, optionen = {}) => {
    zaehler.current += 1;
    setToast({ id: zaehler.current, text, ...optionen });
  }, []);
  const entferne = useCallback((id: number) => setToast((t) => (t?.id === id ? null : t)), []);

  return (
    <ToastContext.Provider value={zeige}>
      {children}
      <div className="toast-bereich" aria-live="polite" aria-atomic="true">
        {toast && <ToastAnzeige key={toast.id} toast={toast} entferne={entferne} />}
      </div>
    </ToastContext.Provider>
  );
}

function ToastAnzeige({ toast, entferne }: { toast: ToastEintrag; entferne: (id: number) => void }) {
  const [pausiert, setPausiert] = useState(false);
  const { id } = toast;
  const schliessen = useCallback(() => entferne(id), [entferne, id]);
  useEffect(() => {
    if (pausiert) return;
    const t = window.setTimeout(schliessen, toast.dauer ?? 6000);
    return () => window.clearTimeout(t);
  }, [pausiert, schliessen, toast.dauer]);

  return (
    <div
      className="toast"
      onMouseEnter={() => setPausiert(true)}
      onMouseLeave={() => setPausiert(false)}
      onFocus={() => setPausiert(true)}
      onBlur={() => setPausiert(false)}
    >
      <span className="toast-text">{toast.text}</span>
      {toast.rueckgaengig && (
        <button
          type="button"
          className="toast-knopf"
          onClick={() => {
            toast.rueckgaengig?.();
            schliessen();
          }}
        >
          Rückgängig
        </button>
      )}
      <button type="button" className="toast-zu" aria-label="Meldung schließen" onClick={schliessen}>
        ×
      </button>
    </div>
  );
}

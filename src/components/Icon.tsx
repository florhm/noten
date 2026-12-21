import type { ReactNode } from 'react';

const PFADE = {
  uebersicht: <path d="M4 5h7v6H4zM13 5h7v10h-7zM4 13h7v6H4zM13 17h7v2h-7z" />,
  abitur: <path d="M12 5 2.5 9.5 12 14l9.5-4.5zM6.5 11.6V16c0 1.4 2.6 2.8 5.5 2.8s5.5-1.4 5.5-2.8v-4.4M21.5 9.5v5" />,
  statistik: <path d="M4 20h16M7 16.5v-5M12 16.5V5M17 16.5V9" />,
  werkzeuge: <path d="M5 3.5h14v17H5zM8 7h8v3H8zM8.5 14h.01M12 14h.01M15.5 14h.01M8.5 17.2h.01M12 17.2h.01M15.5 17.2h.01" />,
  einstellungen: <path d="M4 7h9M17 7h3M4 17h3M11 17h9M15 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM9 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" />,
  bearbeiten: <path d="M4 20l.9-4L16 4.9a1.8 1.8 0 0 1 2.6 0l.5.5a1.8 1.8 0 0 1 0 2.6L8 19.1zM14 7l3 3" />,
  loeschen: <path d="M4 7h16M9 7V4.5h6V7M6.5 7l.8 12.5h9.4L17.500 7M10 11v5M14 11v5" />,
  drucken: <path d="M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z" />,
  sichern: <path d="M12 4v11M7.500 11l4.500 4.500 4.500-4.500M4.500 20h15" />,
  hoch: <path d="M12 19V5M6 11l6-6 6 6" />,
  runter: <path d="M12 5v14M6 13l6 6 6-6" />,
  zurueck: <path d="M19 12H5M11 6l-6 6 6 6" />,
  weiter: <path d="M5 12h14M13 6l6 6-6 6" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof PFADE;

/** Schlichte Linien-Icons, färben sich mit dem Text */
export function Icon({ name, groesse = 20 }: { name: IconName; groesse?: number }) {
  return (
    <svg
      className="icon"
      width={groesse}
      height={groesse}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PFADE[name]}
    </svg>
  );
}

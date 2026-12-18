# Notenrechner FOS 13 (Bayern)

Ein Notenrechner für die **Fachoberschule in Bayern, Jahrgangsstufe 13** (allgemeine bzw. fachgebundene Hochschulreife).
Läuft als Web-App im Browser und lässt sich auf dem Handy wie eine App installieren. Funktioniert auch offline.
Alle Noten bleiben **nur in deinem Browser** gespeichert, es gibt keinen Server und kein Konto.

## Funktionen

- **Halbjahresergebnisse** für 13/1 und 13/2 nach § 21 FOBOSO: Jede Schulaufgabe zählt genauso viel wie der (gewichtete) Schnitt aller kleinen Leistungsnachweise. Das Ergebnis wird auf ganze Punkte gerundet.
- **Abischnitt** nach Anlage 4 FOBOSO: N = 17/3 − 5 · E / M, abgeschnitten auf eine Nachkommastelle.
- **Automatische Einbringung**: Der Rechner bringt 16 Halbjahresergebnisse ein und streicht die schwächsten, höchstens eines pro Fach und nie in Pflichtfächern. Die 2. Fremdsprache ist bei der allgemeinen Hochschulreife Pflicht.
- **Prüfungen** zählen doppelt. Du kannst auch erwartete Ergebnisse für eine Prognose eintragen.
- **Zielrechner**
  - pro Fach: „Wie viele Punkte brauche ich in der nächsten Schulaufgabe oder Ex für X Punkte im Halbjahr?“
  - fürs Abi: „Welchen Punkteschnitt brauche ich in den offenen Leistungen für einen Schnitt von 2,0?“
- **Bestehensregeln** als Ampel: höchstens 2 Prüfungs- und 2 Gesamtergebnisse unter 4 Punkten, 0 Punkte zählen doppelt. Die Prüfung ist vereinfacht.
- **Statistik**: Fächervergleich und Notenverlauf als Diagramme, wahlweise auch als Tabelle.
- **Export/Import** als JSON (Sicherung, Gerätewechsel) und CSV für Excel.
- **Dark Mode** (automatisch oder manuell).
- **Anpassbar**: Fächer, Prüfungsfächer, Anzahl einzubringender Ergebnisse, Prüfungsfaktor und eine optionale Zusatzleistung (z. B. Seminar) sowie die Ergänzungsprüfung in der 2. Fremdsprache.

> Alle Berechnungen ohne Gewähr. Verbindlich sind die FOBOSO in der aktuellen Fassung und die Auskunft deiner Schule.

## Online nutzen

Nach dem Mergen nach `main` baut GitHub Actions die App und veröffentlicht sie auf GitHub Pages:
`https://<benutzername>.github.io/noten/`

Einmalig einrichten: **Settings → Pages → Build and deployment → Source: „GitHub Actions“**. Bei einem kostenlosen
Konto muss das Repository dafür öffentlich sein. Deine Noten bleiben trotzdem privat, weil sie nur im Browser liegen.

Auf dem Handy: Seite öffnen und dann *Teilen → Zum Home-Bildschirm* (iOS) bzw. *Menü → App installieren* (Android).

## Entwicklung

```bash
npm install
npm run dev      # Entwicklungsserver
npm test         # Tests der Rechenlogik
npm run build    # Produktions-Build nach dist/
```

Aufbau:

- `src/lib/calc.ts`: die gesamte Rechenlogik (mit Tests in `calc.test.ts`)
- `src/lib/storage.ts`: Speichern, Import und Export
- `src/pages/`: Übersicht, Fach, Abitur, Statistik und Einstellungen
- `src/components/charts.tsx`: SVG-Diagramme ohne externe Bibliothek

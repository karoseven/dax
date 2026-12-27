# DAX-Dashboard

Web-App, die die aktuellen Kurse **aller 40 DAX-Unternehmen** anzeigt – mit Veränderung zum Vortag,
Tages- und 52-Wochen-Spanne, Eröffnungskurs, Volumen, 12-Monats-Chart, Branche, Sitz, Indexgewicht
und DAX-Zugehörigkeit sowie dem DAX-Indexstand selbst.

## Start

Voraussetzung: Node.js 18.17 oder neuer. Es gibt **keine Abhängigkeiten**, `npm install` ist nicht nötig.

```bash
npm start
# oder: node server.js
```

Danach im Browser öffnen: <http://127.0.0.1:3000>

| Umgebungsvariable | Standard | Bedeutung |
| --- | --- | --- |
| `PORT` | `3000` | Port des Servers (Bindung nur an `127.0.0.1`) |
| `CACHE_TTL_MS` | `60000` | Wie lange Kursdaten zwischengespeichert werden |
| `YAHOO_BASE_URL` | Yahoo Finance | Alternative Datenquelle mit kompatiblem `/v8/finance/chart`-Endpunkt (auch für Tests) |

## Funktionen

- Übersicht aller 40 DAX-Werte als Karten, inklusive DAX-Index oben rechts
- Suche nach Name oder Kürzel, Sortierung nach Name, Veränderung, Kurs und Indexgewicht
- Gewinner/Verlierer, Spitzenreiter und Schlusslicht auf einen Blick
- Auto-Refresh alle 60 Sekunden (abschaltbar) plus manueller Refresh
- Robust bei Störungen: Einzelne fehlgeschlagene Werte werden als Fehlerkarte gezeigt,
  bei komplettem Ausfall werden die letzten erfolgreich geladenen Daten als „veraltet“ gekennzeichnet

## Architektur

```
server.js           Node-HTTP-Server ohne Dependencies
                    - liefert die statischen Dateien aus public/
                    - /api/quotes: fragt Yahoo Finance (Chart-API, XETRA-Kürzel ".DE")
                      serverseitig ab, begrenzt auf 6 parallele Requests, 60 s Cache
                    - /api/health: einfacher Gesundheitscheck
public/             Frontend in reinem HTML/CSS/JavaScript (kein Build-Schritt)
test/api.test.js    Tests mit simulierter Yahoo-API (node:test)
```

Die Kursabfrage läuft bewusst über den kleinen Node-Proxy statt direkt im Browser:
So gibt es keine CORS-Probleme und kein API-Key ist erforderlich.

## Tests

```bash
npm test
```

## Daten und Hinweise

- Kursquelle: [Yahoo Finance](https://finance.yahoo.com/) (`/v8/finance/chart/<KUERZEL>.DE`),
  XETRA-Kurse, in der Regel um ca. 15–20 Minuten verzögert. Yahoo wird von der App nicht
  offiziell unterstützt; bei Änderungen der Schnittstelle kann die Abfrage ausfallen.
- Indexzusammensetzung, Branchen, Sitze und Gewichtungen: Stand **November 2026**
  (u. a. mit GEA Group, Scout24 und Hochtief; Volkswagen und Henkel als Vorzugsaktien).
  Die Pflege der Liste erfolgt in `CONSTITUENTS` in `server.js` – nach jeder
  Index-Überprüfung (März/Juni/September/Dezember) dort anpassen.
- Alle Angaben ohne Gewähr. Keine Anlageberatung oder Empfehlung zum Kauf/Verkauf.

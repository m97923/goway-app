GOWAY – ERSTE VERSION MIT ECHTER ÖPNV-VERBINDUNGSSUCHE

Enthalten:
- Responsive Web-App / PWA-Grundgerüst
- Adress- und Haltestellensuche über Transitous / MOTIS
- Verbindungssuche für Bus, Straßenbahn, U-Bahn, S-Bahn, Regional- und Fernzüge
- Anzeige von Fahrten, Zeiten, Umstiegen und einzelnen Fahrtabschnitten
- Lokales Speichern der letzten Suche und gespeicherter Orte

WICHTIGE GRENZEN:
- Dies ist weiterhin ein früher Prototyp.
- Auto-, Fahrrad- und reine Fußrouten sind noch nicht angebunden.
- Ticketangaben werden gespeichert/angezeigt, aber noch nicht zur Preisberechnung oder Buchung verwendet.
- Keine Garantie für Vollständigkeit oder Verfügbarkeit von Echtzeitdaten.
- Transitous wird ehrenamtlich betrieben und arbeitet nach Best-Effort. Prüfe wichtige Fahrten vor Abfahrt beim Verkehrsunternehmen.
- Die Transitous-API ist laut Nutzungsregeln für nicht-kommerzielle Open-Source-Projekte vorgesehen. Vor einer öffentlichen, dauerhaften Nutzung müssen die API-Nutzungsregeln, Lizenz- und Kontaktanforderungen geprüft werden.

DATENQUELLEN / ATTRIBUTION:
- Transitous: https://transitous.org/sources/
- OpenStreetMap: https://www.openstreetmap.org/copyright
- API-Dokumentation: https://transitous.org/api/

INSTALLATION:
1. Dateien über HTTPS bereitstellen (z. B. GitHub Pages).
2. In Chrome öffnen.
3. Über das Browser-Menü „App installieren“ oder „Zum Startbildschirm hinzufügen“ auswählen.

DATEIEN:
- index.html: Aufbau
- style.css: Aussehen
- app.js: Verhalten und Verbindungssuche
- manifest.webmanifest: App-Installationsdaten
- sw.js: Offline-Grundgerüst

Hinweis: Der Service Worker kann alte Dateien zwischenspeichern. Nach dem Aktualisieren kann es nötig sein, die Seite einmal neu zu laden oder den Browser-Cache der installierten Web-App zu aktualisieren.
\nNeue Testversion: E-Scooter-Auswahl (noch ohne echte Scooter-Routen-/Verfügbarkeitsdaten) und Hinweise/Links zur externen Ticketbuchung. GoWay berechnet keine Ticketpreise und verarbeitet keine Zahlungen.\n

NEUE TESTVERSION – E-SCOOTER-ROUTE UND KARTE:
- Wenn ausschließlich E-Scooter ausgewählt ist, sucht GoWay eine ungefähre Route.
- Die Route nutzt den öffentlichen OpenStreetMap-Routingdienst mit Fahrrad-Routenprofil als Näherung.
- Die Karte zeigt Start, Ziel und Routenlinie (Leaflet / OpenStreetMap).
- Die Fahrzeit ist eine grobe Schätzung mit 15 km/h.
- Diese Route ist NICHT als rechtlich zugelassene E-Scooter-Strecke verifiziert.
- Leih-Scooter-Verfügbarkeit, Anbieter-Standorte und Mietpreise sind NICHT enthalten; dafür sind Datenfreigaben/Schnittstellen der Anbieter nötig.
- Für die E-Scooter-Suche muss in dieser Version nur E-Scooter ausgewählt sein.
- Öffentliche Routing-/Kartenserver können zeitweise nicht verfügbar sein oder Nutzungsbeschränkungen haben. Für eine große öffentliche App ist ein eigener/vertraglich abgesicherter Dienst nötig.

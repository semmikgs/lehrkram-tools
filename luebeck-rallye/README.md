# Lübeck-Rallye: Clawes und die sieben Schiffe

Stadtrallye durch die Lübecker Altstadt für Kinder von 8 bis 13 Jahren. Adresse: `/luebeck-rallye/`.
Vorgeschichte (etwa 7 Minuten), sieben Kapitel mit Rätseln, Kaufmannsbuch, drei Enden, Quiz.

- **Technik:** reines HTML/CSS/JS, kein Konto, keine Datenbank, keine fremden Server. Schriften lokal (`schrift/LIZENZ.txt`, OFL).
- **Gespeichert wird:** nur im Browser des Geräts (`localStorage`, `luebeck-rallye:stand:team`): gelöste Aufgaben, Punkte, Lesestelle, gewähltes Ende. Keine Namen. Zugriff nur über `speicher.js`.
- **Offline:** `sw.js`. Bei neuen Dateien `DATEIEN` ergänzen, bei jeder Änderung `VERSION` erhöhen.
- **Fremde Seite:** Der Knopf „Weg in Google Maps öffnen“ öffnet Google Maps erst auf Tippen in einem neuen Tab.
- **Kopfzeile:** `Lehrkram.kopf` mit `ohneAnmelden` und `ohneModus`. Der Inhalt hat feste Farben (historische Mappe, kein Hell/Dunkel).
- **Dateien:** `inhalt.js` (alle Texte und Lösungen), `bilder.js` (Zeichnungen als SVG), `app.js` (Ablauf).
- **Test:** `python3 tests/durchlauf.py <Bilderordner> <lib-Ordner der Plattform>` spielt alles durch, prüft Speichern und Offline-Betrieb.

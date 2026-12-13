# Sprintmessung

Sprint-Zeitmessung mit Fotofinish für iPad: Start per Knall der Startklappe (mit Schallkorrektur), Fotofinish-Zeitstrahl für bis zu 4 Bahnen, Gruppenlisten, Leistungsverlauf, Export als CSV, PDF und JSON.

- Speicherung über `lib/speicher.js`:
  - **ohne Anmeldung** nur im Browser des Geräts: Gruppenname, Namen (oder Alias) und Geschlecht der Teilnehmenden, Laufzeiten mit Datum und Strecke.
  - **mit lehrkram-Konto**: Gruppen sind die Lerngruppen aus `/konto/` (nur Alias und Geschlecht); im Konto gespeichert werden je Lerngruppe die Laufzeiten mit Datum, Strecke und Startart. Eine Kopie liegt im Gerät, damit es offline geht.
  - Geräte-Einstellungen (Mikrofon, Temperatur, Ziellinie) bleiben immer im Gerät.
- Kamera und Mikrofon werden nur im Gerät ausgewertet, keine Bilder oder Töne gespeichert.
- Umzug auf lehrkram.de: siehe `server/UMZUG.md`.

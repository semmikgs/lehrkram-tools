# lehrkram-tools

Tools für **lehrkram.de**, ein Ordner pro Tool. Der Server holt den Branch `main`.

- Regeln: `TOOL-VORGABEN.md` im Repo `semmikgs/lehrkram-plattform` (Branch `main`) – vor jeder Arbeit lesen.
- Live-Stand und Aufgaben: `SERVER-STATUS.md` (Branch `server-status` in `lehrkram-plattform`).
- Umzugsliste: `UMZUG-STATUS.md` (Branch `umzug` in `lehrkram-plattform`).
- Zwischenstände in den Branch `entwicklung`, nach `main` nur nach Freigabe durch Ole.

Aufbau eines Tool-Ordners:

```
<tool>/
  index.html …        ausgelieferte Dateien
  lib/                Bibliotheken als lokale Kopie
  server/             nicht ausgeliefert: lehrkram.json, UMZUG.md, setup.sql
  README.md           kurze Beschreibung
```

| Ordner | Adresse | Welten |
|---|---|---|
| `sprintmessung/` | `/sport/sprintmessung/` | handball, schule |
| `trainerwerk/` | `/handball/trainerwerk/` | handball |
| `binaer/` | `/binaer/` | schule |
| `diagramm/` | `/diagramm/` | schule |
| `einheiten/` | `/einheiten/` | schule |
| `funktionsplotter/` | `/funktionsplotter/` | schule |
| `ti34/` | `/ti34/` | schule (nicht gelistet) |
| `wuerfelnetze/` | `/wuerfelnetze/` | schule |
| `schaltzeichen/` | `/schaltzeichen/` | schule |
| `pruefwerk/` | `/pruefwerk/` | schule (nur KGS, nicht gelistet) |
| `kanonenbucht/` | `/kanonenbucht/` | schule (nicht gelistet, eigenes Spielprogramm, siehe `server/SERVER.md`) |
| `laggylegs/` | `/laggylegs/` | schule (nicht gelistet) |
| `luebeck-rallye/` | `/luebeck-rallye/` | schule (nicht gelistet) |

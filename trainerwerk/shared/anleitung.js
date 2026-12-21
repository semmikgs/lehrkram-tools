/* =========================================================
   trainerwerk – Anleitungen zu allen Funktionen
   Anleitung.knopf(element, 'kader')  fügt einen Knopf „? Anleitung“ ein
   Anleitung.zeigen('kader')          öffnet die Anleitung direkt
   ========================================================= */
(function () {
  'use strict';
  const T = {
    cockpit: {
      titel: 'Cockpit – die Startseite',
      teile: [
        ['Wozu?', 'Das Cockpit ist deine Startseite: Was steht heute an, die nächsten Spiele, die Tabelle, alle Werkzeuge und eine Merkliste fürs Training.'],
        ['Anmelden', 'Mit deinem Konto von lehrkram.de (<a href="/konto/">/konto/</a>) liegen deine Daten auf allen Geräten gleich. Ohne Anmeldung funktioniert alles nur auf diesem Gerät. Wenn du dich später anmeldest, werden die Daten dieses Geräts übernommen.'],
        ['Verein einrichten', 'Über <b>⚙︎ Einrichtung</b> trägst du Vereinsname, Mannschaft, Logo und Farbe ein und wählst, welche Werkzeuge du sehen willst. Das gilt dann für alle Module.'],
        ['Heute & demnächst', 'Zeigt, was in den nächsten Tagen ansteht, z. B. das nächste Spiel. Spiele und Tabelle erscheinen nur, wenn in der Einrichtung eine Spielplan-Quelle eingetragen ist. „Route“ öffnet die Halle in der Karten-App, „Kalender“ trägt das Spiel in deinen Kalender ein.'],
        ['Fürs Training', 'Merkliste: oben eintippen und mit + speichern. Abhaken, wenn erledigt. „Erledigte entfernen“ räumt auf.'],
        ['Werkzeuge', 'Die Kacheln öffnen die Module. 💾 heißt: Das Modul speichert Daten (in deinem Konto oder auf dem Gerät).']
      ]
    },
    kader: {
      titel: 'Kader & Bewertung',
      teile: [
        ['Mannschaft', 'Angemeldet wählst du oben unter „Mannschaft“ eine Gruppe aus Konto › Gruppen &amp; Teams. Dieselbe Gruppe nutzt auch die Anwesenheit: Spieler und Namen sind überall gleich. Neue Spieler, die du hier anlegst, landen beim Speichern ebenfalls in dieser Gruppe.'],
        ['Kader', 'Spieler anlegen mit Name (oder Spitzname), Trikotnummer und Positionen. Daten zu Kindern sparsam halten – ein Vorname oder Spitzname reicht.'],
        ['Aufstellung', 'Spieler per Ziehen auf die Positionen setzen (Angriff und Abwehr). „Letzte übernehmen“ holt die vorige Aufstellung. Unter „Stärke dieser Aufstellung“ siehst du, wie gut die Spieler nach deiner Bewertung auf ihre Positionen passen.'],
        ['Wechselplan', 'Plant die Einsatzzeiten für ein Spiel. Die Farben zeigen, wer im Verhältnis zum Soll (gleichmäßige Verteilung) genug spielt: grün ab 80 %, orange 50–79 %, rot darunter.'],
        ['Bewertung', 'Spieler in Kategorien bewerten (Datum oben wählen). Das Sterndiagramm zeigt Stärken, der Notenverlauf die Entwicklung. Eine Notiz hält Entwicklungsziele fest. „Bewertung löschen“ entfernt nur den gewählten Tag.'],
        ['Spiele', 'Ein Spiel anlegen: Gegner, Ergebnis, wer eingesetzt war und Spielnoten. Der Durchschnitt über alle Spiele erscheint im Steckbrief.'],
        ['Würfe', 'Wurfgeschwindigkeiten aus der Wurfmessung und der Wurftechnik je Spieler, mit Vergleich. Einzelne Würfe lassen sich hier korrigieren.'],
        ['Gespeichert', 'Alle gespeicherten Aufstellungen (mit Gegner und Datum): „Öffnen“, „Kopie“ oder ✕ löschen. „Export (JSON)“ speichert den ganzen Kader als Datei, „Import“ lädt eine solche Datei und ersetzt die vorhandenen Daten.'],
        ['Speichern', 'Alles wird sofort gespeichert. Der Punkt oben rechts zeigt den Stand: grün = gespeichert, gelb = speichert, rot = offline (wird später übertragen).']
      ]
    },
    wurf: {
      titel: 'Wurfmessung',
      teile: [
        ['Aufbau', 'Zwei Stangen (z. B. Hütchenstangen) in festem Abstand aufstellen. iPad quer, Rückkamera mittig auf die Stangen, mit Abstand. Der Werfer steht außerhalb des Bereichs zwischen den Stangen. „📐 So wird aufgebaut“ zeigt eine Skizze.'],
        ['Einstellungen ⚙︎', 'Abstand der Stangen und Entfernung iPad → Stangen genau eintragen, dazu den Kamerawinkel. Darunter: Anzeigedauer, Empfindlichkeit, Höchstwert, Balldurchmesser und ob km/h oder m/s groß angezeigt werden. „Hintergrund neu lernen“, wenn sich das Licht oder der Hintergrund ändert.'],
        ['Messen', '„Kamera starten“, dann werfen. Der Ball wird zwischen den Stangen erkannt, die Geschwindigkeit erscheint unten. „Erkennung anzeigen“ hilft beim Einrichten.'],
        ['Zuschaltbare Funktionen', 'In den Einstellungen: Werfer wählen (👤), Bestenliste (🏆), letzte Würfe (📋), Wurfart und Hand, Zeitlupe (▶), Ansage, Challenge und Staffel. Für Werfer, Bestenliste und Staffel ist der Kader nötig – dafür anmelden oder „nur auf diesem Gerät“ wählen.'],
        ['Werte im Kader', 'Gespeicherte Würfe erscheinen im Kadertool unter „Würfe“ (Top 3 je Spieler).']
      ]
    },
    technik: {
      titel: 'Wurftechnik',
      teile: [
        ['Wurfart', 'Oben wählen – zuerst gibt es den Sprungwurf.'],
        ['Aufnehmen', 'Seitlich auf der Seite des Wurfarms filmen, am besten mit Stativ, ganzer Spieler im Bild. Oder ein vorhandenes Video laden. „📐 Aufbau & Daten“ zeigt den Aufbau in der Halle.'],
        ['Analysieren', 'Körperpunkte werden Bild für Bild erkannt – auf dem iPad, ohne Internet, kein Video verlässt das Gerät. Wurfarm und Phasen (Anlauf, Absprung, Ausholen, Abwurf, Landung) werden automatisch gesucht. Passt ein Zeitpunkt nicht: hinspulen, Phase antippen, „📍 hier setzen“.'],
        ['Vergleich', 'Gelb gestrichelt = Vorlage nach Lehrmeinung, an die Körpermaße angepasst. Grün/orange/rot = Abweichung. „✏️ Korrektur“ zeigt den Weg von Ist zu Soll, „🔍 Lupe“ vergrößert.'],
        ['Speichern', 'Rechts den Spieler wählen (aus dem Kadertool), optional die Wurfgeschwindigkeit eintragen, „💾 Wurf speichern“. Das Video selbst wird nicht gespeichert, nur die Auswertung.'],
        ['👥 Sportler', 'Wurfgeschwindigkeiten ohne Video eintragen, Kader-Übersicht und Auswertung mit Verlauf je Spieler. Neue Spieler legst du im Kadertool an.'],
        ['Bericht & Sicherung', 'PDF-Bericht je Spieler. Unter „Aufbau & Daten“: Sicherung herunterladen oder laden.'],
        ['Offline', 'Die Seite einmal mit Internet öffnen, bis unten „offline bereit“ steht. Dann klappt die Analyse auch ohne Netz in der Halle; gespeichert wird beim nächsten Netz.']
      ]
    },
    heimtraining: {
      titel: 'Heimtraining',
      teile: [
        ['Wozu?', 'Übungen für zu Hause: vier Bereiche (Gleichgewicht, Rumpfkraft, Beweglichkeit, Beinkraft) mit je vier Karten von leicht (A) bis schwer (D). Die Seite kannst du an Spieler und Eltern weitergeben.'],
        ['Karte öffnen', 'Eine Karte antippen: Die Figur zeigt die Bewegung, darunter stehen die Schritte und das Ziel. Geschafft? Abhaken – der Fortschritt bleibt auf dem Gerät des Kindes.'],
        ['Signal-Modus', 'Bei den C-Karten: Handy vor sich legen, Dauer (30 s, 1 min, 2 min) und Tempo wählen, „Start“. Farben und Pfeile sagen, was zu tun ist. Ton an oder aus.'],
        ['Daten', 'Es wird nur auf dem Gerät gespeichert, welche Karten geschafft sind. Keine Namen, kein Konto.']
      ]
    },
    einrichtung: {
      titel: 'Einrichtung',
      teile: [
        ['Verein', 'Vereinsname (z. B. „MTV Schwarmstedt“), Kurzname (z. B. „MTV“) und Mannschaft (z. B. „mJD“). Sie erscheinen in allen Modulen, im Kopf und auf Berichten. Mit „Vorlage übernehmen“ füllst du alles für einen bekannten Verein aus.'],
        ['Logo & Farbe', 'Logo als Bild (PNG, JPG oder SVG) wählen. Es wird verkleinert und in deinen Einstellungen gespeichert. Die Farbe färbt Kopfzeilen und Knöpfe.'],
        ['Assistent', '„🧭 Assistent“ führt Schritt für Schritt durch alle Einstellungen und erklärt sie. Er lässt sich jederzeit neu starten.'],
        ['nuLiga', 'Link deiner Staffel (Seite mit der Tabelle) und Teamname genau wie auf nuLiga. „Prüfen“ zeigt, was lehrkram.de gefunden hat. Leer lassen, wenn du nuLiga nicht nutzt.'],
        ['Module', 'Haken = Kachel im Cockpit, Haken weg = ausgeblendet (Daten bleiben erhalten). Anwesenheit, Trainingsplanung und Taktikboard liegen fest auf lehrkram.de – nichts eintragen. Die Abrechnung gibt es nur mit der MTV-Vorlage.'],
        ['Beispieldaten', 'Ein leeres Modul (Kader, Wurfmessung, Wurftechnik, Fürs Training) kannst du mit „Mit Beispiel starten“ ausprobieren. Beispiele bleiben nur auf diesem Gerät, sind gelb markiert und lassen sich hier oder im Modul löschen. Die erste eigene Änderung fragt, ob das Beispiel weg soll.'],
        ['Erweitert', 'Nur für eigene Seiten: Seite „alle Spiele“, Adventskalender und eine alte Spielplan-Datei (nur ohne nuLiga).'],
        ['Sicherung', '„Alle Daten herunterladen“ speichert alles (Kader, Würfe, Technik, Merkliste, Einstellungen) als eine Datei. „Sicherung laden“ spielt sie wieder ein, z. B. auf einem neuen Gerät oder nach dem Umzug.']
      ]
    }
  };

  function zeigen(modul) {
    const a = T[modul]; if (!a) return;
    let d = document.getElementById('tw-anleitung');
    if (!d) {
      d = document.createElement('dialog'); d.id = 'tw-anleitung';
      d.innerHTML = `<style>
        #tw-anleitung{max-width:640px;width:calc(100% - 24px);border:0;border-radius:16px;padding:0;color:#1a1a1a;font:15px/1.5 -apple-system,system-ui,sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.4)}
        #tw-anleitung::backdrop{background:rgba(0,0,0,.55)}
        #tw-anleitung header{display:flex;align-items:center;gap:10px;padding:14px 18px;border-bottom:3px solid var(--verein,#c8102e);background:#fff;position:sticky;top:0}
        #tw-anleitung header h2{flex:1;margin:0;font-size:18px}
        #tw-anleitung .inhalt{padding:6px 18px 18px;max-height:70vh;overflow:auto;background:#fff}
        #tw-anleitung h3{margin:14px 0 2px;font-size:15px;color:var(--verein,#c8102e)}
        #tw-anleitung p{margin:0}
        #tw-anleitung button{border:1px solid #ccc;background:#fff;border-radius:10px;padding:8px 14px;font:inherit;cursor:pointer}</style>
        <header><h2></h2><button type="button" data-zu>Schließen</button></header><div class="inhalt"></div>`;
      document.body.appendChild(d);
      d.querySelector('[data-zu]').onclick = () => d.close();
      d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
    }
    d.querySelector('h2').textContent = a.titel;
    d.querySelector('.inhalt').innerHTML = a.teile.map(([h, t]) => `<h3>${h}</h3><p>${t}</p>`).join('');
    d.showModal();
  }
  function knopf(el, modul, klasse) {
    if (!el) return null;
    const b = document.createElement('button');
    b.type = 'button'; b.className = klasse || 'ib'; b.textContent = '? Anleitung'; b.title = 'Anleitung';
    b.onclick = () => zeigen(modul);
    el.appendChild(b); return b;
  }
  window.Anleitung = { zeigen, knopf, TEXTE: T };
})();

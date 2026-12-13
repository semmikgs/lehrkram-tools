/* =========================================================
   Speicher der Sprint-Zeitmessung (gebündelt, TOOL-VORGABEN Abschnitt 8)
   Alle Zugriffe auf localStorage laufen über dieses Modul.
   Form wie Lehrkram.speicher (Abschnitt 9): liste, laden, speichern, loeschen.
   Vorerst nur lokal. Später wird nur dieses Modul auf Lehrkram.speicher umgestellt.

   Arten:
     klasse  – { name, schueler: [{id, nn, vn, g}], ergebnisse: [{id, sid, klasse, strecke, zeit, datum, start, lauf}] }
     rest    – Ergebnisse ohne passende Klasse (Sicherheitsnetz, normalerweise leer)
   Einstellungen (Mikrofon, Temperatur, Ziellinie …) bleiben immer nur auf dem Gerät.
   ========================================================= */
window.SprintSpeicher = (function () {
  "use strict";
  const PRAEFIX = "sprintmessung:";               // sprintmessung:<art>:<id>
  const EINST = "sprintmessung-einstellungen";
  const UEBERNOMMEN = "sprintmessung-uebernommen"; // Merker: altes Format wurde einmal übernommen
  const ALT = "kgs-sprint-v1";                     // bisheriges Format; bleibt unverändert liegen (Hochsprung/Wurf lesen daraus Klassenlisten)
  
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const schluessel = (art, id) => PRAEFIX + art + ":" + id;
  const lesen = (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
  function schreiben(k, wert) {
    try { localStorage.setItem(k, JSON.stringify(wert)); }
    catch (e) { throw new Error("Speicher voll?"); }
  }
  function alleSchluessel(art) {
    const p = PRAEFIX + (art ? art + ":" : ""), out = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(p)) out.push(k); }
    return out;
  }

  /* Einmalig: altes Format in Einträge je Klasse zerlegen. */
  function altesFormatUebernehmen() {
    if (localStorage.getItem(UEBERNOMMEN)) return;
    const d = lesen(ALT);
    if (d && alleSchluessel().length === 0) {
      const klassen = d.klassen || {}, ergebnisse = d.ergebnisse || [];
      for (const name of Object.keys(klassen)) {
        const id = uid();
        schreiben(schluessel("klasse", id), { titel: name, geaendert: new Date().toISOString(),
          daten: { name, schueler: klassen[name], ergebnisse: ergebnisse.filter((r) => r.klasse === name) } });
      }
      const rest = ergebnisse.filter((r) => !klassen[r.klasse]);
      if (rest.length) schreiben(schluessel("rest", "ergebnisse"), { titel: "ohne Klasse", geaendert: new Date().toISOString(), daten: { ergebnisse: rest } });
      if (d.e && !lesen(EINST)) schreiben(EINST, d.e);
    }
    localStorage.setItem(UEBERNOMMEN, new Date().toISOString());
  }
  try { altesFormatUebernehmen(); } catch (e) { console.error("Übernahme der alten Daten", e); }

  return {
    async liste(art) {
      return alleSchluessel(art).map((k) => {
        const e = lesen(k) || {};
        return { id: k.slice((PRAEFIX + art + ":").length), titel: e.titel || "", geaendert: e.geaendert || "" };
      });
    },
    async laden(art, id) {
      const e = lesen(schluessel(art, id));
      return e ? e.daten : null;
    },
    async speichern(art, id, daten, opt) {
      id = id || uid();
      schreiben(schluessel(art, id), { titel: (opt && opt.titel) || "", geaendert: new Date().toISOString(), daten });
      return id;
    },
    async loeschen(art, id) {
      localStorage.removeItem(schluessel(art, id));
    },
    /* Für die spätere Übernahme beim ersten Anmelden: alle lokalen Einträge. */
    async lokaleEintraege() {
      return alleSchluessel().map((k) => {
        const [, art, id] = k.split(":"); const e = lesen(k) || {};
        return { art, id, titel: e.titel || "", geaendert: e.geaendert || "", daten: e.daten };
      });
    },
    /* Geräte-Einstellungen: bleiben lokal, synchron. */
    einstellungenLaden() { return lesen(EINST) || {}; },
    einstellungenSpeichern(e) { try { schreiben(EINST, e); } catch (err) { /* Einstellungen sind unkritisch */ } }
  };
})();

/* =========================================================
   Konto-Speicher (TOOL-VORGABEN Abschnitt 9) – nur wenn angemeldet
   Gruppen kommen aus Lehrkram.lerngruppen (gepflegt unter /konto/, nur Aliasnamen).
   Ergebnisse je Lerngruppe: Art "ergebnisse", id = Lerngruppen-ID,
     daten = { ergebnisse: [{id, sid = mitglied.id, strecke, zeit, datum, ts, start, lauf}] }
   Ohne Anmeldung oder ohne /lib/lehrkram.js arbeitet das Tool mit SprintSpeicher (lokal).
   ========================================================= */
window.SprintKonto = (function () {
  "use strict";
  const L = () => window.Lehrkram;
  let sp = null, bereiche = null, nachAenderung = null;
  const GRUPPEN = () => "sprintmessung-gruppen." + ((L().lehrkraft.get() || {}).id || "");
  const UEBERNAHME = () => "sprintmessung-uebernahme." + ((L().lehrkraft.get() || {}).id || "");

  // Gelöschte Zeiten werden im Eintrag gemerkt (geloescht: [{id, am}]), damit sie beim Zusammenführen
  // nicht wiederkommen. Merker älter als 90 Tage fallen weg.
  const GELOESCHT_TAGE = 90;
  function geloeschtKuerzen(liste) {
    const grenze = new Date(Date.now() - GELOESCHT_TAGE * 864e5).toISOString().slice(0, 10), m = new Map();
    (liste || []).forEach((g) => { if (g && g.id && (g.am || "") >= grenze) { const alt = m.get(g.id); if (!alt || alt.am < g.am) m.set(g.id, g); } });
    return [...m.values()];
  }
  // Konflikt zweier Geräte: beide Fassungen vereinigen (Zeiten nach id, lokale gewinnt bei gleicher id),
  // gelöschte Zeiten beider Seiten bleiben gelöscht
  async function zusammenfuehren(art, id, lokal, server) {
    if (art !== "ergebnisse") return lokal;
    if (nachAenderung) setTimeout(() => nachAenderung(art, id), 0);   // Anzeige mit der vereinigten Fassung auffrischen
    const geloescht = geloeschtKuerzen([...((server && server.geloescht) || []), ...((lokal && lokal.geloescht) || [])]);
    const weg = new Set(geloescht.map((g) => g.id)), m = new Map();
    ((server && server.ergebnisse) || []).forEach((r) => m.set(r.id, r));
    ((lokal && lokal.ergebnisse) || []).forEach((r) => m.set(r.id, r));
    return { ergebnisse: [...m.values()].filter((r) => !weg.has(r.id)).sort((a, b) => (a.ts || 0) - (b.ts || 0)), geloescht };
  }

  return {
    verfuegbar: () => !!(L() && L().speicher),
    angemeldet: () => !!(L() && L().speicher && L().angemeldet()),
    email: () => ((L() && L().lehrkraft.get()) || {}).email || "",
    start(beiAenderung) {
      nachAenderung = beiAenderung;
      sp = L().speicher("sprintmessung", { zusammenfuehren, beiAenderung });
      return sp;
    },
    sp: () => sp,
    async abgleichen() { return sp.abgleichen(); },
    status: () => sp ? sp.status() : { angemeldet: false, offen: 0 },
    // Lerngruppen; bei schwachem Netz der zuletzt geladene Stand (eigene Kopie, damit offline weiter gemessen werden kann)
    async gruppen() {
      try {
        const g = await L().lerngruppen({ bereiche: ["schule", "handball"] });
        try { localStorage.setItem(GRUPPEN(), JSON.stringify(g)); } catch (e) {}
        return g;
      } catch (e) {
        let alt = null; try { alt = JSON.parse(localStorage.getItem(GRUPPEN()) || "null"); } catch (x) {}
        if (alt) return Object.assign(alt, { offline: true });
        throw e;
      }
    },
    gruppeAnlegen: (name, bereich, mitglieder) => L().lerngruppeAnlegen(name, bereich, mitglieder),
    mitgliederHinzufuegen: (gruppe, liste) => L().mitgliederHinzufuegen(gruppe, liste),
    // aktive Bereiche des Kontos (für neue Gruppen)
    async bereiche() {
      if (bereiche) return bereiche;
      try {
        const st = await L().status();
        bereiche = (st.bereiche || []).filter((b) => b.status === "aktiv").map((b) => b.bereich || b.id)
          .filter((b) => b === "schule" || b === "handball");
      } catch (e) { bereiche = []; }
      return bereiche;
    },
    abmelden() { L().abmelden(); },
    geloeschtKuerzen,
    zusammenfuehren,
    // Merker: welche lokalen Klassen schon übernommen bzw. abgelehnt wurden (je Konto, nur auf dem Gerät)
    uebernahme() { try { return JSON.parse(localStorage.getItem(UEBERNAHME()) || "{}"); } catch (e) { return {}; } },
    uebernahmeMerken(m) { try { localStorage.setItem(UEBERNAHME(), JSON.stringify(m)); } catch (e) {} }
  };
})();

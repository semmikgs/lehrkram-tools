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

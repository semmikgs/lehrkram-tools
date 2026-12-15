#!/usr/bin/env node
/* Prüfwerk – automatische Korrektur ohne Browser (für den Server bzw. den Telegram-Befehl).
 *
 * Eingabe (stdin):  Ergebnis von  select public.pw_server_offen();
 *                   { "arbeiten": [ { "id", "inhalt", "loesung", "teilnahmen": [ { "mitglied", "version", "theorie", "praxis" } ] } ] }
 * Ausgabe (stdout): Eingabe für     select public.pw_server_bewertung('<json>'::jsonb);
 *                   { "bewertungen": [ { "arbeit", "mitglied", "auto" } ], "zusammenfassung": "…" }
 *
 * Beispiel:
 *   psql -At -c "select public.pw_server_offen()" | node server/korrektur.js > /tmp/pw.json
 *   psql -c "select public.pw_server_bewertung(pg_read_file('/tmp/pw.json')::jsonb)"   (oder per Variable)
 * Braucht nur Node ≥ 18, keine Pakete.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const LIB = path.join(__dirname, '..', 'lib');

/* Eigener Bereich (Realm) mit Blockly und Simulator */
function realmLaden() {
  const ctx = vm.createContext({ console });
  ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
  ctx.Math = vm.runInContext('Math', ctx);
  /* Blockly braucht für Schattenblöcke ein XML-DOM (im Browser vorhanden, hier @xmldom/xmldom, MIT) */
  const xmldom = require('./vendor/xmldom');
  const doc = new xmldom.DOMImplementation().createDocument(null, null, null);
  ctx.document = doc; ctx.DOMParser = xmldom.DOMParser; ctx.XMLSerializer = xmldom.XMLSerializer;
  for (const f of ['blockly.js', 'calliope.js', 'bewertung.js']) {
    vm.runInContext(fs.readFileSync(path.join(LIB, f), 'utf8'), ctx, { filename: f });
    if (f === 'blockly.js') ctx.Blockly.utils.xml.injectDependencies({ document: doc, DOMParser: xmldom.DOMParser, XMLSerializer: xmldom.XMLSerializer });
  }
  const makro = () => new Promise((r) => setImmediate(r));
  return { ctx, bewertung: ctx.PruefwerkBewertung, sandbox: ctx.PruefwerkBewertung.sandbox(ctx, makro) };
}

/* Eine Teilnahme komplett bewerten → auto = { T1: {...}, P1: {...}, zeit } */
async function teilnahmeBewerten(realm, inhalt, loesung, t, opt) {
  const v = inhalt.versionen[t.version];
  const l = loesung.versionen[t.version];
  const auto = realm.bewertung.theorie(v.theorie, l, t.theorie || {});
  for (const a of v.praxis) {
    auto[a.id] = await realm.sandbox.praxisAufgabe(a, l[a.id], (t.praxis || {})[a.id], Object.assign({ seed: a.id }, opt));
  }
  auto.zeit = new Date().toISOString();
  return JSON.parse(JSON.stringify(auto));
}

async function main() {
  const eingabe = JSON.parse(fs.readFileSync(0, 'utf8') || '{}');
  const realm = realmLaden();
  const bewertungen = [];
  for (const a of eingabe.arbeiten || []) {
    for (const t of a.teilnahmen || []) {
      const auto = await teilnahmeBewerten(realm, a.inhalt, a.loesung, t);
      bewertungen.push({ arbeit: a.id, mitglied: t.mitglied, auto });
    }
  }
  const pruefen = bewertungen.filter((b) => Object.values(b.auto).some((x) => x && x.status === 'pruefen')).length;
  const zusammenfassung = bewertungen.length
    ? `${bewertungen.length} Arbeit(en) korrigiert` + (pruefen ? `, ${pruefen} mit Stellen zum Prüfen` : '')
    : 'Keine neuen Abgaben.';
  process.stdout.write(JSON.stringify({ bewertungen, zusammenfassung }));
}

module.exports = { realmLaden, teilnahmeBewerten };
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });

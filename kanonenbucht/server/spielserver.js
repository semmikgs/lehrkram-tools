/* Kanonenbucht – Spielprogramm. Haelt alle Raeume und Runden nur im Arbeitsspeicher, schreibt nichts auf die Platte.
   Start:  node server/spielserver.js      Einstellungen ueber Umgebungsvariablen, siehe SERVER.md */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), krypto = require('crypto');
const { WebSocketServer } = require('./ws'), R = require('../js/regeln.js'), Q = require('../js/raum.js'), { packen } = require('../js/packen.js'); require('../js/bots.js');
const U = process.env, PORT = +(U.PORT || 8790), HOST = U.HOST || '127.0.0.1', HERKUNFT = (U.HERKUNFT || '').split(',').filter(Boolean), STATISCH = U.STATISCH === '1';
const STAND = 2, MAX_SPIELER = +(U.MAX_SPIELER || 8), MAX_RAEUME = +(U.MAX_RAEUME || 4), MAX_VERB = MAX_SPIELER * 2 + 8, JE_IP = +(U.JE_IP || MAX_SPIELER + 4), FRIST = +(U.FRIST || 60) * 1000, LEER_MS = 30 * 60 * 1000, ALLEIN_MS = 10 * 60 * 1000, SIGNALE = ['ahoi', 'frieden', 'hilfe', 'angriff', 'sammeln'];
const raeume = new Map(), zufall = () => krypto.randomInt(0, 1 << 30) / (1 << 30), log = t => console.log(new Date().toISOString(), t), mess = { schritte: 0, ms: 0, max: 0, spaet: 0 };
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };

/* Absender: Caddy haengt die echte Adresse als letzten Eintrag an X-Forwarded-For. IPv6 zaehlt je Anschluss (/64). */
function absender(q) { const x = String(q.headers['x-forwarded-for'] || '').split(',').pop().trim() || q.socket.remoteAddress || '?', v4 = x.replace(/^::ffff:/i, ''); if (v4.indexOf(':') < 0) return v4; const [a, b] = v4.split('::'), l = a ? a.split(':') : []; if (b !== undefined) { const r = b ? b.split(':').length : 0; while (l.length < 8 - r) l.push('0'); } return l.slice(0, 4).map(t => parseInt(t, 16).toString(16)).join(':'); }
/* Gemeinsame Bremse gegen Code-Raten: gilt ueber alle Verbindungen, je Anschluss und insgesamt */
const FENSTER = 10 * 60 * 1000, FALSCH_IP = +(U.FALSCH_IP || 12), FALSCH_ALLE = +(U.FALSCH_ALLE || 60), falsch = new Map(); let falschAlle = 0, falschSeit = Date.now();
function gebremst(ip) { const j = Date.now(), f = falsch.get(ip); if (j - falschSeit > FENSTER) { falschSeit = j; falschAlle = 0; } if (f && j - f.seit > FENSTER) falsch.delete(ip); return falschAlle >= FALSCH_ALLE || (falsch.get(ip) || { n: 0 }).n >= FALSCH_IP; }
function danebengetippt(ip) { const f = falsch.get(ip) || { n: 0, seit: Date.now() }; f.n++; falsch.set(ip, f); falschAlle++; }
const belegt = () => { let n = 0; for (const r of raeume.values()) n += r.leute.size; return n; };

const srv = http.createServer((q, a) => {
  const p = q.url.split('?')[0];
  if (p.endsWith('/gesund')) { const n = belegt(); a.writeHead(200, { 'content-type': 'application/json' }); a.end(JSON.stringify({ ok: true, raeume: raeume.size, runden: [...raeume.values()].filter(r => r.welt).length, spieler: n, plaetze: MAX_SPIELER, falscheCodes: falschAlle, verbindungen: wss.clients.size, schrittMs: +(mess.ms / Math.max(1, mess.schritte)).toFixed(3), maxMs: +mess.max.toFixed(1), mb: Math.round(process.memoryUsage().rss / 1048576) })); return; }
  if (STATISCH && q.method === 'GET') { /* nur zum Testen: Spielseite gleich mit ausliefern */
    const w = path.resolve(__dirname, '..'), rel = path.normalize(decodeURIComponent(p.replace(/^\/kanonenbucht/, '')) || '/').replace(/^[/\\]+/, '') || 'index.html', f = path.join(w, rel);
    if (/^(index\.html|js\/[\w-]+\.js|vendor\/[\w.-]+)$/.test(rel.replace(/\\/g, '/')) && fs.existsSync(f)) { a.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(a); return; }
  }
  a.writeHead(404); a.end();
});
const wss = new WebSocketServer({ server: srv, maxPayload: 4096, perMessageDeflate: false, verifyClient: i => (!HERKUNFT.length || HERKUNFT.indexOf(i.origin) >= 0) && wss.clients.size < MAX_VERB && [...wss.clients].filter(c => c.ip === absender(i.req)).length < JE_IP });

const sende = (c, m) => { if (c && c.readyState === 1) c.send(typeof m === 'string' ? m : JSON.stringify(m)); };
const alle = (r, m) => { const s = JSON.stringify(m); for (const l of r.leute.values()) sende(l.c, s); };
const lobby = r => { r.raum.z.laeuft = !!r.welt; r.raum.z.dabei = r.welt ? r.st.spieler.map(p => p.id).filter(Boolean) : []; r.zuletzt = Date.now(); alle(r, { a: 'lobby', z: r.raum.z }); };
const fehler = (c, t, ende) => sende(c, { a: 'fehler', t, ende: !!ende });

function platzNehmen(c, r, id) { const l = r.leute.get(id); if (l.c && l.c !== c) { const alt = l.c; alt.r = null; alt.close(4001, 'ersetzt'); } l.c = c; l.wegSeit = 0; c.r = r; c.id = id; const p = r.raum.finde(id); if (p) p.weg = false; }
/* Ein Geraet, ein Platz: ein alter Platz desselben Geraets wird frei */
function geraetFrei(g) { for (const r of [...raeume.values()]) for (const [id, l] of [...r.leute]) if (l.g === g) { const alt = l.c; if (alt) { alt.r = null; alt.close(4001, 'ersetzt'); } vonBord(r, id); } }
function darf(c, m) { if (typeof m.g !== 'string' || !/^[0-9a-f]{24}$/.test(m.g)) { fehler(c, 'Bitte die Seite neu laden.', true); return false; } geraetFrei(m.g); if (belegt() >= MAX_SPIELER) { fehler(c, 'Gerade spielen schon ' + MAX_SPIELER + ' Piraten, mehr schafft die Leitung nicht. Bitte später noch einmal versuchen.', true); return false; } c.g = m.g; return true; }
function anBord(c, r, p) { const q = r.raum.dazu(p); if (!q) return fehler(c, 'Das Schiff ist voll: Es sind schon 8 an Bord.', true); const marke = krypto.randomBytes(12).toString('hex'); r.leute.set(q.id, { c: null, g: c.g, marke, wegSeit: 0 }); platzNehmen(c, r, q.id); sende(c, { a: 'platz', code: r.raum.z.code, id: q.id, marke }); return q; }
function vonBord(r, id) { r.leute.delete(id); schiffAn(r, id, true); r.raum.weg(id); if (!r.leute.size) { raeume.delete(r.raum.z.code); return; } lobby(r); }
/* Schiff an Computer uebergeben oder an den Menschen zurueck */
function schiffAn(r, id, computer) { if (!r.welt) return null; const i = r.st.spieler.findIndex(p => p.id === id); if (i < 0) return null; const s = r.welt.schiffe[i]; s.bot = computer ? r.raum.z.r.staerke : null; s.schlange = []; if (!computer) { s.ack = 0; s.letzte = 0; s.gut = 5; s.still = 0; } return i; }
const startPaket = (r, i) => ({ a: 'start', nr: r.nr, st: { spieler: r.st.spieler.map(p => ({ name: p.name, farbe: p.farbe, wappen: p.wappen, muster: p.muster, team: p.team, bot: !p.id })), ich: i, modus: r.st.modus, teams: r.st.teams, laenge: r.st.laenge, wind: r.st.wind, ziel: r.welt.ziel } });
function runde(r) {
  const st = r.raum.mannschaft(); if (typeof st === 'string') return st; r.st = st; r.nr++; r.n = 0; r.merk = {}; r.voll = true; r.welt = R.Welt(Object.assign({}, st, { zufall }));
  for (const [id, l] of r.leute) { const da = l.c && l.c.readyState === 1, i = schiffAn(r, id, !da); if (da) sende(l.c, startPaket(r, i)); } lobby(r); return '';
}
const rein = (c, r) => { const i = schiffAn(r, c.id, false); if (i !== null) { r.voll = true; sende(c, startPaket(r, i)); } };

const zahl = (v, a, b) => typeof v === 'number' && isFinite(v) ? Math.max(a, Math.min(b, v)) : 0;
const TUN = {
  neu(c, m) { if (!darf(c, m)) return; if (raeume.size >= MAX_RAEUME) return fehler(c, 'Gerade sind alle Häfen belegt. Bitte später noch einmal versuchen.', true); let code; do code = Q.code(zufall); while (raeume.has(code)); const r = { raum: Q.Raum(code), leute: new Map(), welt: null, st: null, nr: 0, n: 0, zuletzt: Date.now() }; raeume.set(code, r); const q = anBord(c, r, m.p); if (q) { r.raum.regeln(q.id, m.r); lobby(r); } },
  bei(c, m) { if (gebremst(c.ip)) return fehler(c, 'Zu viele falsche Codes. Bitte in 10 Minuten noch einmal versuchen.', true); if (!(Q.codeOk(m.code) && raeume.has(m.code))) { danebengetippt(c.ip); return fehler(c, 'Zu diesem Code gibt es kein Spiel.', true); } if (!darf(c, m)) return; const r = raeume.get(m.code); if (!r) return fehler(c, 'Zu diesem Code gibt es kein Spiel.', true); if (anBord(c, r, m.p)) lobby(r); },
  wieder(c, m) { const r = Q.codeOk(m.code) && raeume.get(m.code), l = r && r.leute.get(m.id); if (!l || typeof m.marke !== 'string' || m.marke !== l.marke) return fehler(c, 'Die Runde gibt es nicht mehr.', true); platzNehmen(c, r, m.id); sende(c, { a: 'platz', code: m.code, id: m.id, marke: l.marke }); lobby(r); if (r.welt && !l.pause) rein(c, r); },
  ich(c, m, r) { r.raum.aendern(c.id, m.p); lobby(r); }, regeln(c, m, r) { if (r.raum.regeln(c.id, m.r)) lobby(r); }, team(c, m, r) { r.raum.team(c.id, m.id); lobby(r); },
  start(c, m, r) { if (c.id !== r.raum.z.master || r.welt) return; for (const l of r.leute.values()) l.pause = false; const t = runde(r); if (t) fehler(c, t); },
  rein(c, m, r) { r.leute.get(c.id).pause = false; rein(c, r); }, pause(c, m, r) { if (r.welt) { r.leute.get(c.id).pause = true; schiffAn(r, c.id, true); } },
  raus(c, m, r) { const id = c.id; c.r = null; vonBord(r, id); },
  s(c, m, r) { if (r.welt && SIGNALE.indexOf(m.was) >= 0) { const i = r.st.spieler.findIndex(p => p.id === c.id); if (i >= 0 && r.welt.schiffe[i].tot <= 0) r.welt.signal(i, m.was); } },
  e(c, m, r) { if (!r.welt || m.nr !== r.nr || !Array.isArray(m.l)) return; const i = r.st.spieler.findIndex(p => p.id === c.id); if (i < 0) return; const s = r.welt.schiffe[i]; if (s.bot) return; for (const e of m.l.slice(0, 10)) { if (!Array.isArray(e)) continue; const seq = Math.floor(zahl(e[0], 0, 1e9)); if (seq <= s.letzte) continue; s.letzte = seq; s.schlange.push({ seq, ruder: zahl(e[1], -1, 1), segel: Math.round(zahl(e[2], 0, 2)), feuer: Math.sign(zahl(e[3], -1, 1)), ziel: zahl(e[4], -.35, .35) }); } }
};
wss.on('connection', (c, q) => {
  c.ip = absender(q); c.r = null; c.id = 0; c.seit = Date.now(); c.lebt = true; c.eimer = 90; c.zeit = Date.now(); c.on('error', () => {}); c.on('pong', () => { c.lebt = true; });
  c.on('message', d => {
    const jetzt = Date.now(); c.eimer = Math.min(90, c.eimer + (jetzt - c.zeit) * .06); c.zeit = jetzt; if (--c.eimer < 0) return; /* hoechstens 60 Nachrichten je Sekunde */
    let m; try { m = JSON.parse(d); } catch (e) { return; } if (!m || typeof m !== 'object') return; c.lebt = true;
    if (m.a === 'p') return sende(c, '{"a":"p"}'); if (typeof m.a !== 'string' || !Object.prototype.hasOwnProperty.call(TUN, m.a)) return;
    const erst = m.a === 'neu' || m.a === 'bei' || m.a === 'wieder'; if (erst) { if (c.r) return; if (m.v !== STAND) return fehler(c, 'Es gibt eine neue Fassung. Bitte die Seite neu laden.', true); } else if (!c.r) return;
    try { TUN[m.a](c, m, c.r); } catch (e) { log('Fehler bei ' + m.a + ': ' + e.stack); }
  });
  c.on('close', () => { const r = c.r; if (!r) return; const l = r.leute.get(c.id); if (!l || l.c !== c) return; l.c = null; l.wegSeit = Date.now(); schiffAn(r, c.id, true); const p = r.raum.finde(c.id); if (p) p.weg = true; if (r.raum.z.master === c.id) { const n = r.raum.z.spieler.find(q => !q.weg); if (n) r.raum.z.master = n.id; } lobby(r); });
});

/* Ein Takt fuer alle Raeume, mit fester Schrittweite; ein Fehler beendet nur den betroffenen Raum */
let letzt = performance.now(), rest = 0;
const takt = setInterval(() => {
  const t = performance.now(); rest += (t - letzt) / 1000; letzt = t; if (rest > .25) { mess.spaet++; rest = .25; }
  while (rest >= R.TICK) { rest -= R.TICK; for (const r of raeume.values()) { if (!r.welt) continue; try { const w = r.welt; w.schritt(); r.n++; if (w.ende || r.n % 2 === 0) { const s = JSON.stringify({ a: 'w', nr: r.nr, p: packen(w.paket(), r.merk, r.voll || r.n % 60 === 0) }); r.voll = false; for (const l of r.leute.values()) if (l.c && !l.pause) { if (l.c.bufferedAmount > 400000) l.c.terminate(); else sende(l.c, s); } } if (w.ende) { r.welt = null; lobby(r); } } catch (e) { log('Runde abgebrochen: ' + e.stack); r.welt = null; for (const l of r.leute.values()) l.pause = true; lobby(r); alle(r, { a: 'fehler', t: 'Die Runde wurde wegen eines Fehlers beendet.' }); } } }
  const d = performance.now() - t; mess.schritte++; mess.ms += d; if (d > mess.max) mess.max = d;
}, 1000 / 60);
const pflege = setInterval(() => {
  const j = Date.now(); for (const [ip, f] of falsch) if (j - f.seit > FENSTER) falsch.delete(ip);
  for (const c of wss.clients) { if (!c.lebt) { c.terminate(); continue; } if (!c.r && j - c.seit > 20000) { c.close(4003, 'ohne Platz'); continue; } c.lebt = false; try { c.ping(); } catch (e) { /* zu */ } }
  for (const r of [...raeume.values()]) { for (const [id, l] of [...r.leute]) if (l.wegSeit && j - l.wegSeit > FRIST) vonBord(r, id); if (!r.welt && j - r.zuletzt > (r.leute.size < 2 ? ALLEIN_MS : LEER_MS) && raeume.has(r.raum.z.code)) { alle(r, { a: 'fehler', t: 'Die Lobby wurde geschlossen, weil länger nichts passiert ist.', ende: true }); for (const l of r.leute.values()) if (l.c) l.c.r = null; raeume.delete(r.raum.z.code); } }
}, +(U.PFLEGE || 15000));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { clearInterval(takt); clearInterval(pflege); for (const c of wss.clients) c.close(1012, 'Neustart'); srv.close(() => process.exit(0)); setTimeout(() => process.exit(0), 1500); });
srv.listen(PORT, HOST, () => log('Kanonenbucht laeuft auf ' + HOST + ':' + PORT));

/* Handballschule – Spielprogramm fuer das Direktspiel mit Code. Haelt alle Spiele nur im Arbeitsspeicher, schreibt nichts auf die Platte.
   Die Spielregeln, Pausen und Fristen stehen in js/raum.js (dieselbe Datei wie in der Demo). Start: node server/spielserver.js, siehe SERVER.md */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), krypto = require('crypto');
const { WebSocketServer } = require('./ws'), Q = require('../js/raum.js');
const U = process.env, PORT = +(U.PORT || 8791), HOST = U.HOST || '127.0.0.1', HERKUNFT = (U.HERKUNFT || '').split(',').filter(Boolean), STATISCH = U.STATISCH === '1';
const STAND = 1, MAX_SPIELE = +(U.MAX_SPIELE || 8), MAX_VERB = MAX_SPIELE * 2 + 12, JE_IP = +(U.JE_IP || MAX_VERB - 4), FALSCH_IP = +(U.FALSCH_IP || 40), FALSCH_ALLE = +(U.FALSCH_ALLE || 120), STILL = +(U.STILL || 6000), LOBBY_MS = +(U.LOBBY_MS || 15 * 60 * 1000);
const raeume = new Map(), zufall = () => krypto.randomInt(0, 1 << 30) / (1 << 30), log = t => console.log(new Date().toISOString(), t), mess = { schritte: 0, ms: 0, max: 0, bytes: 0 };
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };

/* Absender: Caddy haengt die echte Adresse als letzten Eintrag an X-Forwarded-For. IPv6 zaehlt je Anschluss (/64). */
function absender(q) { const x = String(q.headers['x-forwarded-for'] || '').split(',').pop().trim() || q.socket.remoteAddress || '?', v4 = x.replace(/^::ffff:/i, ''); if (v4.indexOf(':') < 0) return v4; const [a, b] = v4.split('::'), l = a ? a.split(':') : []; if (b !== undefined) { const r = b ? b.split(':').length : 0; while (l.length < 8 - r) l.push('0'); } return l.slice(0, 4).map(t => parseInt(t, 16).toString(16)).join(':'); }
/* Gemeinsame Bremse gegen Code-Raten: gilt ueber alle Verbindungen, je Anschluss und insgesamt */
const FENSTER = 10 * 60 * 1000, falsch = new Map(); let falschAlle = 0, falschSeit = Date.now();
function gebremst(ip) { const j = Date.now(), f = falsch.get(ip); if (j - falschSeit > FENSTER) { falschSeit = j; falschAlle = 0; } if (f && j - f.seit > FENSTER) falsch.delete(ip); return falschAlle >= FALSCH_ALLE || (falsch.get(ip) || { n: 0 }).n >= FALSCH_IP; }
function danebengetippt(ip) { const f = falsch.get(ip) || { n: 0, seit: Date.now() }; f.n++; falsch.set(ip, f); falschAlle++; }

const srv = http.createServer((q, a) => {
  const p = q.url.split('?')[0];
  if (p.endsWith('/gesund')) { const l = [...raeume.values()]; a.writeHead(200, { 'content-type': 'application/json' }); a.end(JSON.stringify({ ok: true, stand: STAND, spiele: raeume.size, laufend: l.filter(r => r.R.stand === 'spiel').length, plaetze: MAX_SPIELE, falscheCodes: falschAlle, verbindungen: wss.clients.size, schrittMs: +(mess.ms / Math.max(1, mess.schritte)).toFixed(3), maxMs: +mess.max.toFixed(1), mb: Math.round(process.memoryUsage().rss / 1048576) })); return; }
  if (STATISCH && q.method === 'GET') { /* nur zum Testen: Spielseite gleich mit ausliefern */
    let rel; try { rel = path.normalize(decodeURIComponent(p.replace(/^.*\/handballschule/, '')) || '/').replace(/^[/\\]+/, '') || 'index.html'; } catch (e) { rel = '-'; } const w = path.resolve(__dirname, '..'), f = path.join(w, rel);
    if (/^(index\.html|js\/[\w-]+\.js|vendor\/[\w.-]+)$/.test(rel.replace(/\\/g, '/')) && fs.existsSync(f)) { a.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(a); return; }
  }
  a.writeHead(404); a.end();
});
/* gepackt uebertragen: aufeinanderfolgende Zustaende aehneln sich stark, das spart rund drei Viertel der Leitung */
const wss = new WebSocketServer({ server: srv, maxPayload: 16384, perMessageDeflate: { threshold: 200, concurrencyLimit: 4, zlibDeflateOptions: { level: 4, memLevel: 7 }, serverMaxWindowBits: 13, clientMaxWindowBits: 12 }, verifyClient: i => (!HERKUNFT.length || HERKUNFT.indexOf(i.origin) >= 0) && wss.clients.size < MAX_VERB && [...wss.clients].filter(c => c.ip === absender(i.req)).length < JE_IP });
const sende = (c, m) => { if (!c || c.readyState !== 1) return; if (c.bufferedAmount > 400000) return c.terminate(); c.send(JSON.stringify(m)); }, fehler = (c, t) => sende(c, { a: 'fehler', t });

/* ---------- Raeume ---------- */
function raumNeu() { let code; do code = Q.code(zufall); while (raeume.has(code)); const r = { code, c: [null, null], g: [null, null], zuletzt: [0, 0], ruhig: Date.now() }; r.R = Q.Raum({ code, zufall, sende: (t, m) => sende(r.c[t], m), frei: t => { if (r.c[t]) r.c[t].r = null; r.c[t] = r.g[t] = null; }, umzug: () => { r.c[0] = r.c[1]; r.g[0] = r.g[1]; r.zuletzt[0] = r.zuletzt[1]; r.c[1] = r.g[1] = null; } }); raeume.set(code, r); return r; }
const platz = c => c.r ? c.r.c.indexOf(c) : -1, zu = r => { if (r.R.leer()) raeume.delete(r.code); };
function setzen(c, r, t, g) { const alt = r.c[t]; if (alt && alt !== c) { alt.r = null; alt.close(4001, 'ersetzt'); } r.c[t] = c; r.g[t] = g; r.zuletzt[t] = Date.now(); c.r = r; }
/* erste Nachricht: eroeffnen, beitreten oder zurueckkommen. g = zufaellige Kennung des Fensters, nur dem Server bekannt */
function hallo(c, m) {
  if (m.v !== STAND) return fehler(c, 'Es gibt eine neue Fassung. Bitte die Seite neu laden.'); if (typeof m.g !== 'string' || !/^[0-9a-f]{24}$/.test(m.g)) return fehler(c, 'Bitte die Seite neu laden.');
  if (c.r) { const t = platz(c); c.r.zuletzt[t] = Date.now(); return c.r.R.da(t); }
  for (const r of [...raeume.values()]) { const t = r.g.indexOf(m.g); if (t < 0) continue; if (m.neu ? r.neu === m.neu : m.code === r.code) { setzen(c, r, t, m.g); sende(c, { a: 'code', code: r.code }); return r.R.da(t); } r.R.raus(t); zu(r); }
  if (m.neu) { if (raeume.size >= MAX_SPIELE) return fehler(c, 'Gerade laufen schon ' + MAX_SPIELE + ' Spiele, mehr schafft die Leitung nicht. Bitte später noch einmal versuchen.'); const r = raumNeu(); r.neu = String(m.neu).slice(0, 24); setzen(c, r, 0, m.g); sende(c, { a: 'code', code: r.code }); r.R.dazu(m.p); return; }
  if (gebremst(c.ip)) return fehler(c, 'Zu viele falsche Codes. Bitte in 10 Minuten noch einmal versuchen.'); const r = Q.codeOk(m.code) && raeume.get(m.code); if (!r) { danebengetippt(c.ip); return fehler(c, m.zurueck ? 'Das Spiel ist schon zu Ende.' : 'Zu diesem Code gibt es kein Spiel.'); }
  if (r.R.plaetze[0] && r.R.plaetze[1] || r.R.stand === 'spiel') return fehler(c, 'In diesem Spiel sind schon zwei Teams.'); const t = r.R.plaetze[0] ? 1 : 0; setzen(c, r, t, m.g); sende(c, { a: 'code', code: r.code }); r.R.dazu(m.p);
}
wss.on('connection', (c, q) => {
  c.ip = absender(q); c.r = null; c.seit = Date.now(); c.lebt = true; c.eimer = 120; c.zeit = Date.now(); c.on('error', () => {}); c.on('pong', () => { c.lebt = true; });
  c.on('message', d => {
    const jetzt = Date.now(); c.eimer = Math.min(120, c.eimer + (jetzt - c.zeit) * .06); c.zeit = jetzt; if (--c.eimer < 0) return; /* hoechstens 60 Nachrichten je Sekunde */
    let m; try { m = JSON.parse(d); } catch (e) { return; } if (!m || typeof m !== 'object' || typeof m.a !== 'string') return; c.lebt = true;
    try {
      if (m.a === 'hallo') return hallo(c, m); const r = c.r; if (!r) { if (m.a === 'p') fehler(c, 'Das Spiel gibt es nicht mehr.'); return; } const t = platz(c); if (t < 0) return;
      if (m.a === 'raus') { r.R.raus(t); return zu(r); } if (m.a === 'weg') return r.R.weg(t); r.zuletzt[t] = jetzt; if (r.R.plaetze[t] && !r.R.plaetze[t].da) r.R.da(t);
      if (m.a === 'p') return sende(c, { a: 'p' }); if (m.a === 'bot' || m.a === 'botweg') return; if (m.a !== 'e') r.ruhig = jetzt; r.R.nachricht(t, m);
    } catch (e) { log('Fehler bei ' + String(m.a).slice(0, 12) + ': ' + e.stack); }
  });
  c.on('close', () => { const r = c.r, t = platz(c); c.r = null; if (t < 0) return; r.c[t] = null; try { r.R.weg(t); } catch (e) { log(e.stack); } });
});

/* Ein Takt fuer alle Spiele; ein Fehler beendet nur das betroffene Spiel */
let letzt = performance.now(); const takt = setInterval(() => {
  const t = performance.now(), dt = (t - letzt) / 1000, j = Date.now(); letzt = t;
  for (const r of [...raeume.values()]) { try { r.R.takt(dt); const spiel = r.R.stand === 'spiel', still = spiel ? STILL : 90000; if (spiel) r.ruhig = j; for (const k of [0, 1]) { const p = r.R.plaetze[k]; if (p && p.da && j - r.zuletzt[k] > still) r.R.weg(k); } if (j - r.ruhig > LOBBY_MS) { for (const c of r.c) { fehler(c, 'Die Lobby wurde geschlossen, weil länger nichts passiert ist.'); if (c) c.r = null; } raeume.delete(r.code); } else zu(r); } catch (e) { log('Spiel abgebrochen: ' + e.stack); for (const c of r.c) { fehler(c, 'Das Spiel wurde wegen eines Fehlers beendet.'); if (c) c.r = null; } raeume.delete(r.code); } }
  const d = performance.now() - t; mess.schritte++; mess.ms += d; if (d > mess.max) mess.max = d;
}, 1000 / 60);
const pflege = setInterval(() => { const j = Date.now(); for (const [ip, f] of falsch) if (j - f.seit > FENSTER) falsch.delete(ip); for (const c of wss.clients) { if (!c.lebt) { c.terminate(); continue; } if (!c.r && j - c.seit > 20000) { c.close(4003, 'ohne Platz'); continue; } c.lebt = false; try { c.ping(); } catch (e) { /* zu */ } } }, +(U.PFLEGE || 15000));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { clearInterval(takt); clearInterval(pflege); for (const c of wss.clients) c.close(1012, 'Neustart'); srv.close(() => process.exit(0)); setTimeout(() => process.exit(0), 1500); });
srv.listen(PORT, HOST, () => log('Handballschule laeuft auf ' + HOST + ':' + PORT));

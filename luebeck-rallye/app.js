(async () => {
const $ = i => document.getElementById(i), K = Inhalt.kapitel, N = K.length, app = $('app');
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
if (window.Lehrkram?.kopf) try { Lehrkram.kopf($('kopf'), { tool: 'luebeck-rallye', titel: 'Lübeck-Rallye', welt: 'schule', ohneAnmelden: true, ohneModus: true }); } catch (e) { /* die Rallye läuft auch ohne Kopfzeile */ }

/* Spielstand: k[i] = {q:{ok,p,n,h}, b:{…}, x}, quiz[i] = Antwort, ende = Wahl */
const leer = () => ({ v: 1, intro: 0, seite: 0, k: {}, quiz: {}, ende: null });
let S = await Speicher.laden('stand', 'team');
if (!S || S.v !== 1 || typeof S.k !== 'object') S = leer();
let T = {}, frisch = -1, uhr;
const sichern = () => Speicher.speichern('stand', 'team', S);
const D = i => S.k[i] || (S.k[i] = {});
const fertig = i => !!S.k[i]?.q?.ok;
const dran = () => { const i = K.findIndex((_, j) => !fertig(j)); return i < 0 ? N : i; };
const offen = i => i <= dran();
const pfennige = () => K.reduce((a, _, i) => a + (S.k[i]?.q?.p || 0) + (S.k[i]?.b?.p || 0) + (S.k[i]?.x ? 2 : 0), 0) + Inhalt.quiz.reduce((a, q, i) => a + (S.quiz[i] === q[2] ? 1 : 0), 0);
const MAX = N * 8 + Inhalt.quiz.length;
const geld = p => { const s = Math.floor(p / 12), r = p % 12; return [s ? s + (s == 1 ? ' Schilling' : ' Schillinge') : '', r || !s ? r + (r == 1 ? ' Pfennig' : ' Pfennige') : ''].filter(Boolean).join(' und '); };
const norm = s => s.toUpperCase().replace(/Ä/g, 'AE').replace(/Ö/g, 'OE').replace(/Ü/g, 'UE').replace(/[^A-Z]/g, '');
const schieb = (s, n) => s.replace(/[A-Z]/g, c => String.fromCharCode((c.charCodeAt(0) - 65 + n + 52) % 26 + 65));
const misch = (n, k) => [...Array(n).keys()].map(i => [(i * 7 + k * 3 + 5) % 11, i]).sort((a, b) => a[0] - b[0]).map(a => a[1]);
const ab = t => `<p>${t}</p>`;
const gespeichert = () => `<p class="klein kursiv">${Speicher.geht() ? 'Euer Fortschritt wird auf diesem Gerät gespeichert.' : 'Achtung: Hier kann der Browser nichts speichern. Öffnet die Seite am besten in einem normalen Fenster, nicht im privaten Modus.'}</p>`;
const raus = () => K.map((k, i) => fertig(i) ? k.raus : undefined).filter(x => x !== undefined);
const schiffe = neu => { const r = raus(), u = 7 - r.length; return `<section class="meer"><div class="w"><h2>${u == 7 ? 'Sieben Schiffe am Kai' : u == 1 ? 'Nur noch ein Schiff' : 'Noch ' + ['', '', 'zwei', 'drei', 'vier', 'fünf', 'sechs'][u] + ' Schiffe am Kai'}</h2><p style="margin-top:8px">${u == 1 ? 'Das muss es sein!' : 'Eines davon ist das richtige. In jedem Kapitel scheidet eines aus.'}</p><div class="ships">${Inhalt.schiffe.map((n, i) => `<div class="ship${r.includes(i) ? ' out' : ''}${i === neu ? ' neu' : ''}">${Bilder.schiff(i)}<span>${n}</span></div>`).join('')}</div></div></section>`; };
const merk = streich => `<div class="merk">${Inhalt.merksatz.map((m, i) => `<p class="${streich && fertig(i) ? 'ab' : ''}">${m}</p>`).join('')}</div>`;

function start() {
  const d = dran(), st = K.map((_, i) => fertig(i) ? 2 : S.intro && i == d ? 1 : 0), p = pfennige();
  const ziel = !S.intro ? ['#intro', S.seite ? 'Geschichte weiterlesen' : 'Die Geschichte beginnt'] : d < N ? ['#kapitel-' + (d + 1), d ? 'Weiter: ' + K[d].ort : 'Zum ersten Kapitel'] : ['#ende', 'Zum Ende der Geschichte'];
  return `<div class="titel"><div class="h"><div class="t"><h1>Clawes und die sieben Schiffe</h1><p>Lübeck, im Jahr 1480. Ein Brief, ein Tintenfleck und nur Zeit bis zum Abendläuten.</p></div>
<div class="map">${Bilder.karte(K.map(k => k.ort), st)}</div>
<div class="was"><p class="kursiv" id="sag" role="status">${!S.intro ? 'Lest zuerst, wie Clawes nach Lübeck kam. Das dauert etwa sieben Minuten und geht gut schon zu Hause.' : d < N ? 'Das leuchtende Siegel ist als Nächstes dran.' : 'Alle Siegel sind gebrochen!'}</p>
<a class="btn haupt" href="${ziel[0]}">${ziel[1]}</a>${S.intro ? `<div class="reihe"><a class="btn" href="#buch">Kaufmannsbuch</a><a class="btn" href="#intro">Vorgeschichte</a></div>` : ''}
${p ? `<p style="margin-top:12px"><b>Eure Geldkatze: ${geld(p)}</b></p>` : ''}${gespeichert()}</div></div></div>${schiffe()}`;
}

function intro() {
  const I = Inhalt.intro, i = Math.min(S.seite || 0, I.length - 1), s = I[i];
  return `<article class="w lesen"><div class="balken" role="img" aria-label="Seite ${i + 1} von ${I.length}">${I.map((_, j) => `<i class="${j <= i ? 'an' : ''}"></i>`).join('')}</div>
<div class="pic">${Bilder.szene(s.b, s.t)}</div><h2>${s.t}</h2><p class="kursiv" style="margin-top:6px">Wie alles begann, Teil ${i + 1} von ${I.length}</p>
${s.x.map((x, j) => x == '„MERKSATZ“' ? merk() : `<p${j ? '' : ' class="cap"'}>${x}</p>`).join('')}
<div class="reihe">${i ? '<button data-seite="-1">Zurück</button>' : '<a class="btn" href="#start">Zur Karte</a>'}<button class="haupt" data-seite="1">${i < I.length - 1 ? 'Weiterlesen' : 'Los geht es am Holstentor'}</button></div></article>`;
}

/* Aufgaben */
const WERT = ['0 Pfennige', '1 Pfennig', '2 Pfennige', '3 Pfennige'];
const loesung = q => q.k == 'c' ? q.o[q.a] : q.k == 'o' ? q.i.join(' → ') : q.k == 's' ? q.i.map(x => x[0] + ': ' + q.c[x[1]]).join(', ') : q.k == 'z' ? q.p : q.k == 'm' ? 'Der Stab mit zwei Strichen und dem Haken nach rechts' : q.k == 'n' ? q.a : q.z;
function aufgabe(i, w, titel) {
  const q = K[i][w], d = D(i)[w] || {}, id = 'f' + i + w, t = T[id] || (T[id] = { o: [], s: {}, z: 0, v: '', m: '' });
  const kopf = `<h3>${titel}</h3><p>${q.q}</p>`;
  if (d.ok) return `<div class="q">${kopf}<p class="ok">${loesung(q)} (${WERT[d.p]})</p>${q.w ? ab(q.w) : ''}</div>`;
  const a = (x, l, c = '') => `<button data-a="${x}" data-w="${w}" class="${c}">${l}</button>`;
  let h = kopf;
  if (q.k == 'c') h += `<div class="o">${q.o.map((o, j) => a('c' + j, o)).join('')}</div>`;
  if (q.k == 'o') h += `<div class="o">${misch(q.i.length, i).map(j => { const p = t.o.indexOf(j); return a('o' + j, (p > -1 ? p + 1 + '. ' : '') + q.i[j], p > -1 ? 'an' : ''); }).join('')}</div>`;
  if (q.k == 's') h += `<div class="zu${q.c.length > 2 ? ' viel' : ''}">${q.i.map((x, j) => `<b>${x[0]}</b><div>${q.c.map((c, m) => a('s' + j + '_' + m, c, t.s[j] === m ? 'an' : '')).join('')}</div>`).join('')}</div>`;
  if (q.k == 'z') h += `<div class="geheim" aria-live="polite">${schieb(q.p, q.d - t.z)}</div><div class="reihe">${a('z-1', 'Zurück schieben')}${a('z1', 'Weiter schieben')}</div>`;
  if (q.k == 'm') h += `<div class="wachs">${Bilder.marke(0, 1)}</div><div class="marken">${[2, 1, 0, 3].map((m, j) => `<button data-a="m${m}" data-w="${w}" aria-label="Fass ${j + 1}">${Bilder.marke(m)}</button>`).join('')}</div>`;
  if (q.k == 'n' || q.k == 't') h += `<label class="klein" for="${id}">Eure Antwort</label><br><input id="${id}" data-in="${id}" ${q.k == 'n' ? 'inputmode="numeric"' : ''} autocomplete="off" value="${esc(t.v)}">`;
  return `<div class="q">${h}<div class="reihe">${'cm'.includes(q.k) ? '' : a('go', q.k == 'z' ? 'Das ist es' : 'Prüfen', 'haupt')}${d.h ? '' : a('h', 'Tipp (kostet 1 Pfennig)')}${(d.n || 0) > 1 || d.h ? a('l', 'Auflösen') : ''}</div><p class="msg" role="status">${d.h ? 'Tipp: ' + q.h + ' ' : ''}${t.m}</p></div>`;
}
function tun(i, w, x) {
  const q = K[i][w], d = D(i)[w] || (D(i)[w] = {}), t = T['f' + i + w], war = fertig(i); t.m = '';
  const pr = ok => { if (ok) { d.ok = 1; d.p = Math.max(1, 3 - (d.n || 0) - (d.h || 0)); } else { d.n = (d.n || 0) + 1; t.m = 'Noch nicht. Versucht es noch einmal.'; } };
  if (x == 'h') d.h = 1;
  else if (x == 'l') { d.ok = 1; d.p = 0; }
  else if (x[0] == 'c') pr(+x.slice(1) === q.a);
  else if (x[0] == 'm') pr(x == 'm0');
  else if (x[0] == 'o') { const j = +x.slice(1), p = t.o.indexOf(j); p > -1 ? t.o.splice(p) : t.o.push(j); }
  else if (x[0] == 's') { const [a, b] = x.slice(1).split('_'); t.s[a] = +b; }
  else if (x[0] == 'z') t.z = (t.z + +x.slice(1) + 26) % 26;
  else if (x == 'go') {
    if (q.k == 'o') { if (t.o.length < q.i.length) t.m = 'Tippt erst alle Sätze an.'; else { pr(t.o.every((v, j) => v == j)); t.o = []; } }
    if (q.k == 's') { if (q.i.some((_, j) => t.s[j] === undefined)) t.m = 'Da fehlt noch etwas.'; else pr(q.i.every((y, j) => t.s[j] === y[1])); }
    if (q.k == 'z') pr(t.z == q.d);
    if (q.k == 'n' || q.k == 't') { if (!t.v.trim()) t.m = 'Schreibt erst eine Antwort hinein.'; else pr(q.k == 'n' ? +t.v.replace(/[.\s]/g, '') === q.a : q.a.some(y => norm(y) == norm(t.v))); }
  }
  sichern();
  if (!war && fertig(i)) frisch = i;
  zeig();
  if (!war && fertig(i)) $('nach')?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}
const echt = e => `<div class="echt q"><h3>Echt oder erfunden?</h3><p>Ratet erst, tippt dann.</p>${e.map(x => `<button data-echt="${x[1] ? 'echt' : 'erfunden'}"><span>${x[0]}</span><em>?</em></button>`).join('')}</div>`;
const wissen = l => `<div class="wissen">${l.map(x => `<div><h4>${x[0]}</h4><p>${x[1]}</p></div>`).join('')}</div>`;

function kapitel(i) {
  const k = K[i], d = D(i), f = fertig(i), R = ['liest vor', 'ist Spürnase und sucht', 'ist Kapitän und entscheidet'], rolle = ['Jüngstes Kind', 'Mittleres Kind', 'Ältestes Kind'];
  return `<article class="w lesen"><div class="pic${k.bild == 'tor' ? ' hoch' : ''}">${Bilder.szene(k.bild, 'Holzschnitt zum Kapitel ' + k.t)}</div>
<h2>${k.t}</h2><p class="kursiv" style="margin-top:6px">Kapitel ${i + 1}, ${k.ort}</p>
<p>${k.weg}</p><p><a class="btn" href="https://www.google.com/maps/dir/?api=1&amp;travelmode=walking&amp;destination=${encodeURIComponent(k.karte)}" target="_blank" rel="noopener noreferrer">Weg in Google Maps öffnen</a></p>
<p class="klein">${rolle.map((r, j) => `<b>${r}</b> ${R[(j + i) % 3]}`).join(', ')}.</p>
${k.x.map((x, j) => `<p${!j && !x.startsWith('„') ? ' class="cap"' : ''}>${x}</p>`).join('')}
${i == N - 1 && !f ? schiffe() : ''}
${aufgabe(i, 'q', ['Die Frage des Wächters', 'Das Zeichen', 'Geskes Rechnung', 'Die alte Sage', 'Die geheime Zeile', 'Der Kochtopf', 'Der Name'][i])}
${f ? `<div id="nach" style="padding-top:12px">${k.nach.map(ab).join('')}</div></article>${k.raus === undefined ? '' : schiffe(frisch == i ? k.raus : -1)}<article class="w lesen">
<h3>Aus dem Kaufmannsbuch</h3>${wissen(k.w)}${echt(k.e)}${aufgabe(i, 'b', 'Profifrage')}
<div class="q"><h3>Mission für alle</h3><p>${k.m}</p><div class="reihe">${k.s && !d.x ? `<button data-uhr="${k.s}">Sanduhr starten (${k.s} Sekunden)</button>` : ''}<button data-x class="${d.x ? 'an' : 'haupt'}">${d.x ? 'Geschafft, 2 Pfennige' : 'Mission geschafft'}</button></div></div>
<div class="q reihe"><a class="btn haupt" href="${i + 1 < N ? '#kapitel-' + (i + 2) : '#ende'}">${i + 1 < N ? 'Weiter: ' + K[i + 1].ort : 'Wie geht es aus?'}</a>` : `<p class="klein kursiv">Löst das Rätsel, dann geht die Geschichte weiter.</p><div class="reihe">`}<a class="btn" href="#start">Zur Karte</a></div></article>`;
}

function buch() {
  const l = K.flatMap((k, i) => fertig(i) ? [[k.ort, k.w]] : []);
  return `<div class="dunkel"><div class="w"><h2>Kaufmannsbuch</h2><p style="margin-top:8px">Hier sammelt ihr alles, was Clawes und ihr unterwegs erfahrt.</p><a class="btn" href="#start">Zur Karte</a></div></div>
<div class="w buch"><div><h3>Die Welt der Hanse</h3><div class="pic">${Bilder.see()}</div><p class="klein">Seewege vereinfacht gezeichnet.</p></div><div class="wissen"><div><h4>Die Hanse</h4><p>Ein Bund von Kaufleuten und Städten. Zusammen waren sie stark genug, um mit Königen zu verhandeln.</p></div><div><h4>Die vier Kontore</h4><p>Bergen: Stockfisch. Brügge: feine Tuche und Gewürze. London: Wolle und Stoffe. Nowgorod: Pelze und Wachs.</p></div></div></div>
<div class="w">${S.intro ? '<h3>Die sechs Sätze</h3>' + merk(1) : ''}${l.length ? l.map(x => `<h3 style="margin-top:28px">${x[0]}</h3>${wissen(x[1])}`).join('') : '<p class="kursiv">Die übrigen Seiten sind noch leer. Löst das erste Rätsel.</p>'}</div>`;
}

function ende() {
  const w = S.ende, Q = Inhalt.quiz, alle = Q.every((_, i) => S.quiz[i] !== undefined), p = pfennige(), a = p / MAX;
  return `<article class="w lesen"><div class="pic">${Bilder.szene('hafen', 'Clawes, Geske und der Schiffer am Hafen')}</div><h2>Was wird aus Clawes?</h2><p style="margin-top:8px">Das entscheidet ihr, gemeinsam.</p>
<div class="reihe">${Inhalt.enden.map((e, i) => `<button data-ende="${i}" class="${w === i ? 'an' : ''}">${e[0]}</button>`).join('')}</div>${w === null ? '' : ab(Inhalt.enden[w][1]) + '<p class="kursiv">Lest ruhig auch die anderen beiden Enden.</p>'}
${w === null ? '' : `<div class="q"><h3>Was habt ihr behalten?</h3><p>Sieben Fragen, jede bringt einen Pfennig.</p>${Q.map((q, i) => { const g = S.quiz[i]; return `<p style="margin-top:20px"><b>${q[0]}</b></p>` + (g === undefined ? `<div class="o">${q[1].map((o, j) => `<button data-quiz="${i}_${j}">${o}</button>`).join('')}</div>` : `<p class="ok">${g === q[2] ? 'Richtig: ' : 'Leider nein. Es ist: '}${q[1][q[2]]}</p>`); }).join('')}</div>`}
${alle && w !== null ? `<div class="q"></div><div class="urkunde">${Bilder.schiff(6)}<h2>Geschafft!</h2><p>Ihr habt den Brief zugestellt, bevor die Tore schlossen.</p><p><b>Eure Geldkatze: ${geld(p)}</b><br>Möglich waren ${geld(MAX)}.</p><h3>${a > .8 ? 'Ihr seid Kaufleute der Hanse' : a > .5 ? 'Ihr seid Gesellen der Hanse' : 'Ihr seid mutige Schiffsjungen und Schiffsmädchen'}</h3></div>` : ''}
<div class="reihe"><a class="btn" href="#start">Zur Karte</a><a class="btn" href="#buch">Kaufmannsbuch</a></div></article>`;
}

const eltern = () => `<article class="w lesen"><h2>Für Erwachsene</h2><p style="margin-top:8px">Die Rallye hat sieben Stationen, ist gut einen Kilometer lang und dauert mit Rätseln etwa 1,5 bis 2 Stunden. Die Vorgeschichte (etwa sieben Minuten) lest ihr am besten vorher. Alle Stationen funktionieren von außen und kosten nichts.</p>
<h3>Gut zu wissen</h3><dl>
<dt>Spielstand</dt><dd>Er liegt nur auf diesem Gerät, in diesem Browser. Bleibt deshalb bei einem Handy und einem Browser. Im privaten Fenster geht er verloren. Es werden keine Namen und keine Daten an den Server übertragen.</dd>
<dt>Ohne Netz</dt><dd>Öffnet die Seite einmal mit WLAN. Danach läuft sie auch ohne Empfang, nur Google Maps braucht Netz.</dd>
<dt>Marienkirche</dt><dd>Das Kirchenschiff ist seit November 2026 für etwa ein Jahr gesperrt. Der kleine Teufel sitzt draußen und ist immer erreichbar.</dd>
<dt>Gänge und Höfe</dt><dd>Dort wohnen Menschen. Bitte leise sein und nur offene Durchgänge benutzen.</dd>
<dt>Bei Regen und Kälte</dt><dd>Museum Holstentor (Erwachsene 9 €, unter 18 frei) und Marzipan-Salon bei Niederegger (kostenlos, Breite Straße 89) liegen am Weg. Zeiten bitte am Tag selbst prüfen. Bei Frost wird das Pflaster glatt.</dd>
<dt>Festgefahren?</dt><dd>Nach einem Tipp oder zwei Versuchen erscheint „Auflösen“. So bleibt niemand hängen.</dd></dl>
<h3 style="margin-top:28px">Was ist echt?</h3><p>Erfunden sind Clawes, Geske, Herr Dirick, die Schiffe samt Namen, der Brief und alle Gespräche. Der Name Clawes ist für Lübeck im Mittelalter belegt. Salzhandel, Kanal, Kontore, Münzen, Hospital, Gänge und Bauwerke sind historisch, für Kinder vereinfacht. Ob der Bäckergang 1480 schon so hieß, ist nicht gesichert. Die Teufelssage ist eine Sage. Die Karte ist frei gezeichnet und nicht maßstäblich. Stand der Angaben: Januar 2027.</p>
<h3 style="margin-top:28px">Von vorn beginnen</h3><p>Löscht den ganzen Spielstand auf diesem Gerät.</p><div class="reihe"><button id="weg">Spielstand löschen</button><a class="btn" href="#start">Zur Karte</a></div></article>`;

function zeig() {
  clearInterval(uhr);
  const h = location.hash.slice(1), m = /^kapitel-(\d+)$/.exec(h), i = m ? m[1] - 1 : -1;
  app.innerHTML = h == 'intro' ? intro() : h == 'buch' ? buch() : h == 'eltern' ? eltern() : h == 'ende' && dran() == N ? ende() : K[i] && S.intro && offen(i) ? kapitel(i) : start();
  document.title = (K[i] && S.intro && offen(i) ? K[i].ort + ' – ' : '') + 'Clawes und die sieben Schiffe';
}
const tippen = e => {
  const s = e.target.closest('.seal');
  if (s) { const i = +s.dataset.i; if (S.intro && offen(i)) location.hash = 'kapitel-' + (i + 1); else $('sag').textContent = S.intro ? K[i].ort + ': Dieses Siegel ist noch verschlossen.' : 'Lest zuerst die Vorgeschichte.'; return; }
  const b = e.target.closest('button'); if (!b) return;
  const i = (/^#kapitel-(\d+)$/.exec(location.hash) || [0, 0])[1] - 1, d = b.dataset;
  if (d.a) tun(i, d.w, d.a);
  else if (d.seite) { const n = (S.seite || 0) + +d.seite; if (n >= Inhalt.intro.length) { S.intro = 1; S.seite = 0; sichern(); location.hash = 'kapitel-1'; } else { S.seite = Math.max(0, n); sichern(); zeig(); scrollTo(0, 0); } }
  else if ('x' in d) { D(i).x = D(i).x ? 0 : 1; sichern(); zeig(); }
  else if (d.echt) b.lastElementChild.textContent = d.echt;
  else if (d.ende) { S.ende = +d.ende; sichern(); zeig(); }
  else if (d.quiz) { const [a, c] = d.quiz.split('_'); S.quiz[a] = +c; sichern(); zeig(); }
  else if (d.uhr) { clearInterval(uhr); const z = Date.now() + d.uhr * 1000, f = () => { const r = Math.ceil((z - Date.now()) / 1000); b.textContent = r > 0 ? 'Noch ' + r + ' Sekunden' : 'Zeit um! Noch einmal?'; if (r <= 0) clearInterval(uhr); }; f(); uhr = setInterval(f, 250); }
  else if (b.id == 'weg') { if (!d.ja) { d.ja = 1; b.textContent = 'Wirklich alles löschen'; } else { S = leer(); T = {}; Speicher.loeschen('stand', 'team'); location.hash = 'start'; } }
};
app.addEventListener('click', tippen);
app.addEventListener('keydown', e => { if (e.target.closest('.seal') && (e.key == 'Enter' || e.key == ' ')) { e.preventDefault(); tippen(e); } else if (e.key == 'Enter' && e.target.dataset.in) e.target.closest('.q').querySelector('[data-a=go]').click(); });
app.addEventListener('input', e => { const i = e.target.dataset.in; if (i) T[i].v = e.target.value; });
addEventListener('hashchange', () => { frisch = -1; zeig(); scrollTo(0, 0); });
document.body.insertAdjacentHTML('afterbegin', Bilder.defs);
zeig();
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
})();

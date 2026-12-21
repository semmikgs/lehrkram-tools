/* =========================================================
   trainerwerk – Vereinsdaten (Name, Mannschaft, Logo, Farbe, Links, Module)
   Jede Trainerin und jeder Trainer richtet das unter /einrichtung/ selbst ein.
   Gespeichert als Dokument "verein" über shared/speicher.js (vor dieser Datei laden).

   In den Seiten:
     <span data-verein="name">     Vereinsname          <span data-verein="zeile">  Name · Mannschaft
     <span data-verein="kurz">     Kurzname             <span data-verein="mannschaft">
     <img data-verein-logo>        Logo                 <a data-verein-link="spiele"> Link aus den Einstellungen
     [data-modul="kader"]          wird ausgeblendet, wenn das Modul abgeschaltet ist
     Farben: Lehrkram.layout (--lk-haupt, --lk-text, … hell/dunkel); --red usw. der Seiten zeigen darauf
   ========================================================= */
(function () {
  'use strict';
  const BASIS = new URL('../', document.currentScript.src).href;   // Ordner von trainerwerk
  const BASIS_PFAD = new URL(BASIS).pathname;                         // /handball/trainerwerk/
  const url = (p) => (!p ? '' : /^(data:|blob:|https?:|\/)/.test(p) ? p : BASIS + p);

  /* Verein aus dem lehrkram-Konto (sql/008, Lehrkram.verein()): liefert bei Mitgliedern Name, Kurzname,
     Farben und Logo. Im Dokument "verein" bleiben dann nur Mannschaft, nuLiga, Module und Links.
     Ohne Anmeldung bzw. ohne Verein bleibt alles wie bisher lokal. */
  let kv = null;
  const angemeldet = () => !!(window.Lehrkram && Lehrkram.angemeldet() && !(window.Cloud && Cloud.user && Cloud.user() && Cloud.user().lokal));
  const istMtv = () => !!(kv && kv.kennung === 'mtv');
  const KONTO_FELDER = ['name', 'kurz', 'farbe', 'logo'];

  /* Tools auf lehrkram.de mit fester Adresse – müssen nicht eingetragen werden. */
  const FEST = { planung: '/handball/djugend/UI_Modul_Browser_STANDALONE.html', taktik: '/handball/djugend/Taktikboard.html' };
  /* Anwesenheit und Abrechnung brauchen ein Konto: MTV-Mitglieder bekommen die MTV-Versionen, alle anderen die
     neutralen Versionen – solange es die noch nicht gibt (leer), bleibt die Kachel ausgeblendet. */
  const MTV_ADR = { anwesenheit: '/handball/anwesenheit/trainer.html', abrechnung: '/handball/abrechnung/' };
  const NEUTRAL_ADR = { anwesenheit: '/handball/anwesenheit/trainer.html', abrechnung: '/handball/abrechnung-verein/' };   // Anwesenheit: gleiche Adresse, Abrechnung: eigene neutrale Version
  const KONTO_MODULE = Object.keys(MTV_ADR);
  const adresse = (m) => FEST[m] || (KONTO_MODULE.includes(m) ? (!angemeldet() ? '' : istMtv() ? MTV_ADR[m] : NEUTRAL_ADR[m]) : '');
  const LINK_MODULE = ['advent'];       // erscheinen nur, wenn unter „Erweitert“ eine Adresse steht
  const MODULE_INFO = {
    kader: 'Spieler (nur Alias oder Nummer), Aufstellungen, Wechselplan, Bewertungen und Spielberichte.',
    wurf: 'Wurfgeschwindigkeit mit der iPad-Kamera messen, Bestenliste je Spieler.',
    technik: 'Sprungwurf filmen und Schritt für Schritt auswerten, Entwicklung je Spieler.',
    heimtraining: 'Übungskarten für zu Hause – per Link an Spieler und Eltern, ohne Konto.',
    planung: 'Trainingseinheiten aus dem Modul-Browser zusammenstellen.',
    taktik: 'Taktikboard für Spielzüge, Aufstellungen und Laufwege.',
    anwesenheit: 'Wer kommt zum Training? Zu- und Absagen, im Cockpit erscheint das nächste Training (braucht ein Konto).',
    abrechnung: 'Übungsleiter-Abrechnung (braucht ein Konto; MTV-Mitglieder: MTV-Formular, sonst Abrechnung eures Vereins).',
    advent: 'Adventskalender für die Mannschaft (Adresse unter „Erweitert“).',
    todo: 'Merkliste „Fürs Training“ im Cockpit.'
  };
  const MODULE = {
    kader: 'Kader & Bewertung', wurf: 'Wurfmessung', technik: 'Wurftechnik', heimtraining: 'Heimtraining',
    planung: 'Trainingsplanung', taktik: 'Taktikboard', anwesenheit: 'Anwesenheit', abrechnung: 'Abrechnung', advent: 'Adventskalender', todo: 'Fürs Training'
  };
  const STANDARD = {
    vorlage: '', name: 'Mein Verein', kurz: 'Verein', mannschaft: '', mannschaftLang: '',
    farbe: '#c8102e', logo: 'shared/vorlagen/standard-logo.svg',
    spielplan: '', spiele: '', abrechnung: '', advent: '', anwesenheit: '',
    nuligaLink: '', nuligaTeam: '', nuligaId: '', nuligaGeprueft: '',
    planung: '/handball/djugend/UI_Modul_Browser_STANDALONE.html', taktik: '/handball/djugend/Taktikboard.html',
    module: { kader: true, wurf: true, technik: true, heimtraining: true, planung: true, taktik: true, anwesenheit: false, abrechnung: false, advent: false, todo: true }
  };
  const VORLAGEN = {
    mtv: {
      vorlage: 'mtv', name: 'MTV Schwarmstedt', kurz: 'MTV', mannschaft: 'mJD', mannschaftLang: 'D-Jugend',
      farbe: '#c8102e', logo: 'shared/vorlagen/mtv-logo.jpg',
      spielplan: '', nuligaTeam: 'MTV Schwarmstedt',
      nuligaLink: 'https://hvnb-handball.liga.nu/cgi-bin/WebObjects/nuLigaHBDE.woa/wa/groupPage?championship=HRLS+26%2F27&group=489105',
      spiele: '', abrechnung: '/handball/abrechnung/', advent: '/handball/mtv/advent/', anwesenheit: '/handball/anwesenheit/trainer.html',
      module: { abrechnung: true, advent: true, anwesenheit: true }
    }
  };

  const verfuegbar = (m) => !KONTO_MODULE.includes(m) || !!adresse(m);
  function zusammen(a, b) {
    const r = Object.assign({}, a, b || {});
    r.module = Object.assign({}, a.module, (b && b.module) || {});
    Object.keys(FEST).concat(KONTO_MODULE).forEach((k) => { r[k] = adresse(k); });
    return r;
  }
  // Konto-Verein darüberlegen; MTV-Vorlage nur für MTV-Mitglieder (sonst neutral)
  function mitKonto(c) {
    const r = Object.assign({}, c, { module: Object.assign({}, c.module) });
    if (r.vorlage === 'mtv' && !istMtv()) {
      r.vorlage = '';
      if (!kv) ['name', 'kurz', 'farbe', 'logo'].forEach((k) => { r[k] = STANDARD[k]; });
    }
    if (kv) {
      const f = window.Lehrkram ? Lehrkram.layout.farbenPruefen(kv.farben) : { haupt: r.farbe };
      r.name = kv.name; r.kurz = kv.kurz || kv.name; r.farbe = f.haupt;
      r.logo = window.Lehrkram ? Lehrkram.layout.logo('layout') : r.logo;
    }
    r.ausKonto = !!kv;
    Object.keys(FEST).concat(KONTO_MODULE).forEach((k) => { r[k] = adresse(k); });
    return r;
  }
  // Werkzeug-Kennung für Lehrkram.layout (Dunkelmodus je Modul): trainerwerk bzw. trainerwerk-kader …
  const TOOL = (() => {
    const m = /\/trainerwerk\/([a-z]+)\//.exec(location.pathname);
    return 'trainerwerk' + (m ? '-' + m[1] : '');
  })();
  let layoutAn = false;
  function layoutAnwenden() {
    if (!window.Lehrkram || !Lehrkram.layout) return;
    const ersatz = kv ? null : { haupt: cfg.farbe, akzent: '#ffffff', text: '#1a1a1a', hintergrund: '#f6f6f7' };
    if (!layoutAn) { layoutAn = true; Lehrkram.layout.anwenden(TOOL, { ersatz }); }
    else Lehrkram.layout.ersatz(ersatz);
    // Umschalter hell/dunkel/auto je Modul: <span data-lk-schalter></span> im Kopf
    document.querySelectorAll('[data-lk-schalter]:empty').forEach((el) => Lehrkram.layout.modusSchalter(el, TOOL));
  }
  function vorhanden() {   // lokale Kopie des Dokuments "verein" (sofort verfügbar, ohne Netz)
    try { const d = JSON.parse(localStorage.getItem('trainerwerk:dok:verein')); return d && d.data; } catch (e) { return null; }
  }
  if (window.Lehrkram && Lehrkram.layout && angemeldet()) kv = Lehrkram.layout.verein();   // Gerätekopie, ohne Netz
  let cfg = mitKonto(zusammen(STANDARD, vorhanden()));

  function heller(hex, anteil) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return hex;
    const n = parseInt(m[1], 16), k = (x) => Math.round(x + (255 - x) * anteil);
    return '#' + [k(n >> 16), k((n >> 8) & 255), k(n & 255)].map((x) => x.toString(16).padStart(2, '0')).join('');
  }
  const zeile = (c) => [c.name, c.mannschaft].filter(Boolean).join(' · ');

  function anwenden(root) {
    root = root || document;
    const c = cfg;
    layoutAnwenden();
    const texte = { name: c.name, kurz: c.kurz, mannschaft: c.mannschaft, mannschaftLang: c.mannschaftLang || c.mannschaft, zeile: zeile(c) };
    root.querySelectorAll('[data-verein]').forEach((el) => { const k = el.dataset.verein; if (k in texte) el.textContent = texte[k]; });
    root.querySelectorAll('img[data-verein-logo]').forEach((el) => { el.src = url(c.logo); el.alt = c.name; });
    root.querySelectorAll('link[data-verein-logo]').forEach((el) => { el.href = url(c.logo); });
    root.querySelectorAll('[data-verein-link]').forEach((el) => {
      const ziel = c[el.dataset.vereinLink];
      if (ziel) { el.href = url(ziel); el.hidden = false; } else el.hidden = true;
    });
    if (kopfPlatz && kopfZeile !== zeile(c)) { kopfZeile = zeile(c); kopfEinbauen(); }
    root.querySelectorAll('[data-modul]').forEach((el) => {
      el.hidden = !modulAn(el.dataset.modul, c);
    });
  }

  function modulAn(m, c) {
    c = c || cfg;
    if (c.module[m] === false || !verfuegbar(m)) return false;
    if (LINK_MODULE.includes(m)) return !!c[m];
    return true;
  }

  window.Verein = {
    FEST, MODULE_INFO, verfuegbar: (m) => verfuegbar(m), modulAn, TOOL,
    kontoVerein: () => kv,                    // Verein aus dem Konto oder null
    mtv: istMtv,                              // MTV-Mitglied? (nur dann MTV-Vorlage und MTV-Versionen)
    angemeldet,
    // Konto-Verein neu holen (z. B. nach Beitritt im Assistenten)
    async vereinNeu() { kv = angemeldet() && window.Lehrkram ? await Lehrkram.verein().catch(() => kv) : null; cfg = mitKonto(cfg); anwenden(); return kv; },
    MODULE, STANDARD, VORLAGEN, url, zeile: () => zeile(cfg),
    get: () => Object.assign({}, cfg, { logo: url(cfg.logo), logoRoh: cfg.logo }),
    roh: () => JSON.parse(JSON.stringify(cfg)),
    anwenden,
    async laden() {
      if (!window.Cloud) return cfg;
      const d = await Cloud.load('verein', null);
      // Neue Felder einer Vorlage (z. B. Anwesenheit) auch für schon gespeicherte Einrichtungen übernehmen
      if (angemeldet() && window.Lehrkram) { try { kv = await Lehrkram.verein(); } catch (e) { /* Gerätekopie bleibt */ } } else kv = null;
      const basis = d && d.vorlage === 'mtv' && istMtv() ? zusammen(STANDARD, VORLAGEN.mtv) : STANDARD;
      cfg = mitKonto(zusammen(basis, d)); anwenden(); return cfg;
    },
    speichern(neu) {
      cfg = mitKonto(zusammen(STANDARD, neu));
      if (window.Cloud) {
        const dok = Object.assign({}, cfg);
        delete dok.ausKonto;
        Object.keys(FEST).concat(KONTO_MODULE).forEach((k) => { delete dok[k]; });   // Adressen ergeben sich immer neu
        if (kv) KONTO_FELDER.forEach((k) => { delete dok[k]; });                     // kommen aus dem Konto
        Cloud.save('verein', dok);
      }
      anwenden(); return cfg;
    },
    vorlage(id) { return mitKonto(zusammen(STANDARD, id === 'mtv' && istMtv() ? VORLAGEN.mtv : null)); },
    vorlagen: () => (istMtv() ? ['mtv'] : []),
    /* nur anzeigen, nicht speichern (z. B. Heimtraining-Link für Spieler: ?verein=…&team=…&farbe=…) */
    vorschau(neu) { cfg = mitKonto(zusammen(cfg, neu)); anwenden(); return cfg; },
    /* Link für Spieler und Eltern, der Vereinsname, Mannschaft und Farbe mitbringt */
    spielerLink(pfad) {
      const u = new URL(BASIS + pfad);
      u.searchParams.set('verein', cfg.name); if (cfg.mannschaft) u.searchParams.set('team', cfg.mannschaft);
      u.searchParams.set('farbe', cfg.farbe.replace('#', ''));
      return u.href;
    },
    eingerichtet: () => !!vorhanden()
  };
  /* Einheitliche Kopfzeile mit Kontomenü (Lehrkram.kopf). Sie ersetzt Logo und Titel der Seiten (data-kopf-ersetzt);
     eigene Login-Anzeigen gibt es nicht mehr. Wurfmessung: nur auf der Startseite ([data-lk-kopf-platz]). */
  const TITEL = { trainerwerk: 'trainerwerk', 'trainerwerk-kader': 'Kader & Bewertung', 'trainerwerk-wurf': 'Wurfmessung',
    'trainerwerk-technik': 'Wurftechnik', 'trainerwerk-heimtraining': 'Heimtraining', 'trainerwerk-einrichtung': 'Einrichtung',
    'trainerwerk-assistent': 'Einrichtungsassistent' };
  let kopfPlatz = null;
  function kopfEinbauen() {
    if (!window.Lehrkram || !Lehrkram.kopf) return;
    if (!kopfPlatz) {
      document.querySelectorAll('[data-kopf-ersetzt]').forEach((e) => e.remove());
      kopfPlatz = document.querySelector('[data-lk-kopf-platz]');
      if (!kopfPlatz) { kopfPlatz = document.createElement('div'); document.body.insertBefore(kopfPlatz, document.body.firstChild); }
    }
    // heim: Unterseiten zeigen „‹ trainerwerk“, Logo führt zur trainerwerk-Startseite, „Meine Tools“ merkt sich trainerwerk
    Lehrkram.kopf(kopfPlatz, { tool: TOOL, titel: TITEL[TOOL] || 'trainerwerk', untertitel: zeile(cfg), welt: 'handball',
      heim: { url: BASIS_PFAD, titel: 'trainerwerk' },
      abmelden: () => { try { if (window.Cloud && Cloud.logout) Cloud.logout(); } catch (e) {} } });
    // Hell/Dunkel steckt angemeldet im Kontomenü; ohne Anmeldung bleibt der kleine Umschalter auf der Seite
    if (Lehrkram.angemeldet()) document.querySelectorAll('[data-lk-schalter]').forEach((e) => { e.hidden = true; });
  }
  let kopfZeile = null;
  function bereit() { anwenden(); kopfEinbauen(); kopfZeile = zeile(cfg); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bereit);
  else bereit();
})();

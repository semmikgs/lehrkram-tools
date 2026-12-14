/* =========================================================
   trainerwerk – Vereinsdaten (Name, Mannschaft, Logo, Farbe, Links, Module)
   Jede Trainerin und jeder Trainer richtet das unter /einrichtung/ selbst ein.
   Gespeichert als Dokument "verein" über shared/speicher.js (vor dieser Datei laden).

   In den Seiten:
     <span data-verein="name">     Vereinsname          <span data-verein="zeile">  Name · Mannschaft
     <span data-verein="kurz">     Kurzname             <span data-verein="mannschaft">
     <img data-verein-logo>        Logo                 <a data-verein-link="spiele"> Link aus den Einstellungen
     [data-modul="kader"]          wird ausgeblendet, wenn das Modul abgeschaltet ist
     --red / --red2 (CSS)          Vereinsfarbe
   ========================================================= */
(function () {
  'use strict';
  const BASIS = new URL('../', document.currentScript.src).href;   // Ordner von trainerwerk
  const url = (p) => (!p ? '' : /^(data:|blob:|https?:|\/)/.test(p) ? p : BASIS + p);

  /* Tools auf lehrkram.de mit fester Adresse – müssen nicht eingetragen werden.
     Abrechnung ist das Übungsleiter-Formular des MTV und steht nur mit der MTV-Vorlage zur Verfügung. */
  const FEST = {
    anwesenheit: '/handball/anwesenheit/trainer.html', abrechnung: '/handball/abrechnung/',
    planung: '/handball/djugend/UI_Modul_Browser_STANDALONE.html', taktik: '/handball/djugend/Taktikboard.html'
  };
  const NUR_MTV = ['abrechnung'];
  const LINK_MODULE = ['advent'];       // erscheinen nur, wenn unter „Erweitert“ eine Adresse steht
  const MODULE_INFO = {
    kader: 'Spieler (nur Alias oder Nummer), Aufstellungen, Wechselplan, Bewertungen und Spielberichte.',
    wurf: 'Wurfgeschwindigkeit mit der iPad-Kamera messen, Bestenliste je Spieler.',
    technik: 'Sprungwurf filmen und Schritt für Schritt auswerten, Entwicklung je Spieler.',
    heimtraining: 'Übungskarten für zu Hause – per Link an Spieler und Eltern, ohne Konto.',
    planung: 'Trainingseinheiten aus dem Modul-Browser zusammenstellen.',
    taktik: 'Taktikboard für Spielzüge, Aufstellungen und Laufwege.',
    anwesenheit: 'Wer kommt zum Training? Zu- und Absagen, im Cockpit erscheint das nächste Training.',
    abrechnung: 'Übungsleiter-Abrechnung des MTV Schwarmstedt (nur mit MTV-Vorlage).',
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

  const mtv = (c) => (c && c.vorlage) === 'mtv';
  const verfuegbar = (m, c) => !(NUR_MTV.includes(m) && !mtv(c));
  function zusammen(a, b) {
    const r = Object.assign({}, a, b || {});
    r.module = Object.assign({}, a.module, (b && b.module) || {});
    Object.keys(FEST).forEach((k) => { r[k] = verfuegbar(k, r) ? FEST[k] : ''; });
    return r;
  }
  function vorhanden() {   // lokale Kopie des Dokuments "verein" (sofort verfügbar, ohne Netz)
    try { const d = JSON.parse(localStorage.getItem('trainerwerk:dok:verein')); return d && d.data; } catch (e) { return null; }
  }
  let cfg = zusammen(STANDARD, vorhanden());

  function heller(hex, anteil) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return hex;
    const n = parseInt(m[1], 16), k = (x) => Math.round(x + (255 - x) * anteil);
    return '#' + [k(n >> 16), k((n >> 8) & 255), k(n & 255)].map((x) => x.toString(16).padStart(2, '0')).join('');
  }
  const zeile = (c) => [c.name, c.mannschaft].filter(Boolean).join(' · ');

  function anwenden(root) {
    root = root || document;
    const c = cfg, de = document.documentElement;
    de.style.setProperty('--red', c.farbe);
    de.style.setProperty('--red2', heller(c.farbe, 0.2));
    de.style.setProperty('--verein', c.farbe);
    const texte = { name: c.name, kurz: c.kurz, mannschaft: c.mannschaft, mannschaftLang: c.mannschaftLang || c.mannschaft, zeile: zeile(c) };
    root.querySelectorAll('[data-verein]').forEach((el) => { const k = el.dataset.verein; if (k in texte) el.textContent = texte[k]; });
    root.querySelectorAll('img[data-verein-logo]').forEach((el) => { el.src = url(c.logo); el.alt = c.name; });
    root.querySelectorAll('link[data-verein-logo]').forEach((el) => { el.href = url(c.logo); });
    root.querySelectorAll('[data-verein-link]').forEach((el) => {
      const ziel = c[el.dataset.vereinLink];
      if (ziel) { el.href = url(ziel); el.hidden = false; } else el.hidden = true;
    });
    root.querySelectorAll('[data-modul]').forEach((el) => {
      el.hidden = !modulAn(el.dataset.modul, c);
    });
  }

  function modulAn(m, c) {
    c = c || cfg;
    if (c.module[m] === false || !verfuegbar(m, c)) return false;
    if (LINK_MODULE.includes(m)) return !!c[m];
    return true;
  }

  window.Verein = {
    FEST, MODULE_INFO, verfuegbar: (m, c) => verfuegbar(m, c || cfg), modulAn,
    MODULE, STANDARD, VORLAGEN, url, zeile: () => zeile(cfg),
    get: () => Object.assign({}, cfg, { logo: url(cfg.logo), logoRoh: cfg.logo }),
    roh: () => JSON.parse(JSON.stringify(cfg)),
    anwenden,
    async laden() {
      if (!window.Cloud) return cfg;
      const d = await Cloud.load('verein', null);
      // Neue Felder einer Vorlage (z. B. Anwesenheit) auch für schon gespeicherte Einrichtungen übernehmen
      const basis = d && d.vorlage && VORLAGEN[d.vorlage] ? zusammen(STANDARD, VORLAGEN[d.vorlage]) : STANDARD;
      cfg = zusammen(basis, d); anwenden(); return cfg;
    },
    speichern(neu) {
      cfg = zusammen(STANDARD, neu);
      if (window.Cloud) Cloud.save('verein', cfg);
      anwenden(); return cfg;
    },
    vorlage(id) { return zusammen(STANDARD, VORLAGEN[id]); },
    /* nur anzeigen, nicht speichern (z. B. Heimtraining-Link für Spieler: ?verein=…&team=…&farbe=…) */
    vorschau(neu) { cfg = zusammen(cfg, neu); anwenden(); return cfg; },
    /* Link für Spieler und Eltern, der Vereinsname, Mannschaft und Farbe mitbringt */
    spielerLink(pfad) {
      const u = new URL(BASIS + pfad);
      u.searchParams.set('verein', cfg.name); if (cfg.mannschaft) u.searchParams.set('team', cfg.mannschaft);
      u.searchParams.set('farbe', cfg.farbe.replace('#', ''));
      return u.href;
    },
    eingerichtet: () => !!vorhanden()
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => anwenden());
  else anwenden();
})();

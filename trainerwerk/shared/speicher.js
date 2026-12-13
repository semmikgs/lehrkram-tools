/* =========================================================
   trainerwerk – gemeinsamer Speicher aller Module (TOOL-VORGABEN Abschnitt 8)
   Alle Zugriffe auf gespeicherte Daten laufen über diese Datei.

   - Angemeldet (Konto von lehrkram.de, /konto/): Dokumente liegen auf lehrkram.de
     (Tabelle public.tw_dokument, nur über die Funktionen tw_laden, tw_speichern, tw_liste, tw_loeschen).
   - Ohne Anmeldung: alles nur auf diesem Gerät. Beim späteren Anmelden werden
     die lokalen Stände hochgeladen, wenn auf dem Server nichts Neueres liegt.
   - Immer eine lokale Kopie, damit es in der Halle ohne Netz funktioniert.

   Schnittstelle (wie das frühere shared/cloud.js, damit die Module gleich bleiben):
     Cloud.load(schluessel, ersatz) · Cloud.save(schluessel, daten) · Cloud.flush()
     Cloud.requireLogin(beiBereit, { title, back, logo }) · Cloud.user() · Cloud.logout() · Cloud.on(f)
     Cloud.lokal.get(name, ersatz) / Cloud.lokal.set(name, wert)   – Geräte-Einstellungen, nie auf dem Server
   Form wie Lehrkram.speicher (Abschnitt 9), für die spätere Umstellung:
     Cloud.speicher.liste() · .laden(art, id) · .speichern(art, id, daten) · .loeschen(art, id)
   Dokumente (Schlüssel): kader, wurf, technik, todo, verein, heimtraining
   Benötigt /lib/lehrkram.js (Anmeldung von lehrkram.de). Fehlt es, läuft alles nur lokal.
   ========================================================= */
(function () {
  'use strict';
  const P_DOK = 'trainerwerk:dok:', P_GERAET = 'trainerwerk:geraet:', LOKAL_MODUS = 'trainerwerk:nur-lokal';
  const ls = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  const L = () => window.Lehrkram || null;
  const angemeldet = () => !!(L() && L().angemeldet());
  const listeners = new Set();
  const emit = (s) => listeners.forEach((f) => { try { f(s); } catch (e) {} });

  function user() {
    if (angemeldet()) { const s = L().lehrkraft.get() || {}; return { id: s.id, email: s.email || '', lokal: false }; }
    if (ls.get(LOKAL_MODUS)) return { id: 'lokal', email: '', lokal: true };
    return null;
  }
  const rpc = (fn, args) => L().lehrkraft.rpc(fn, args);

  /* Dokument laden: Server gewinnt, außer lokal liegen ungesicherte neuere Änderungen */
  async function load(key, ersatz) {
    const lokal = ls.get(P_DOK + key);
    if (!angemeldet()) return lokal ? lokal.data : ersatz;
    try {
      const rows = await rpc('tw_laden', { p_schluessel: key });
      const srv = Array.isArray(rows) ? rows[0] : rows;
      if (lokal && lokal.dirty && (!srv || lokal.ts > Date.parse(srv.geaendert))) { await push(key, lokal.data); return lokal.data; }
      if (srv) { ls.set(P_DOK + key, { data: srv.daten, ts: Date.parse(srv.geaendert), dirty: false }); return srv.daten; }
      return lokal ? lokal.data : ersatz;
    } catch (e) {
      emit('offline');
      return lokal ? lokal.data : ersatz;
    }
  }
  async function push(key, data) {
    const ts = await rpc('tw_speichern', { p_schluessel: key, p_daten: data });
    ls.set(P_DOK + key, { data, ts: Date.parse(ts) || Date.now(), dirty: false });
    emit('saved');
  }
  const timers = {};
  function save(key, data) {
    if (!ls.set(P_DOK + key, { data, ts: Date.now(), dirty: true })) emit('voll');
    if (!angemeldet()) { emit('saved'); return; }
    emit('saving');
    clearTimeout(timers[key]);
    timers[key] = setTimeout(() => { push(key, data).catch(() => emit('offline')); }, 700);
  }
  async function flush() {
    if (!angemeldet()) return;
    for (const k of Object.keys(localStorage).filter((k) => k.startsWith(P_DOK))) {
      const d = ls.get(k);
      if (d && d.dirty) { try { await load(k.slice(P_DOK.length), null); } catch (e) { emit('offline'); return; } }
    }
  }
  window.addEventListener('online', () => { flush(); });

  /* Abmelden: lokale Kopien des Kontos vom Gerät entfernen (die Daten bleiben im Konto) */
  function logout() {
    if (!angemeldet()) return;
    L().abmelden();
    Object.keys(localStorage).filter((k) => k.startsWith(P_DOK)).forEach((k) => ls.del(k));
    emit('logout');
  }
  /* „Nur dieses Gerät“ beenden: Daten bleiben, beim nächsten Öffnen erscheint die Anmeldung */
  function zurAnmeldung() { ls.del(LOKAL_MODUS); }

  /* Anmeldemaske: ruft beiBereit(user) auf, sobald angemeldet oder „nur auf diesem Gerät“ gewählt */
  function requireLogin(beiBereit, opts) {
    opts = opts || {};
    const u = user();
    if (u) { if (!u.lokal) flush(); beiBereit(u); return; }
    const farbe = (window.Verein && Verein.get().farbe) || '#c8102e';
    const logo = opts.logo || (window.Verein && Verein.get().logo) || '';
    const ov = document.createElement('div');
    ov.id = 'cloud-login';
    ov.innerHTML = `<style>
      #cloud-login{position:fixed;inset:0;z-index:9999;background:rgba(10,10,12,.72);display:flex;align-items:center;justify-content:center;padding:16px;font:15px/1.4 -apple-system,system-ui,sans-serif}
      #cloud-login form{background:#fff;color:#1a1a1a;border-radius:16px;padding:22px;width:100%;max-width:380px;box-shadow:0 20px 50px rgba(0,0,0,.4);border-top:4px solid ${farbe}}
      #cloud-login h2{margin:0 0 4px;font-size:19px}#cloud-login p{margin:0 0 14px;color:#666;font-size:13px}
      #cloud-login input{width:100%;box-sizing:border-box;margin:0 0 10px;padding:11px 12px;border:1px solid #ccc;border-radius:10px;font-size:16px}
      #cloud-login button{width:100%;padding:12px;border:0;border-radius:10px;background:${farbe};color:#fff;font-weight:700;font-size:16px}
      #cloud-login button.hell{background:#eef0f5;color:#1a1a1a;margin-top:8px;font-weight:600}
      #cloud-login .err{color:#b00020;font-size:13px;min-height:18px;margin-top:8px}
      #cloud-login a{display:block;text-align:center;margin-top:10px;color:#666;font-size:13px}</style>
      <form>${logo ? `<img src="${logo}" alt="" style="display:block;height:64px;max-width:200px;object-fit:contain;margin:0 auto 10px">` : ''}
      <h2>${opts.title || 'trainerwerk'}</h2>
      <p>Mit deinem Konto von lehrkram.de anmelden, um die Daten auf allen Geräten zu nutzen.</p>
      <input type="email" name="e" placeholder="E-Mail" autocomplete="username" required>
      <input type="password" name="p" placeholder="Passwort" autocomplete="current-password" required>
      <button type="submit">Anmelden</button>
      <button type="button" class="hell" data-lokal>Ohne Anmeldung auf diesem Gerät nutzen</button>
      <div class="err"></div>
      <a href="/konto/">Noch kein Konto? Unter lehrkram.de/konto registrieren</a>
      ${opts.back ? `<a href="${opts.back}">← zurück</a>` : ''}</form>`;
    document.body.appendChild(ov);
    const fm = ov.querySelector('form'), err = ov.querySelector('.err'), last = ls.get('trainerwerk:email');
    if (last) { fm.e.value = last; setTimeout(() => fm.p.focus(), 50); }
    if (!L()) { fm.e.disabled = fm.p.disabled = true; fm.querySelector('[type=submit]').disabled = true; err.textContent = 'Anmeldung hier nicht verfügbar – nur auf diesem Gerät nutzbar.'; }
    ov.querySelector('[data-lokal]').onclick = () => { ls.set(LOKAL_MODUS, true); ov.remove(); beiBereit(user()); };
    fm.addEventListener('submit', async (e) => {
      e.preventDefault(); err.textContent = '…';
      try {
        await L().anmelden(fm.e.value.trim(), fm.p.value);
        ls.set('trainerwerk:email', fm.e.value.trim()); ls.del(LOKAL_MODUS);
        ov.remove(); emit('login'); await flush(); beiBereit(user());
      } catch (x) { err.textContent = x.message; }
    });
  }

  /* Geräte-Einstellungen (Kamera, Richtung, letzte Auswahl …): bleiben immer nur auf dem Gerät */
  const lokal = {
    get(name, ersatz) { const v = ls.get(P_GERAET + name); return v == null ? ersatz : v; },
    set(name, wert) { ls.set(P_GERAET + name, wert); },
    /* einmalig alte Schlüssel des Trainer-Cockpits übernehmen */
    alt(name, alterSchluessel) {
      if (localStorage.getItem(P_GERAET + name) == null && localStorage.getItem(alterSchluessel) != null) {
        try { localStorage.setItem(P_GERAET + name, localStorage.getItem(alterSchluessel)); } catch (e) {}
      }
      return lokal.get(name, null);
    }
  };

  /* Form wie Lehrkram.speicher: art = Dokument, id = 'standard' */
  const dokName = (art, id) => (id && id !== 'standard' ? art + ':' + id : art);
  const speicher = {
    async liste() {
      if (angemeldet()) { try { return (await rpc('tw_liste', {})) || []; } catch (e) {} }
      return Object.keys(localStorage).filter((k) => k.startsWith(P_DOK)).map((k) => ({ schluessel: k.slice(P_DOK.length), geaendert: new Date((ls.get(k) || {}).ts || 0).toISOString() }));
    },
    laden: (art, id) => load(dokName(art, id), null),
    async speichern(art, id, daten) { save(dokName(art, id), daten); return id || 'standard'; },
    async loeschen(art, id) {
      const k = dokName(art, id); ls.del(P_DOK + k);
      if (angemeldet()) await rpc('tw_loeschen', { p_schluessel: k });
    },
    /* alle Dokumente als ein Objekt (Sicherung / Umzug) */
    async alles() {
      const out = {};
      for (const e of await speicher.liste()) out[e.schluessel] = await load(e.schluessel, null);
      return out;
    }
  };

  window.Cloud = {
    load, save, flush, logout, zurAnmeldung, requireLogin, user, lokal, speicher,
    on: (f) => listeners.add(f),
    angemeldet,
    configured: () => true
  };
})();

/* Prüfwerk – Brücke zwischen der Prüfungsfassung von Scratchiope und der Prüfungsseite.
 * Die Seite (Elternfenster) schickt  { typ: 'laden', projekt, titel, nurAnsicht }  und bekommt
 * { typ: 'bereit' } beim Start und { typ: 'stand', projekt } nach jeder Änderung (gebündelt).
 * Nachrichten werden nur vom eigenen Elternfenster angenommen. */
(function () {
  'use strict';
  const FORMAT = 'calliope-bloecke';
  const eltern = window.parent && window.parent !== window ? window.parent : null;
  const ziel = location.origin && location.origin !== 'null' ? location.origin : '*';

  function senden(nachricht) { if (eltern) eltern.postMessage(Object.assign({ pruefwerk: true }, nachricht), ziel); }

  function init(app) {
    const { workspace, runtime } = app;
    const titelEl = document.getElementById('pwTitel');
    const statusEl = document.getElementById('pwStatus');
    let laden = true;
    let nurAnsicht = false;
    let name = 'Aufgabe';
    let timer = null;

    function schnappschuss() {
      return {
        format: FORMAT, version: 1, name,
        savedAt: new Date().toISOString(),
        workspace: Blockly.serialization.workspaces.save(workspace),
        monitors: [...runtime.monitors],
        jacdac: []
      };
    }
    function melden() {
      clearTimeout(timer); timer = null;
      if (laden || nurAnsicht) return;
      senden({ typ: 'stand', projekt: schnappschuss() });
    }
    function geaendert() {
      if (laden || nurAnsicht) return;
      statusEl.textContent = 'Änderungen …';
      clearTimeout(timer);
      timer = setTimeout(melden, 700);
    }

    function uebernehmen(projekt) {
      laden = true;
      app.autoMonitor = false;
      app.resetBoards();
      runtime.vars.clear();
      runtime.monitors.clear();
      runtime.emitMonitors();
      workspace.clear();
      try {
        Blockly.serialization.workspaces.load(projekt.workspace, workspace);
      } catch (e) {
        console.error(e);
        app.openModal({ title: 'Programm lässt sich nicht öffnen', body: [app.para('Das gespeicherte Programm enthält Blöcke, die hier nicht vorkommen. Bitte der Lehrkraft Bescheid geben.')], cancel: false });
      }
      setTimeout(() => {
        const map = workspace.getVariableMap();
        (projekt.monitors || []).forEach((id) => { if (map.getVariableById(id)) runtime.monitors.add(id); });
        runtime.emitMonitors();
        workspace.clearUndo();
        workspace.scrollCenter();
        laden = false;
        app.autoMonitor = true;
      }, 60);
    }

    window.addEventListener('message', (e) => {
      if (!eltern || e.source !== eltern) return;
      const d = e.data || {};
      if (!d.pruefwerk) return;
      if (d.typ === 'laden') {
        name = d.titel || 'Aufgabe';
        titelEl.textContent = name;
        document.title = name + ' – Scratchiope';
        nurAnsicht = !!d.nurAnsicht;
        statusEl.textContent = nurAnsicht ? 'Ansicht (wird nicht gespeichert)' : '';
        uebernehmen(d.projekt && d.projekt.workspace ? d.projekt : { workspace: { blocks: { languageVersion: 0, blocks: [] } } });
      } else if (d.typ === 'holen') {
        senden({ typ: 'stand', projekt: schnappschuss(), antwortAuf: d.id });
      } else if (d.typ === 'status') {
        statusEl.textContent = d.text || '';
      } else if (d.typ === 'sperren') {
        let s = document.getElementById('pwSperre');
        if (d.an && !s) {
          s = document.createElement('div'); s.id = 'pwSperre'; s.className = 'pwSperre';
          s.textContent = d.text || 'Gesperrt';
          document.body.appendChild(s);
        } else if (!d.an && s) s.remove();
      }
    });

    workspace.addChangeListener((e) => { if (!e.isUiEvent) geaendert(); });
    runtime.onMonitors(() => geaendert());
    window.addEventListener('blur', () => { if (timer) melden(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && timer) melden(); });
    /* Strg+S speichert sofort (statt Datei-Dialog) */
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); melden(); }
    });

    laden = false;
    senden({ typ: 'bereit' });
    if (!eltern) titelEl.textContent = 'Prüfungsfassung (nur innerhalb von Prüfwerk nutzbar)';
  }

  window.PruefwerkEditor = { init };
})();

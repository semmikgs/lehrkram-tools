/* Prüfwerk – Auswertung im Browser (läuft im unsichtbaren Rahmen pruefer.html).
 * Die Lehrerseite ruft  pruefen(inhalt, loesung, teilnahme)  und  programmText(projekt)  direkt auf. */
(function () {
  'use strict';
  const kanal = new MessageChannel();
  const warte = [];
  kanal.port1.onmessage = () => { const f = warte.shift(); if (f) f(); };
  const makro = () => new Promise((r) => { warte.push(r); kanal.port2.postMessage(0); });
  const sb = PruefwerkBewertung.sandbox(window, makro);

  /* Eine Teilnahme bewerten → auto = { T1: {...}, P1: {...}, zeit } */
  window.pruefen = async function (inhalt, loesung, t) {
    const v = inhalt.versionen[t.version];
    const l = loesung.versionen[t.version];
    const auto = PruefwerkBewertung.theorie(v.theorie, l, t.theorie || {});
    for (const a of v.praxis) auto[a.id] = await sb.praxisAufgabe(a, l[a.id], (t.praxis || {})[a.id], { seed: a.id });
    auto.zeit = new Date().toISOString();
    return JSON.parse(JSON.stringify(auto));
  };

  /* Programm als eingerückte Textzeilen (für PDF und Ansicht): [{ tiefe, text }] */
  window.programmText = function (projekt) {
    const zeilen = [];
    if (!projekt || !projekt.workspace) return zeilen;
    const ws = new Blockly.Workspace();
    try {
      Blockly.serialization.workspaces.load(projekt.workspace, ws);
      const wert = (b) => {
        if (!b) return '';
        const teile = [];
        b.inputList.forEach((inp) => {
          inp.fieldRow.forEach((f) => { if (f instanceof Blockly.FieldImage) return; const t = f.getText(); if (t) teile.push(t); });
          if (inp.connection && inp.type === Blockly.inputs.inputTypes.VALUE) {
            const k = inp.connection.targetBlock();
            if (k) teile.push(k.isShadow() ? wert(k) : '(' + wert(k) + ')');
          }
        });
        return teile.join(' ').replace(/\s+,/g, ',');
      };
      const stapel = (b, tiefe) => {
        for (let x = b; x; x = x.getNextBlock()) {
          const teile = [];
          const unter = [];
          x.inputList.forEach((inp) => {
            inp.fieldRow.forEach((f) => { if (f instanceof Blockly.FieldImage) return; const t = f.getText(); if (t && t !== ' ') teile.push(t); });
            if (inp.connection && inp.type === Blockly.inputs.inputTypes.VALUE) {
              const k = inp.connection.targetBlock();
              if (k) teile.push(k.isShadow() ? wert(k) : '(' + wert(k) + ')');
            }
            if (inp.type === Blockly.inputs.inputTypes.STATEMENT) unter.push(inp);
          });
          const kopf = teile.join(' ').replace(/\s+,/g, ',');
          if (unter.length > 1) {
            /* falls … dann … sonst: Text vor jeder Anweisungsgruppe */
            let erste = true;
            x.inputList.forEach((inp) => {
              if (inp.type === Blockly.inputs.inputTypes.STATEMENT) {
                if (erste) { zeilen.push({ tiefe, text: kopf.split(' sonst')[0] }); erste = false; } else zeilen.push({ tiefe, text: 'sonst' });
                stapel(inp.connection.targetBlock(), tiefe + 1);
              }
            });
          } else {
            zeilen.push({ tiefe, text: kopf || x.type });
            if (unter.length) stapel(unter[0].connection.targetBlock(), tiefe + 1);
          }
          /* Blöcke unter einem Hut („Wenn …“) eingerückt */
          if (x === b && !x.previousConnection && x.nextConnection) tiefe += 1;
        }
      };
      ws.getTopBlocks(true).forEach((b) => { stapel(b, 0); zeilen.push({ tiefe: 0, text: '' }); });
      if (zeilen.length && zeilen[zeilen.length - 1].text === '') zeilen.pop();
    } catch (e) {
      zeilen.push({ tiefe: 0, text: 'Programm lässt sich nicht lesen: ' + e.message });
    } finally { ws.dispose(); }
    return zeilen;
  };
  window.prueferBereit = true;
})();

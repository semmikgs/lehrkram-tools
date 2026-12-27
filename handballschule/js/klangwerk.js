/* Hintergrundrechner fuer klang.js, damit das Spiel nicht stockt. Auftrag: { lied, namen } */
importScripts('publikum.js', 'klang.js');
onmessage = e => { const { lied, namen } = e.data; for (const n of namen) { const k = Klang.rendern(n, lied); postMessage({ n, k, lied }, k.map(c => c.buffer)); } postMessage({ fertig: 1 }); };

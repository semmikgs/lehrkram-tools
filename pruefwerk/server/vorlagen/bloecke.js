/* Hilfen zum Schreiben von Scratchiope-Projekten (Blockly-JSON) in Vorlagen und Tests.
 * Nur für den Bau der Vorlagen (Node), wird nicht ausgeliefert. */
'use strict';

const n = (v) => ({ shadow: { type: 'cal_num', fields: { NUM: v } } });
const t = (v) => ({ shadow: { type: 'cal_txt', fields: { TEXT: String(v) } } });
const farbe = (hex) => ({ shadow: { type: 'cal_colour', fields: { COLOUR: hex } } });
const FARBE = { rot: '#FF0000', gruen: '#00FF00', gelb: '#FFFF00', blau: '#0000FF', weiss: '#FFFFFF' };

/* Block mit Feldern/Eingängen; weitere Blöcke darunter mit .dann(...) */
function B(type, fields, inputs) {
  const b = { type };
  if (fields && Object.keys(fields).length) b.fields = fields;
  if (inputs && Object.keys(inputs).length) b.inputs = inputs;
  return b;
}
/* Blöcke untereinander hängen */
function folge(...bloecke) {
  const liste = bloecke.flat().filter(Boolean);
  for (let i = liste.length - 2; i >= 0; i--) liste[i].next = { block: liste[i + 1] };
  return liste[0];
}
/* Eingang mit Reporter-Block (Schatten bleibt als Rückfall) */
const mit = (block, schatten) => Object.assign({ block }, schatten || {});
const stapel = (...b) => ({ block: folge(...b) });

const V = (id) => B('cal_var_get', { VAR: { id } });
const setze = (id, wert) => B('cal_var_set', { VAR: { id } }, { VALUE: typeof wert === 'object' ? mit(wert, t(0)) : t(wert) });
const aendere = (id, um) => B('cal_var_change', { VAR: { id } }, { VALUE: typeof um === 'object' ? mit(um, n(1)) : n(um) });
const zeigeText = (wert) => B('cal_show_text', {}, { TEXT: typeof wert === 'object' ? mit(wert, t('')) : t(wert) });
const rgb = (name) => B('cal_rgb_colour', { LED: 'ALL' }, { COLOUR: farbe(FARBE[name] || name) });
const rgbAus = () => B('cal_rgb_off');
const ton = (sek) => B('cal_play_note', { NOTE: '60' }, { SECS: n(sek) });
const warte = (s) => B('cal_wait', {}, { SECS: n(s) });
const loesche = () => B('cal_clear');
const vergleich = (op, a, b) => B(op, {}, {
  A: typeof a === 'object' ? mit(a, n(0)) : n(a),
  B: typeof b === 'object' ? mit(b, n(0)) : n(b)
});
const gt = (a, b) => vergleich('cal_gt', a, b);
const lt = (a, b) => vergleich('cal_lt', a, b);
const eq = (a, b) => vergleich('cal_eq', a, b);
const zufall = (von, bis) => B('cal_random', {}, { FROM: n(von), TO: n(bis) });
const falls = (bed, dann) => B('cal_if', {}, Object.assign({ COND: { block: bed } }, dann ? { DO: stapel(dann) } : {}));
const fallsSonst = (bed, dann, sonst) => B('cal_if_else', {}, Object.assign({ COND: { block: bed } },
  dann ? { DO: stapel(dann) } : {}, sonst ? { ELSE: stapel(sonst) } : {}));
const fortlaufend = (...inhalt) => B('cal_forever', {}, inhalt.length ? { DO: stapel(...inhalt) } : {});
const wiederhole = (mal, ...inhalt) => B('cal_repeat', {}, Object.assign({ TIMES: n(mal) }, inhalt.length ? { DO: stapel(...inhalt) } : {}));
const temperatur = () => B('cal_temperature');
const helligkeit = () => B('cal_light');

/* Hutblöcke mit Position */
let platz = 0;
function hut(type, fields, ...inhalt) {
  const h = B(type, fields);
  h.x = 40 + (platz % 2) * 420; h.y = 40 + Math.floor(platz / 2) * 260; platz++;
  if (inhalt.length) h.next = { block: folge(...inhalt) };
  return h;
}
const beimStart = (...i) => hut('cal_when_start', {}, ...i);
const beiKnopf = (k, ...i) => hut('cal_when_button', { BTN: k }, ...i);
const beiGeste = (g, ...i) => hut('cal_when_gesture', { GESTURE: g }, ...i);

/* Projekt im Format von Scratchiope */
function projekt(name, variablen, hute) {
  platz = 0;
  const bloecke = typeof hute === 'function' ? hute() : hute;
  return {
    format: 'calliope-bloecke', version: 1, name,
    workspace: {
      variables: variablen.map((v) => ({ name: v, id: 'var-' + v })),
      blocks: { languageVersion: 0, blocks: bloecke }
    },
    monitors: [], jacdac: []
  };
}

module.exports = {
  n, t, farbe, B, folge, V, setze, aendere, zeigeText, rgb, rgbAus, ton, warte, loesche,
  gt, lt, eq, zufall, falls, fallsSonst, fortlaufend, wiederhole, temperatur, helligkeit,
  beimStart, beiKnopf, beiGeste, projekt
};

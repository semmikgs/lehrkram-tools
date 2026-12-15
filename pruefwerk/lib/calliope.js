/* Teile von Scratchiope (Calliope-Blöcke), automatisch übernommen von server/editor-bauen.py */

/* src/font.js */
/* 5x5-Schrift für Lauftext und Symbole (eigene Glyphen, variable Breite) */
(function () {
  /* Schrift der Calliope-Firmware (CODAL „pendolino3“, MIT-Lizenz, Lancaster University):
     95 Zeichen (ASCII 32–126) × 5 Zeilen, je Zeile 5 Bits als Base32-Ziffer. */
  const FONT = '0000088808aa000avavaepejepi49jcicid8800048884844480a4a004e400004800e00000801248gciiic4c44es2cguu24ic6aiv2vgu1u24ehev248geheheehe480808004048248420e0e084248eh604ehljcciuiisisisegggesiiisugsguugsggegjheiiuiis888sv22icikokigggguhrlhhhpljhciiicsisggciic6sisihegc2sv4444iiiichhha4hhlrhiiciiha444u48gue888eg8421e222e4a0000000v840000eiifggsis0egge22eiecisge68s88eie2cggsii808882022cgkoki888860rlhh0siii0ciic0sisg0eie20eggg0684o88e870iiif0hha40hhlr0icci0ha4o0u48u64c4688888o8c8o00c30';

  const rowBits = (code, y) => parseInt(FONT[(code - 32) * 5 + y], 32);
  const glyph = ch => {
    let code = ch.charCodeAt(0);
    if (!(code >= 32 && code <= 126)) code = 63; // '?'
    return [0, 1, 2, 3, 4].map(y => rowBits(code, y));
  };
  const pixel = (g, x, y) => (g[y] >> (4 - x)) & 1;
  const colNonBlank = (g, x) => g.some((_, y) => pixel(g, x, y));
  const rightmost = g => colNonBlank(g, 4) ? 4 : colNonBlank(g, 3) ? 3 : 2;

  /* Umlaute wie auf dem Gerät umschreiben, andere Sonderzeichen werden „?“ */
  function deviceText(text) {
    return String(text)
      .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')
      .replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue').replace(/ß/g, 'ss')
      .replace(/[^\x20-\x7e]/g, '?');
  }

  /* Genaue Nachbildung von display.scroll() der Firmware: liefert alle Einzelbilder */
  function scrollFrames(text) {
    const s = deviceText(text);
    const frames = [];
    const img = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]; // [x][y]
    let next = 0, offset = 0, right, limit;
    if (s.length) { right = s[0]; limit = rightmost(glyph(right)) + 1; } else { right = ' '; limit = 5; }
    for (;;) {
      if (next === s.length && offset === 5) break;
      for (let x = 0; x < 4; x++) img[x] = img[x + 1].slice();
      img[4] = [0, 0, 0, 0, 0];
      if (offset < limit) {
        const g = glyph(right);
        for (let y = 0; y < 5; y++) img[4][y] = pixel(g, offset, y);
      } else if (offset === limit) {
        next++;
        if (next === s.length) { right = ' '; limit = 5; offset = 0; }
        else {
          right = s[next];
          const g = glyph(right);
          offset = -(colNonBlank(g, 0) ? 1 : 0);
          limit = rightmost(g) + 1;
        }
      }
      offset++;
      frames.push(img.map(col => col.slice()));
    }
    return frames;
  }

  /* Einzelnes Zeichen wie display.show('A') als 25er-Bitstring */
  function charImage(ch) {
    const g = glyph(deviceText(ch)[0] || ' ');
    let bits = '';
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) bits += pixel(g, x, y);
    return bits;
  }

  const img = rows => rows.join('').replace(/#/g, '1').replace(/\./g, '0');
  const ICONS = [
    ['HEART', 'Herz', img(['.#.#.', '#####', '#####', '.###.', '..#..'])],
    ['HEART_SMALL', 'kleines Herz', img(['.....', '.#.#.', '.###.', '..#..', '.....'])],
    ['HAPPY', 'fröhlich', img(['.....', '.#.#.', '.....', '#...#', '.###.'])],
    ['SAD', 'traurig', img(['.....', '.#.#.', '.....', '.###.', '#...#'])],
    ['YES', 'Haken', img(['.....', '....#', '...#.', '#.#..', '.#...'])],
    ['NO', 'Kreuz', img(['#...#', '.#.#.', '..#..', '.#.#.', '#...#'])],
    ['ARROW_N', 'Pfeil hoch', img(['..#..', '.###.', '#.#.#', '..#..', '..#..'])],
    ['ARROW_S', 'Pfeil runter', img(['..#..', '..#..', '#.#.#', '.###.', '..#..'])],
    ['ARROW_W', 'Pfeil links', img(['..#..', '.#...', '#####', '.#...', '..#..'])],
    ['ARROW_E', 'Pfeil rechts', img(['..#..', '...#.', '#####', '...#.', '..#..'])],
    ['HOUSE', 'Haus', img(['..#..', '.###.', '#####', '.#.#.', '.###.'])],
    ['DIAMOND', 'Raute', img(['..#..', '.#.#.', '#...#', '.#.#.', '..#..'])]
  ];

  window.CalFont = { scrollFrames, charImage, deviceText, ICONS };
})();



/* src/sounds.js */
/* Klänge und simulierter Piezo-Lautsprecher */
(function () {
  /* Tonfolgen im Notenformat von MicroPython (Note, Oktave, :Dauer in Ticks) */
  const LIST = [
    { id: 'BA_DING', name: 'Ba-Ding', tune: ['b5:1', 'e6:3'] },
    { id: 'JUMP_UP', name: 'Sprung hoch', tune: ['c5:1', 'd', 'e', 'f', 'g'] },
    { id: 'JUMP_DOWN', name: 'Sprung runter', tune: ['g5:1', 'f', 'e', 'd', 'c'] },
    { id: 'POWER_UP', name: 'Einschalten', tune: ['g4:1', 'c5', 'e', 'g:2', 'e:1', 'g:3'] },
    { id: 'POWER_DOWN', name: 'Ausschalten', tune: ['g5:1', 'd#', 'c', 'g4:2', 'b:1', 'c5:3'] },
    { id: 'WAWAWAWAA', name: 'Wah-wah', tune: ['e3:3', 'r:1', 'd#:3', 'r:1', 'd:4', 'r:1', 'c#:8'] },
    { id: 'RINGTONE', name: 'Klingelton', tune: ['c4:1', 'd', 'e:2', 'g', 'd:1', 'e', 'f:2', 'a', 'e:1', 'f', 'g:2', 'b', 'c5:4'] }
  ];
  const TICK_MS = 125; // 120 BPM, 4 Ticks pro Schlag

  const SEMI = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
  function parseTune(tune) {
    let octave = 4, ticks = 4;
    return tune.map(tok => {
      const m = /^([a-gr])(#|b)?(\d)?(?::(\d+))?$/i.exec(tok);
      if (!m) return { freq: 0, ms: ticks * TICK_MS };
      if (m[3]) octave = Number(m[3]);
      if (m[4]) ticks = Number(m[4]);
      if (m[1].toLowerCase() === 'r') return { freq: 0, ms: ticks * TICK_MS };
      let semi = SEMI[m[1].toLowerCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
      const midi = (octave + 1) * 12 + semi;
      return { freq: midiToFreq(midi), ms: ticks * TICK_MS };
    });
  }
  const midiToFreq = m => 440 * Math.pow(2, (m - 69) / 12);

  class Speaker {
    constructor() {
      this.ctx = null;
      this.volume = 100;
      this.osc = null;
      this.gain = null;
      this.seqTimer = null;
      this.listeners = [];
    }
    onChange(fn) { this.listeners.push(fn); }
    emit(playing) { this.listeners.forEach(fn => fn(playing)); }

    ensure() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    }

    setVolume(v) { this.volume = Math.max(0, Math.min(100, v)); if (this.gain) this.applyGain(); }
    applyGain() {
      const g = 0.12 * (this.volume / 100);
      this.gain.gain.setTargetAtTime(g, this.ctx.currentTime, 0.005);
    }

    /* einzelner Ton; ersetzt einen laufenden Ton (nur ein Lautsprecher) */
    tone(freq, ms) {
      this.stopTone();
      if (!(freq > 0) || !(ms > 0)) return;
      const ctx = this.ensure();
      this.emit(true);
      if (ctx) {
        this.osc = ctx.createOscillator();
        this.gain = ctx.createGain();
        this.osc.type = 'square';
        this.osc.frequency.value = Math.min(20000, freq);
        this.gain.gain.value = 0;
        this.applyGain();
        this.osc.connect(this.gain).connect(ctx.destination);
        this.osc.start();
      }
      this.toneTimer = setTimeout(() => this.stopTone(), ms);
    }

    stopTone() {
      clearTimeout(this.toneTimer);
      if (this.osc) {
        const osc = this.osc, gain = this.gain;
        gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.004);
        osc.stop(this.ctx.currentTime + 0.03);
        this.osc = null;
        this.gain = null;
      }
      this.emit(false);
    }

    /* Tonfolge, gibt die Gesamtdauer in ms zurück */
    playTune(id) {
      this.stop();
      const entry = LIST.find(s => s.id === id);
      if (!entry) return 0;
      const notes = parseTune(entry.tune);
      let i = 0;
      const next = () => {
        if (i >= notes.length) { this.stopTone(); this.seqTimer = null; return; }
        const n = notes[i++];
        if (n.freq > 0) this.tone(n.freq, n.ms - 10); else this.stopTone();
        this.seqTimer = setTimeout(next, n.ms);
      };
      next();
      return notes.reduce((s, n) => s + n.ms, 0);
    }

    stop() {
      clearTimeout(this.seqTimer);
      this.seqTimer = null;
      this.stopTone();
    }
  }

  window.CalSounds = { LIST, Speaker, midiToFreq };
})();



/* src/blocks.js */
/* Blöcke, Theme und Toolbox im Scratch-Stil */
(function () {
  const C = {
    events:    ['#FFBF00', '#E6AC00', '#CC9900'],
    control:   ['#FFAB19', '#EC9C13', '#CF8B17'],
    looks:     ['#9966FF', '#855CD6', '#774DCB'],
    sound:     ['#CF63CF', '#C94FC9', '#BD42BD'],
    sensing:   ['#5CB1D6', '#47A8D1', '#2E8EB8'],
    radio:     ['#0FBD8C', '#0DA57A', '#0B8E69'],
    jacdac:    ['#E0218A', '#C91C7B', '#B2186C'],
    operators: ['#59C059', '#46B946', '#389438'],
    variables: ['#FF8C1A', '#FF8000', '#DB6E00']
  };
  const style = (c, extra) => Object.assign(
    { colourPrimary: c[0], colourSecondary: c[1], colourTertiary: c[2] }, extra || {});

  const theme = Blockly.Theme.defineTheme('calliope-scratch', {
    base: Blockly.Themes.Classic,
    blockStyles: {
      event_blocks: style(C.events, { hat: 'cap' }),
      control_blocks: style(C.control),
      looks_blocks: style(C.looks),
      sound_blocks: style(C.sound),
      sensing_blocks: style(C.sensing),
      radio_blocks: style(C.radio),
      radio_hat_blocks: style(C.radio, { hat: 'cap' }),
      jacdac_blocks: style(C.jacdac),
      jacdac_hat_blocks: style(C.jacdac, { hat: 'cap' }),
      operator_blocks: style(C.operators),
      variable_blocks: style(C.variables),
      shadow_blocks: { colourPrimary: '#FFFFFF', colourSecondary: '#FFFFFF', colourTertiary: '#FFFFFF' }
    },
    categoryStyles: {
      events: { colour: C.events[0] },
      control: { colour: C.control[0] },
      looks: { colour: C.looks[0] },
      sound: { colour: C.sound[0] },
      sensing: { colour: C.sensing[0] },
      radio: { colour: C.radio[0] },
      jacdac: { colour: C.jacdac[0] },
      operators: { colour: C.operators[0] },
      variables: { colour: C.variables[0] }
    },
    componentStyles: {
      workspaceBackgroundColour: '#F9F9F9',
      toolboxBackgroundColour: '#FFFFFF',
      toolboxForegroundColour: '#575E75',
      flyoutBackgroundColour: '#FFFFFF',
      flyoutForegroundColour: '#575E75',
      flyoutOpacity: 1,
      scrollbarColour: '#CECDCE',
      scrollbarOpacity: 1,
      insertionMarkerColour: '#575E75',
      insertionMarkerOpacity: 0.45,
      selectedGlowColour: '#FFD500'
    },
    fontStyle: { family: '"Helvetica Neue", Helvetica, Arial, sans-serif', weight: '500', size: 12 }
  });

  /* ---------- Eigenes Feld: 5x5-LED-Matrix ---------- */
  const CELL = 8, GAP = 2, PAD = 4;
  const SIZE = PAD * 2 + CELL * 5 + GAP * 4;

  class FieldLedMatrix extends Blockly.Field {
    constructor(value, validator, config) {
      super(value || '0'.repeat(25), validator, config);
      this.SERIALIZABLE = true;
      this.EDITABLE = true;
      this.cells_ = [];
    }
    static fromJson(options) { return new FieldLedMatrix(options.value, undefined, options); }

    doClassValidation_(v) {
      if (typeof v !== 'string') return null;
      const s = v.replace(/[^01]/g, '');
      return s.length === 25 ? s : null;
    }

    initView() {
      this.fieldGroup_.classList.add('blocklyField', 'calLedField');
      /* eigene Gruppe, damit die Renderer-Regel ".blocklyEditableField>rect" nicht greift */
      const g = Blockly.utils.dom.createSvgElement('g', {}, this.fieldGroup_);
      this.bg_ = Blockly.utils.dom.createSvgElement('rect',
        { x: 0, y: 0, rx: 6, ry: 6, width: SIZE, height: SIZE, class: 'calLedFieldBg' }, g);
      for (let i = 0; i < 25; i++) {
        const x = PAD + (i % 5) * (CELL + GAP), y = PAD + Math.floor(i / 5) * (CELL + GAP);
        this.cells_.push(Blockly.utils.dom.createSvgElement('rect',
          { x, y, rx: 2, ry: 2, width: CELL, height: CELL }, g));
      }
    }

    updateSize_() { this.size_ = new Blockly.utils.Size(SIZE, SIZE); }

    render_() {
      const v = this.getValue() || '';
      this.cells_.forEach((r, i) => r.setAttribute('class', v[i] === '1' ? 'calLedOn' : 'calLedOff'));
      this.updateSize_();
    }

    getText_() { return 'Bild'; }

    showEditor_() {
      const div = Blockly.DropDownDiv.getContentDiv();
      div.replaceChildren();
      const wrap = document.createElement('div');
      wrap.className = 'calLedEditor';
      const grid = document.createElement('div');
      grid.className = 'calLedEditorGrid';
      const btns = [];
      const refresh = () => {
        const v = this.getValue();
        btns.forEach((b, i) => {
          b.classList.toggle('on', v[i] === '1');
          b.setAttribute('aria-pressed', v[i] === '1');
        });
      };
      for (let i = 0; i < 25; i++) {
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('aria-label', `LED Spalte ${(i % 5)} Zeile ${Math.floor(i / 5)}`);
        b.addEventListener('click', () => {
          const v = this.getValue().split('');
          v[i] = v[i] === '1' ? '0' : '1';
          this.setValue(v.join(''));
          refresh();
        });
        btns.push(b);
        grid.appendChild(b);
      }
      const row = document.createElement('div');
      row.className = 'calLedEditorActions';
      const mk = (label, bits) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = label;
        b.addEventListener('click', () => { this.setValue(bits); refresh(); });
        row.appendChild(b);
      };
      mk('Alle aus', '0'.repeat(25));
      mk('Alle an', '1'.repeat(25));
      wrap.append(grid, row);
      div.appendChild(wrap);
      refresh();
      const block = this.getSourceBlock();
      Blockly.DropDownDiv.setColour(block.getColour(), block.getColourTertiary());
      Blockly.DropDownDiv.showPositionedByField(this, () => {});
    }
  }
  Blockly.fieldRegistry.register('field_led_matrix', FieldLedMatrix);

  /* ---------- Eigenes Feld: Farbauswahl ---------- */
  const COLOURS = [
    ['#FF0000', 'Rot'], ['#FF8000', 'Orange'], ['#FFFF00', 'Gelb'], ['#80FF00', 'Hellgrün'],
    ['#00FF00', 'Grün'], ['#00FFFF', 'Türkis'], ['#0080FF', 'Hellblau'], ['#0000FF', 'Blau'],
    ['#8000FF', 'Violett'], ['#FF00FF', 'Magenta'], ['#FF0080', 'Pink'], ['#FFFFFF', 'Weiß']
  ];

  class FieldColourSwatch extends Blockly.Field {
    constructor(value, validator, config) {
      super(value || '#FF0000', validator, config);
      this.SERIALIZABLE = true;
      this.EDITABLE = true;
    }
    static fromJson(options) { return new FieldColourSwatch(options.colour, undefined, options); }
    doClassValidation_(v) {
      return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v.toUpperCase() : null;
    }
    initView() {
      this.fieldGroup_.classList.add('blocklyField', 'calColourField');
      const g = Blockly.utils.dom.createSvgElement('g', {}, this.fieldGroup_);
      this.swatch_ = Blockly.utils.dom.createSvgElement('rect',
        { x: 0, y: 0, width: 40, height: 24, rx: 12, ry: 12, class: 'calColourSwatch' }, g);
    }
    updateSize_() { this.size_ = new Blockly.utils.Size(40, 24); }
    render_() {
      this.swatch_.setAttribute('fill', this.getValue());
      this.updateSize_();
    }
    getText_() {
      const c = COLOURS.find(x => x[0] === this.getValue());
      return c ? c[1] : this.getValue();
    }
    showEditor_() {
      const div = Blockly.DropDownDiv.getContentDiv();
      div.replaceChildren();
      const grid = document.createElement('div');
      grid.className = 'calColourGrid';
      COLOURS.forEach(([hex, name]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.style.background = hex;
        b.title = name;
        b.setAttribute('aria-label', name);
        if (hex === this.getValue()) b.classList.add('current');
        b.addEventListener('click', () => { this.setValue(hex); Blockly.DropDownDiv.hideIfOwner(this); });
        grid.appendChild(b);
      });
      div.appendChild(grid);
      const block = this.getSourceBlock();
      Blockly.DropDownDiv.setColour(block.getColour(), block.getColourTertiary());
      Blockly.DropDownDiv.showPositionedByField(this, () => {});
    }
  }
  Blockly.fieldRegistry.register('field_colour_swatch', FieldColourSwatch);

  /* Zahlenfelder wie in Scratch: dürfen leer sein, nur Zahlen */
  Blockly.Extensions.register('cal_numeric', function () {
    this.getField('NUM').setValidator(v => {
      const s = String(v).replace(',', '.');
      return /^-?\d*\.?\d*$/.test(s) ? s : null;
    });
  });

  /* ---------- Hilfsgrafiken ---------- */
  const svgUri = s => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
  const FLAG = svgUri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">' +
    '<path d="M5 3v19" stroke="#45993D" stroke-width="2.4" stroke-linecap="round"/>' +
    '<path d="M6 4c4-2 7 2 12 0v10c-5 2-8-2-12 0z" fill="#4CBF56" stroke="#45993D" stroke-width="1.4" stroke-linejoin="round"/></svg>');

  function iconUri(bits) {
    let r = '';
    for (let i = 0; i < 25; i++) {
      r += `<rect x="${1 + (i % 5) * 4.4}" y="${1 + Math.floor(i / 5) * 4.4}" width="3.6" height="3.6" rx="0.8" fill="${bits[i] === '1' ? '#FFFFFF' : 'rgba(255,255,255,0.28)'}"/>`;
    }
    return svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 23.6 23.6">${r}</svg>`);
  }
  const ICON_OPTIONS = CalFont.ICONS.map(([id, name, bits]) =>
    [{ src: iconUri(bits), width: 26, height: 26, alt: name }, id]);

  const BTN_OPTIONS = [['A', 'A'], ['B', 'B'], ['A+B', 'AB']];
  const RGB_OPTIONS = [['alle', 'ALL'], ['1', '0'], ['2', '1'], ['3', '2']];
  const SENSOR_OPTIONS = [['Helligkeit', 'LIGHT'], ['Mikrofon-Lautstärke', 'SOUND'], ['Temperatur', 'TEMP']];

  /* Lagen des Calliope, wie sie die Firmware kennt */
  const GESTURES = [
    ['geschüttelt', 'shake'],
    ['Logo oben', 'up'],
    ['Logo unten', 'down'],
    ['nach links gekippt', 'left'],
    ['nach rechts gekippt', 'right'],
    ['Anzeige oben', 'face up'],
    ['Anzeige unten', 'face down'],
    ['im freien Fall', 'freefall']
  ];
  const AXIS_OPTIONS = [['x', 'x'], ['y', 'y'], ['z', 'z']];

  /* Töne C4 bis C6, deutsche Notennamen */
  const NOTE_NAMES = ['C', 'Cis', 'D', 'Dis', 'E', 'F', 'Fis', 'G', 'Gis', 'A', 'Ais', 'H'];
  const NOTE_OPTIONS = [];
  for (let m = 60; m <= 84; m++) NOTE_OPTIONS.push([NOTE_NAMES[m % 12] + (Math.floor(m / 12) - 1), String(m)]);

  const SOUND_OPTIONS = CalSounds.LIST.map(s => [s.name, s.id]);

  const MATH_OPTIONS = [['Betrag', 'abs'], ['abrunden', 'floor'], ['aufrunden', 'ceiling'], ['Wurzel', 'sqrt'],
    ['sin', 'sin'], ['cos', 'cos'], ['tan', 'tan'], ['asin', 'asin'], ['acos', 'acos'], ['atan', 'atan'],
    ['ln', 'ln'], ['log', 'log'], ['e ^', 'e^'], ['10 ^', '10^']];

  const stmt = { previousStatement: null, nextStatement: null, inputsInline: true };
  const binop = (type, fmt, tooltip, output) => Object.assign({
    type, message0: fmt,
    args0: [{ type: 'input_value', name: 'A' }, { type: 'input_value', name: 'B' }],
    inputsInline: true, output: output === undefined ? 'Value' : output, style: 'operator_blocks', tooltip
  });
  const boolop = (type, fmt, tooltip) => ({
    type, message0: fmt,
    args0: [{ type: 'input_value', name: 'A', check: 'Boolean' }, { type: 'input_value', name: 'B', check: 'Boolean' }],
    inputsInline: true, output: 'Boolean', style: 'operator_blocks', tooltip
  });
  const varField = { type: 'field_variable', name: 'VAR', variable: 'meine Variable' };

  Blockly.common.defineBlocksWithJsonArray([
    /* Schatten-Eingaben (weiße Ovale) */
    { type: 'cal_num', message0: '%1', args0: [{ type: 'field_input', name: 'NUM', text: '0' }],
      output: 'Value', style: 'shadow_blocks', extensions: ['cal_numeric'] },
    { type: 'cal_txt', message0: '%1', args0: [{ type: 'field_input', name: 'TEXT', text: '' }],
      output: 'Value', style: 'shadow_blocks' },
    { type: 'cal_colour', message0: '%1', args0: [{ type: 'field_colour_swatch', name: 'COLOUR', colour: '#FF0000' }],
      output: 'Value', style: 'shadow_blocks' },

    /* Ereignisse */
    { type: 'cal_when_start', message0: 'Wenn Calliope startet %1',
      args0: [{ type: 'field_image', src: FLAG, width: 24, height: 24, alt: 'Start' }],
      nextStatement: null, style: 'event_blocks',
      tooltip: 'Läuft los, wenn die grüne Flagge angeklickt wird. Auf dem echten Calliope: beim Einschalten.' },
    { type: 'cal_when_button', message0: 'Wenn Knopf %1 gedrückt wird',
      args0: [{ type: 'field_dropdown', name: 'BTN', options: BTN_OPTIONS }],
      nextStatement: null, style: 'event_blocks',
      tooltip: 'Läuft los, sobald der gewählte Knopf gedrückt wird.' },
    { type: 'cal_when_gesture', message0: 'Wenn %1',
      args0: [{ type: 'field_dropdown', name: 'GESTURE', options: GESTURES }],
      nextStatement: null, style: 'event_blocks',
      tooltip: 'Läuft los, sobald der Calliope in diese Lage kommt.' },
    { type: 'cal_when_sensor', message0: 'Wenn %1 > %2',
      args0: [{ type: 'field_dropdown', name: 'SENSOR', options: SENSOR_OPTIONS }, { type: 'input_value', name: 'VALUE' }],
      nextStatement: null, inputsInline: true, style: 'event_blocks',
      tooltip: 'Läuft los, sobald der Messwert über die Grenze steigt.' },

    /* Steuerung */
    Object.assign({ type: 'cal_wait', message0: 'warte %1 Sekunden',
      args0: [{ type: 'input_value', name: 'SECS' }], style: 'control_blocks',
      tooltip: 'Wartet die angegebene Zeit, bevor es weitergeht.' }, stmt),
    Object.assign({ type: 'cal_repeat', message0: 'wiederhole %1 mal', args0: [{ type: 'input_value', name: 'TIMES' }],
      message1: '%1', args1: [{ type: 'input_statement', name: 'DO' }], style: 'control_blocks',
      tooltip: 'Wiederholt die Blöcke darin so oft wie angegeben.' }, stmt),
    { type: 'cal_forever', message0: 'wiederhole fortlaufend',
      message1: '%1', args1: [{ type: 'input_statement', name: 'DO' }],
      previousStatement: null, style: 'control_blocks',
      tooltip: 'Wiederholt die Blöcke darin immer wieder.' },
    Object.assign({ type: 'cal_if', message0: 'falls %1 , dann', args0: [{ type: 'input_value', name: 'COND', check: 'Boolean' }],
      message1: '%1', args1: [{ type: 'input_statement', name: 'DO' }], style: 'control_blocks',
      tooltip: 'Führt die Blöcke darin nur aus, wenn die Bedingung stimmt.' }, stmt),
    Object.assign({ type: 'cal_if_else', message0: 'falls %1 , dann', args0: [{ type: 'input_value', name: 'COND', check: 'Boolean' }],
      message1: '%1', args1: [{ type: 'input_statement', name: 'DO' }],
      message2: 'sonst',
      message3: '%1', args3: [{ type: 'input_statement', name: 'ELSE' }], style: 'control_blocks',
      tooltip: 'Stimmt die Bedingung, laufen die oberen Blöcke, sonst die unteren.' }, stmt),
    Object.assign({ type: 'cal_wait_until', message0: 'warte bis %1', args0: [{ type: 'input_value', name: 'COND', check: 'Boolean' }],
      style: 'control_blocks', tooltip: 'Wartet, bis die Bedingung stimmt.' }, stmt),
    Object.assign({ type: 'cal_repeat_until', message0: 'wiederhole bis %1', args0: [{ type: 'input_value', name: 'COND', check: 'Boolean' }],
      message1: '%1', args1: [{ type: 'input_statement', name: 'DO' }], style: 'control_blocks',
      tooltip: 'Wiederholt die Blöcke darin, bis die Bedingung stimmt.' }, stmt),
    { type: 'cal_stop', message0: 'stoppe %1',
      args0: [{ type: 'field_dropdown', name: 'WHAT', options: [['alles', 'ALL'], ['dieses Skript', 'THIS']] }],
      previousStatement: null, style: 'control_blocks',
      tooltip: 'Hält alle Skripte oder nur dieses Skript an.' },

    /* Aussehen */
    Object.assign({ type: 'cal_show_leds', message0: 'zeige Bild %1',
      args0: [{ type: 'field_led_matrix', name: 'LEDS', value: '0000001010000001000101110' }],
      style: 'looks_blocks', inputsInline: false,
      tooltip: 'Zeigt das gezeichnete Bild auf den LEDs. Zum Zeichnen auf das Raster klicken.' }, stmt, { inputsInline: false }),
    Object.assign({ type: 'cal_show_icon', message0: 'zeige Symbol %1',
      args0: [{ type: 'field_dropdown', name: 'ICON', options: ICON_OPTIONS }],
      style: 'looks_blocks', tooltip: 'Zeigt ein fertiges Symbol auf den LEDs.' }, stmt),
    Object.assign({ type: 'cal_show_text', message0: 'zeige Text %1', args0: [{ type: 'input_value', name: 'TEXT' }],
      style: 'looks_blocks',
      tooltip: 'Lässt Text oder eine Zahl über die LEDs laufen. Ein einzelnes Zeichen bleibt stehen.' }, stmt),
    Object.assign({ type: 'cal_plot', message0: 'schalte LED x: %1 y: %2 %3',
      args0: [{ type: 'input_value', name: 'X' }, { type: 'input_value', name: 'Y' },
        { type: 'field_dropdown', name: 'MODE', options: [['an', 'ON'], ['aus', 'OFF'], ['um', 'TOGGLE']] }],
      style: 'looks_blocks',
      tooltip: 'Schaltet eine einzelne LED. x = Spalte von 0 (links) bis 4, y = Zeile von 0 (oben) bis 4.' }, stmt),
    Object.assign({ type: 'cal_clear', message0: 'lösche Anzeige', style: 'looks_blocks',
      tooltip: 'Schaltet alle LEDs der Anzeige aus.' }, stmt),
    Object.assign({ type: 'cal_rgb_colour', message0: 'setze RGB-LED %1 auf %2',
      args0: [{ type: 'field_dropdown', name: 'LED', options: RGB_OPTIONS }, { type: 'input_value', name: 'COLOUR' }],
      style: 'looks_blocks',
      tooltip: 'Lässt eine oder alle drei RGB-LEDs leuchten. Farbe anklicken oder einen Block „Farbe R G B“ einsetzen.' }, stmt),
    { type: 'cal_rgb_mix', message0: 'Farbe R %1 G %2 B %3',
      args0: [{ type: 'input_value', name: 'R' }, { type: 'input_value', name: 'G' }, { type: 'input_value', name: 'B' }],
      inputsInline: true, output: 'Value', style: 'looks_blocks',
      tooltip: 'Mischt eine Farbe aus Rot (R), Grün (G) und Blau (B). Jeder Wert von 0 bis 255.' },
    Object.assign({ type: 'cal_rgb_off', message0: 'schalte RGB-LEDs aus', style: 'looks_blocks',
      tooltip: 'Schaltet alle drei RGB-LEDs aus.' }, stmt),

    /* Klang */
    Object.assign({ type: 'cal_play_note', message0: 'spiele Ton %1 für %2 Sekunden',
      args0: [{ type: 'field_dropdown', name: 'NOTE', options: NOTE_OPTIONS }, { type: 'input_value', name: 'SECS' }],
      style: 'sound_blocks', tooltip: 'Spielt einen Ton und wartet, bis er zu Ende ist.' }, stmt),
    Object.assign({ type: 'cal_play_freq', message0: 'spiele %1 Hz für %2 Sekunden',
      args0: [{ type: 'input_value', name: 'FREQ' }, { type: 'input_value', name: 'SECS' }],
      style: 'sound_blocks', tooltip: 'Spielt einen Ton mit der angegebenen Frequenz in Hertz.' }, stmt),
    Object.assign({ type: 'cal_play_sound', message0: 'spiele Klang %1 ganz',
      args0: [{ type: 'field_dropdown', name: 'SOUND', options: SOUND_OPTIONS }],
      style: 'sound_blocks', tooltip: 'Spielt einen fertigen Klang und wartet, bis er zu Ende ist.' }, stmt),
    Object.assign({ type: 'cal_start_sound', message0: 'starte Klang %1',
      args0: [{ type: 'field_dropdown', name: 'SOUND', options: SOUND_OPTIONS }],
      style: 'sound_blocks', tooltip: 'Startet einen fertigen Klang. Das Skript läuft sofort weiter.' }, stmt),
    Object.assign({ type: 'cal_stop_sounds', message0: 'stoppe alle Klänge', style: 'sound_blocks',
      tooltip: 'Beendet den Ton, der gerade läuft.' }, stmt),
    Object.assign({ type: 'cal_set_volume', message0: 'setze Lautstärke auf %1 %%',
      args0: [{ type: 'input_value', name: 'VOL' }],
      style: 'sound_blocks', tooltip: 'Stellt die Lautstärke des Lautsprechers ein (0 bis 100 %).' }, stmt),
    Object.assign({ type: 'cal_change_volume', message0: 'ändere Lautstärke um %1',
      args0: [{ type: 'input_value', name: 'VOL' }],
      style: 'sound_blocks', tooltip: 'Macht den Lautsprecher lauter oder leiser.' }, stmt),

    /* Fühlen */
    { type: 'cal_button_pressed', message0: 'Knopf %1 gedrückt?',
      args0: [{ type: 'field_dropdown', name: 'BTN', options: BTN_OPTIONS }],
      output: 'Boolean', style: 'sensing_blocks', tooltip: 'Wahr, solange der gewählte Knopf gedrückt ist.' },
    { type: 'cal_light', message0: 'Helligkeit', output: 'Value', style: 'sensing_blocks',
      tooltip: 'Wie hell es ist: 0 (dunkel) bis 255 (sehr hell).' },
    { type: 'cal_temperature', message0: 'Temperatur in °C', output: 'Value', style: 'sensing_blocks',
      tooltip: 'Die gemessene Temperatur in Grad Celsius.' },
    { type: 'cal_accel', message0: 'Beschleunigung %1',
      args0: [{ type: 'field_dropdown', name: 'AXIS', options: AXIS_OPTIONS }],
      output: 'Value', style: 'sensing_blocks',
      tooltip: 'Wert des Lagesensors in Milli-g. x zeigt nach rechts, y nach hinten, z nach unten. Flach auf dem Tisch ist z etwa -1024.' },
    { type: 'cal_gesture_is', message0: 'ist %1 ?',
      args0: [{ type: 'field_dropdown', name: 'GESTURE', options: GESTURES }],
      output: 'Boolean', style: 'sensing_blocks',
      tooltip: 'Wahr, solange der Calliope in dieser Lage ist.' },
    { type: 'cal_compass', message0: 'Kompass-Richtung', output: 'Value', style: 'sensing_blocks',
      tooltip: 'Himmelsrichtung in Grad: 0 ist Norden, 90 Osten, 180 Süden, 270 Westen.' },
    Object.assign({ type: 'cal_compass_calibrate', message0: 'kalibriere Kompass', style: 'sensing_blocks',
      tooltip: 'Stellt den Kompass ein. Auf dem echten Calliope muss das einmal gemacht werden, bevor die Richtung stimmt.' }, stmt),
    { type: 'cal_sound_level', message0: 'Mikrofon-Lautstärke', output: 'Value', style: 'sensing_blocks',
      tooltip: 'Wie laut es in der Umgebung ist: 0 (leise) bis 255 (sehr laut).' },

    /* Operatoren */
    binop('cal_add', '%1 + %2', 'Addiert zwei Zahlen.'),
    binop('cal_sub', '%1 - %2', 'Subtrahiert die zweite Zahl von der ersten.'),
    binop('cal_mul', '%1 * %2', 'Multipliziert zwei Zahlen.'),
    binop('cal_div', '%1 / %2', 'Dividiert die erste Zahl durch die zweite.'),
    { type: 'cal_random', message0: 'Zufallszahl von %1 bis %2',
      args0: [{ type: 'input_value', name: 'FROM' }, { type: 'input_value', name: 'TO' }],
      inputsInline: true, output: 'Value', style: 'operator_blocks',
      tooltip: 'Eine zufällige Zahl im Bereich. Mit Kommazahlen als Grenze gibt es auch Kommazahlen.' },
    binop('cal_gt', '%1 > %2', 'Wahr, wenn der erste Wert größer ist.', 'Boolean'),
    binop('cal_lt', '%1 < %2', 'Wahr, wenn der erste Wert kleiner ist.', 'Boolean'),
    binop('cal_eq', '%1 = %2', 'Wahr, wenn beide Werte gleich sind.', 'Boolean'),
    boolop('cal_and', '%1 und %2', 'Wahr, wenn beide Bedingungen stimmen.'),
    boolop('cal_or', '%1 oder %2', 'Wahr, wenn mindestens eine Bedingung stimmt.'),
    { type: 'cal_not', message0: 'nicht %1', args0: [{ type: 'input_value', name: 'A', check: 'Boolean' }],
      inputsInline: true, output: 'Boolean', style: 'operator_blocks', tooltip: 'Kehrt die Bedingung um.' },
    binop('cal_join', 'verbinde %1 und %2', 'Hängt zwei Texte aneinander.'),
    { type: 'cal_letter_of', message0: 'Zeichen %1 von %2',
      args0: [{ type: 'input_value', name: 'INDEX' }, { type: 'input_value', name: 'TEXT' }],
      inputsInline: true, output: 'Value', style: 'operator_blocks', tooltip: 'Das Zeichen an dieser Stelle (1 = erstes Zeichen).' },
    { type: 'cal_length', message0: 'Länge von %1', args0: [{ type: 'input_value', name: 'TEXT' }],
      inputsInline: true, output: 'Value', style: 'operator_blocks', tooltip: 'Anzahl der Zeichen im Text.' },
    { type: 'cal_contains', message0: '%1 enthält %2 ?',
      args0: [{ type: 'input_value', name: 'A' }, { type: 'input_value', name: 'B' }],
      inputsInline: true, output: 'Boolean', style: 'operator_blocks', tooltip: 'Wahr, wenn der Text den zweiten Text enthält.' },
    binop('cal_mod', '%1 mod %2', 'Rest bei der Division.'),
    { type: 'cal_round', message0: 'runde %1', args0: [{ type: 'input_value', name: 'A' }],
      inputsInline: true, output: 'Value', style: 'operator_blocks', tooltip: 'Rundet auf eine ganze Zahl.' },
    { type: 'cal_mathop', message0: '%1 von %2',
      args0: [{ type: 'field_dropdown', name: 'OP', options: MATH_OPTIONS }, { type: 'input_value', name: 'A' }],
      inputsInline: true, output: 'Value', style: 'operator_blocks',
      tooltip: 'Rechenfunktion. Winkel für sin, cos und tan in Grad.' },

    /* Variablen */
    { type: 'cal_var_get', message0: '%1', args0: [varField], output: 'Value', style: 'variable_blocks',
      tooltip: 'Der Wert der Variable.' },
    Object.assign({ type: 'cal_var_set', message0: 'setze %1 auf %2', args0: [varField, { type: 'input_value', name: 'VALUE' }],
      style: 'variable_blocks', tooltip: 'Gibt der Variable einen neuen Wert.' }, stmt),
    Object.assign({ type: 'cal_var_change', message0: 'ändere %1 um %2', args0: [varField, { type: 'input_value', name: 'VALUE' }],
      style: 'variable_blocks', tooltip: 'Zählt die Zahl zur Variable dazu (negativ: abziehen).' }, stmt),
    Object.assign({ type: 'cal_var_show', message0: 'zeige Variable %1', args0: [varField],
      style: 'variable_blocks', tooltip: 'Zeigt die Variable auf der Bühne an.' }, stmt),
    Object.assign({ type: 'cal_var_hide', message0: 'verstecke Variable %1', args0: [varField],
      style: 'variable_blocks', tooltip: 'Blendet die Variable auf der Bühne aus.' }, stmt),

    /* Funk */
    Object.assign({ type: 'cal_radio_channel', message0: 'setze Funk-Kanal auf %1',
      args0: [{ type: 'input_value', name: 'CHANNEL' }], style: 'radio_blocks',
      tooltip: 'Kanal von 0 bis 83. Nur Calliopes auf demselben Kanal hören sich gegenseitig.' }, stmt),
    Object.assign({ type: 'cal_radio_send', message0: 'sende %1 über Funk',
      args0: [{ type: 'input_value', name: 'TEXT' }], style: 'radio_blocks',
      tooltip: 'Schickt einen Text oder eine Zahl an alle anderen Calliopes auf demselben Kanal.' }, stmt),
    { type: 'cal_when_radio', message0: 'Wenn Funk-Nachricht empfangen wird',
      nextStatement: null, style: 'radio_hat_blocks',
      tooltip: 'Läuft los, sobald eine Funk-Nachricht ankommt.' },
    { type: 'cal_radio_message', message0: 'Funk-Nachricht', output: 'Value', style: 'radio_blocks',
      tooltip: 'Die zuletzt empfangene Funk-Nachricht.' }
  ]);

  const num = (name, n) => ({ [name]: { shadow: { type: 'cal_num', fields: { NUM: n } } } });
  const txt = (name, t) => ({ [name]: { shadow: { type: 'cal_txt', fields: { TEXT: t } } } });
  const inputs = (...parts) => Object.assign({}, ...parts);
  const block = (type, extra) => Object.assign({ kind: 'block', type }, extra || {});

  const staticToolbox = [
    { kind: 'category', name: 'Ereignisse', categorystyle: 'events', contents: [
      block('cal_when_start'),
      block('cal_when_button'),
      block('cal_when_sensor', { inputs: num('VALUE', 100) }),
      block('cal_when_gesture')
    ] },
    { kind: 'category', name: 'Steuerung', categorystyle: 'control', contents: [
      block('cal_wait', { inputs: num('SECS', 1) }),
      block('cal_repeat', { inputs: num('TIMES', 10) }),
      block('cal_forever'),
      block('cal_if'),
      block('cal_if_else'),
      block('cal_wait_until'),
      block('cal_repeat_until'),
      block('cal_stop')
    ] },
    { kind: 'category', name: 'Aussehen', categorystyle: 'looks', contents: [
      block('cal_show_leds'),
      block('cal_show_icon'),
      block('cal_show_text', { inputs: txt('TEXT', 'Hallo!') }),
      block('cal_plot', { inputs: inputs(num('X', 2), num('Y', 2)) }),
      block('cal_clear'),
      block('cal_rgb_colour', { inputs: { COLOUR: { shadow: { type: 'cal_colour', fields: { COLOUR: '#FF0000' } } } } }),
      block('cal_rgb_mix', { inputs: inputs(num('R', 255), num('G', 128), num('B', 0)) }),
      block('cal_rgb_off')
    ] },
    { kind: 'category', name: 'Klang', categorystyle: 'sound', contents: [
      block('cal_play_note', { inputs: num('SECS', 0.5) }),
      block('cal_play_freq', { inputs: inputs(num('FREQ', 440), num('SECS', 0.5)) }),
      block('cal_play_sound'),
      block('cal_start_sound'),
      block('cal_stop_sounds'),
      block('cal_set_volume', { inputs: num('VOL', 100) }),
      block('cal_change_volume', { inputs: num('VOL', -10) })
    ] },
    { kind: 'category', name: 'Fühlen', categorystyle: 'sensing', contents: [
      block('cal_button_pressed'),
      block('cal_light'),
      block('cal_temperature'),
      block('cal_sound_level'),
      block('cal_accel'),
      block('cal_gesture_is'),
      block('cal_compass'),
      block('cal_compass_calibrate')
    ] },
    { kind: 'category', name: 'Funk', categorystyle: 'radio', contents: [
      block('cal_radio_channel', { inputs: num('CHANNEL', 7) }),
      block('cal_radio_send', { inputs: txt('TEXT', 'Hallo!') }),
      block('cal_when_radio'),
      block('cal_radio_message')
    ] },
    { kind: 'category', name: 'Operatoren', categorystyle: 'operators', contents: [
      block('cal_add', { inputs: inputs(num('A', ''), num('B', '')) }),
      block('cal_sub', { inputs: inputs(num('A', ''), num('B', '')) }),
      block('cal_mul', { inputs: inputs(num('A', ''), num('B', '')) }),
      block('cal_div', { inputs: inputs(num('A', ''), num('B', '')) }),
      block('cal_random', { inputs: inputs(num('FROM', 1), num('TO', 10)) }),
      block('cal_gt', { inputs: inputs(txt('A', ''), txt('B', '50')) }),
      block('cal_lt', { inputs: inputs(txt('A', ''), txt('B', '50')) }),
      block('cal_eq', { inputs: inputs(txt('A', ''), txt('B', '50')) }),
      block('cal_and'),
      block('cal_or'),
      block('cal_not'),
      block('cal_join', { inputs: inputs(txt('A', 'Apfel '), txt('B', 'Banane')) }),
      block('cal_letter_of', { inputs: inputs(num('INDEX', 1), txt('TEXT', 'Apfel')) }),
      block('cal_length', { inputs: txt('TEXT', 'Apfel') }),
      block('cal_contains', { inputs: inputs(txt('A', 'Apfel'), txt('B', 'a')) }),
      block('cal_mod', { inputs: inputs(num('A', ''), num('B', '')) }),
      block('cal_round', { inputs: num('A', '') }),
      block('cal_mathop', { inputs: num('A', '') })
    ] }
  ];

  /* Variablen-Kategorie wird dynamisch gefüllt (siehe main.js) */
  function variablesFlyout(ws) {
    const vars = ws.getVariableMap().getAllVariables()
      .slice().sort((a, b) => a.getName().localeCompare(b.getName(), 'de'));
    const items = [{ kind: 'button', text: 'Neue Variable', callbackkey: 'CAL_NEW_VAR' }];
    if (vars.length) {
      items.push({ kind: 'button', text: 'Bühnenanzeige wählen', callbackkey: 'CAL_MONITORS' });
      vars.forEach(v => items.push(block('cal_var_get', { fields: { VAR: { id: v.getId() } } })));
      const f = { VAR: { id: vars[0].getId() } };
      items.push(
        block('cal_var_set', { fields: f, inputs: txt('VALUE', '0') }),
        block('cal_var_change', { fields: f, inputs: num('VALUE', 1) }),
        block('cal_var_show', { fields: f }),
        block('cal_var_hide', { fields: f })
      );
    }
    return items;
  }

  const JACDAC_CATEGORY = { kind: 'category', name: 'Jacdac', categorystyle: 'jacdac', custom: 'CAL_JACDAC' };
  const toolbox = {
    kind: 'categoryToolbox',
    contents: staticToolbox.concat([
      { kind: 'category', name: 'Variablen', categorystyle: 'variables', custom: 'CAL_VARIABLES' },
      JACDAC_CATEGORY
    ])
  };
  const toolboxWithoutVariables = { kind: 'categoryToolbox', contents: staticToolbox };

  const starter = {
    variables: [{ name: 'meine Variable', id: 'var-meine-variable' }],
    blocks: { languageVersion: 0, blocks: [{
      type: 'cal_when_start', x: 40, y: 40,
      next: { block: { type: 'cal_show_icon', fields: { ICON: 'HEART' } } }
    }] }
  };

  window.CalBlocks = { theme, toolbox, toolboxWithoutVariables, variablesFlyout, starter, GESTURES };
})();



/* src/runtime.js */
/* Simulator-Zustand und Block-Interpreter */
(function () {
  const NS = 'http://www.w3.org/2000/svg';

  /* ---------- Simulierter Calliope ---------- */
  class CalliopeSim {
    constructor(svg) {
      this.svg = svg;
      this.leds = new Uint8Array(25);
      this.rgb = ['#000000', '#000000', '#000000'];
      this.pressed = { A: false, B: false };
      this.sensors = { LIGHT: 120, TEMP: 21, SOUND: 20 };
      this.clapUntil = 0;
      this.tilt = { roll: 0, pitch: 0 };     // Neigung in Grad
      this.heading = 0;                       // Kompass-Richtung in Grad
      this.compassOk = false;                 // Kompass kalibriert?
      this.gestureUntil = 0;
      this.gestureOverride = '';
      this.radioChannel = 7;
      this.radioUntil = 0;
      this.buttonListeners = [];
      this.dirty = true;
      this.ledEls = [];
      this.rgbEls = [];
      this.speaker = new CalSounds.Speaker();
      this.buildBoard();
      this.speaker.onChange(playing => this.speakerEl.classList.toggle('playing', playing));
      this.renderLoop();
    }

    buildBoard() {
      const el = (tag, attrs, parent, title) => {
        const e = document.createElementNS(NS, tag);
        for (const k in attrs) e.setAttribute(k, attrs[k]);
        if (title) { const t = document.createElementNS(NS, 'title'); t.textContent = title; e.appendChild(t); }
        (parent || this.svg).appendChild(e);
        return e;
      };
      const text = (x, y, str, cls, parent, anchor) => {
        const t = el('text', { x, y, class: cls, 'text-anchor': anchor || 'middle' }, parent);
        t.textContent = str;
        return t;
      };
      this.svg.setAttribute('viewBox', '28 2 344 296');
      const defs = el('defs', {});
      const glowId = 'ledGlow' + (++boardCount);   // je Board eine eigene Kennung
      const f = el('filter', { id: glowId, x: '-60%', y: '-60%', width: '220%', height: '220%' }, defs);
      el('feGaussianBlur', { stdDeviation: '3', result: 'b' }, f);
      const m = el('feMerge', {}, f);
      el('feMergeNode', { in: 'b' }, m);
      el('feMergeNode', { in: 'SourceGraphic' }, m);

      /* Platine: gleichmäßiges Sechseck */
      el('path', { d: 'M38 150 L119 10 L281 10 L362 150 L281 290 L119 290 Z', class: 'board' });

      /* Helligkeit wird über die LED-Matrix gemessen */
      const lightTag = el('g', { class: 'sensorTag' }, null, 'Die LED-Matrix misst auch die Helligkeit');
      this.sunEl = el('g', { transform: 'translate(172 33)' }, lightTag);
      el('circle', { cx: 0, cy: 0, r: 3.6, class: 'sunCore' }, this.sunEl);
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        el('line', { x1: Math.cos(a) * 5.5, y1: Math.sin(a) * 5.5, x2: Math.cos(a) * 8, y2: Math.sin(a) * 8, class: 'sunRay' }, this.sunEl);
      }
      text(183, 37, 'Helligkeit', 'boardLabel part', lightTag, 'start');

      /* LED-Matrix */
      const step = 24, w = 11, h = 17, cy0 = 106;
      const x0 = 200 - (step * 4) / 2, y0 = cy0 - (step * 4) / 2;
      for (let i = 0; i < 25; i++) {
        const cx = x0 + (i % 5) * step, cy = y0 + Math.floor(i / 5) * step;
        const led = el('rect', { x: cx - w / 2, y: cy - h / 2, width: w, height: h, rx: 3, class: 'led' });
        led.style.setProperty('--glow', `url(#${glowId})`);
        this.ledEls.push(led);
      }

      /* Knöpfe */
      this.btnEls = {};
      [['A', 92], ['B', 308]].forEach(([name, cx]) => {
        const g = el('g', { class: 'hwButton' }, null, 'Knopf ' + name);
        el('rect', { x: cx - 24, y: cy0 - 24, width: 48, height: 48, rx: 9, class: 'btnPlate' }, g);
        el('circle', { cx, cy: cy0, r: 15, class: 'btnCap' }, g);
        text(cx, cy0 + 44, name, 'boardLabel');
        this.btnEls[name] = g;
        const down = e => { e.preventDefault(); g.setPointerCapture && g.setPointerCapture(e.pointerId); this.press(name); };
        const up = () => this.release(name);
        g.addEventListener('pointerdown', down);
        g.addEventListener('pointerup', up);
        g.addEventListener('pointercancel', up);
        g.addEventListener('lostpointercapture', up);
      });

      /* RGB-LEDs */
      text(163, 188, 'RGB', 'boardLabel part', null, 'end');
      [176, 200, 224].forEach((cx, i) => {
        const g = el('g', { class: 'rgb' }, null, 'RGB-LED ' + (i + 1));
        el('circle', { cx, cy: 184, r: 10, class: 'rgbRing' }, g);
        this.rgbEls.push(el('circle', { cx, cy: 184, r: 6.5, class: 'rgbLed' }, g));
      });

      /* Lautsprecher */
      this.speakerEl = el('g', { class: 'speaker', transform: 'translate(130 222)' }, null, 'Lautsprecher');
      el('path', { d: 'M-12 -5h6l8 -7v24l-8 -7h-6z', class: 'boardIcon' }, this.speakerEl);
      el('path', { d: 'M6 -4a7 7 0 0 1 0 12', class: 'wave w1' }, this.speakerEl);
      el('path', { d: 'M10 -9a13 13 0 0 1 0 22', class: 'wave w2' }, this.speakerEl);
      text(134, 252, 'Lautsprecher', 'boardLabel part');

      /* Prozessor mit Temperatursensor */
      const chip = el('g', { class: 'chip' }, null, 'Prozessor, misst auch die Temperatur');
      for (let k = 0; k < 4; k++) {
        const p = 192 + k * 5.3;
        el('line', { x1: p, y1: 205, x2: p, y2: 209, class: 'chipPin' }, chip);
        el('line', { x1: p, y1: 235, x2: p, y2: 239, class: 'chipPin' }, chip);
        el('line', { x1: 183, y1: p + 17, x2: 187, y2: p + 17, class: 'chipPin' }, chip);
        el('line', { x1: 213, y1: p + 17, x2: 217, y2: p + 17, class: 'chipPin' }, chip);
      }
      el('rect', { x: 187, y: 209, width: 26, height: 26, rx: 3, class: 'chipBody' }, chip);
      el('rect', { x: 198.5, y: 213, width: 3, height: 11, rx: 1.5, class: 'thermoStem' }, chip);
      this.thermoEl = el('circle', { cx: 200, cy: 227, r: 3.6, class: 'thermoBulb' }, chip);
      text(200, 252, 'Temperatur', 'boardLabel part');

      /* Mikrofon */
      this.micEl = el('g', { class: 'mic', transform: 'translate(266 222)' }, null, 'Mikrofon');
      this.micLevelEl = el('circle', { cx: 0, cy: -2, r: 12, class: 'micLevel' }, this.micEl);
      el('rect', { x: -5, y: -12, width: 10, height: 16, rx: 5, class: 'boardIcon' }, this.micEl);
      el('path', { d: 'M-9 -2a9 9 0 0 0 18 0M0 7v5M-5 12h10', class: 'boardIconLine' }, this.micEl);
      text(266, 252, 'Mikrofon', 'boardLabel part');

      /* Lage- und Kompasssensor (ein Bauteil, wie auf dem echten Gerät) */
      const motion = el('g', { class: 'motion' }, null, 'Lagesensor und Kompass in einem Bauteil');
      for (let k = 0; k < 3; k++) {
        const q = 172 + k * 8;
        el('line', { x1: q - 66, y1: 160, x2: q - 66, y2: 164, class: 'chipPin' }, motion);
        el('line', { x1: q - 66, y1: 196, x2: q - 66, y2: 200, class: 'chipPin' }, motion);
        el('line', { x1: 86, y1: q, x2: 90, y2: q, class: 'chipPin' }, motion);
        el('line', { x1: 122, y1: q, x2: 126, y2: q, class: 'chipPin' }, motion);
      }
      el('rect', { x: 90, y: 164, width: 32, height: 32, rx: 4, class: 'chipBody' }, motion);
      el('circle', { cx: 106, cy: 180, r: 12, class: 'levelRing' }, motion);
      this.needleEl = el('g', { class: 'needle', transform: 'translate(106 180)' }, motion);
      el('path', { d: 'M0 -10 L3 0 L-3 0 Z', class: 'needleN' }, this.needleEl);
      el('path', { d: 'M0 10 L3 0 L-3 0 Z', class: 'needleS' }, this.needleEl);
      this.bubbleEl = el('circle', { cx: 106, cy: 180, r: 2.6, class: 'levelBubble' }, motion);
      text(106, 207, 'Lage/Kompass', 'boardLabel part', motion);

      /* Funkmodul */
      this.radioEl = el('g', { class: 'radio' }, null, 'Funkmodul');
      el('rect', { x: 284, y: 176, width: 26, height: 18, rx: 3, class: 'chipBody' }, this.radioEl);
      el('circle', { cx: 297, cy: 170, r: 2.4, class: 'boardIcon' }, this.radioEl);
      el('path', { d: 'M291.5 166 a8 8 0 0 1 11 0', class: 'wave w1' }, this.radioEl);
      el('path', { d: 'M287.5 161 a13 13 0 0 1 19 0', class: 'wave w2' }, this.radioEl);
      text(297, 207, 'Funk', 'boardLabel part', this.radioEl);

      /* Anschlüsse (nur angedeutet) */
      ['P0', 'P1', 'P2', 'P3'].forEach((p, i) => {
        const cx = 152 + i * 32;
        el('rect', { x: cx - 12, y: 266, width: 24, height: 13, rx: 3, class: 'pad' }, null, 'Anschluss ' + p);
        text(cx, 276, p, 'padLabel');
      });
    }

    /* Anzeige */
    setPixel(x, y, v) {
      x = Math.round(x); y = Math.round(y);
      if (!(x >= 0 && x <= 4 && y >= 0 && y <= 4)) return;
      this.leds[y * 5 + x] = v ? 255 : 0;
      this.dirty = true;
    }
    getPixel(x, y) {
      x = Math.round(x); y = Math.round(y);
      if (!(x >= 0 && x <= 4 && y >= 0 && y <= 4)) return 0;
      return this.leds[y * 5 + x];
    }
    showBits(bits) {
      for (let i = 0; i < 25; i++) this.leds[i] = bits[i] === '1' ? 255 : 0;
      this.dirty = true;
    }
    showColumns(cols) {
      for (let x = 0; x < 5; x++)
        for (let y = 0; y < 5; y++) this.leds[y * 5 + x] = cols[x] && cols[x][y] ? 255 : 0;
      this.dirty = true;
    }
    clear() { this.leds.fill(0); this.dirty = true; }

    /* RGB-LEDs */
    setRgb(which, hex) {
      const idx = which === 'ALL' ? [0, 1, 2] : [Number(which)];
      idx.forEach(i => { if (i >= 0 && i <= 2) this.rgb[i] = hex; });
      this.dirty = true;
    }

    /* Sensoren */
    setSensor(name, value) { this.sensors[name] = value; this.dirty = true; }
    clap() { this.clapUntil = performance.now() + 350; this.dirty = true; }
    read(name) {
      if (name === 'SOUND') return performance.now() < this.clapUntil ? 255 : this.sensors.SOUND;
      return this.sensors[name];
    }

    /* Lage: aus den beiden Neigungswinkeln ergibt sich der Messwert jeder Achse.
       Die Summe ist immer genau 1 g, wie beim ruhig gehaltenen Gerät. */
    setTilt(roll, pitch) { this.tilt = { roll, pitch }; this.dirty = true; }
    setHeading(deg) { this.heading = ((Math.round(deg) % 360) + 360) % 360; this.dirty = true; }
    gesture(name, ms = 400) {
      this.gestureOverride = name;
      this.gestureUntil = performance.now() + ms;
      this.dirty = true;
    }
    accel(axis) {
      const now = performance.now();
      if (now < this.gestureUntil) {
        if (this.gestureOverride === 'freefall') return 0;
        if (this.gestureOverride === 'shake') return Math.round((Math.random() * 2 - 1) * 2000);
      }
      const r = rad(this.tilt.roll), p = rad(this.tilt.pitch);
      const v = axis === 'x' ? 1024 * Math.sin(r) * Math.cos(p)
        : axis === 'y' ? 1024 * Math.sin(p)
          : -1024 * Math.cos(r) * Math.cos(p);
      return Math.round(v) || 0;
    }
    currentGesture() {
      if (performance.now() < this.gestureUntil) return this.gestureOverride;
      const v = { x: this.accel('x'), y: this.accel('y'), z: this.accel('z') };
      const axis = ['x', 'y', 'z'].reduce((a, b) => Math.abs(v[b]) > Math.abs(v[a]) ? b : a);
      if (Math.abs(v[axis]) < 800) return '';
      if (axis === 'z') return v.z < 0 ? 'face up' : 'face down';
      if (axis === 'y') return v.y < 0 ? 'up' : 'down';
      return v.x < 0 ? 'left' : 'right';
    }
    compassHeading() { return this.heading; }
    calibrateCompass() { this.compassOk = true; this.dirty = true; }

    /* Funk */
    setChannel(n) { this.radioChannel = Math.max(0, Math.min(83, Math.round(toNum(n)))); this.dirty = true; }
    blinkRadio() { this.radioUntil = performance.now() + 250; this.dirty = true; }

    renderLoop() {
      const now = performance.now();
      const busy = now < this.clapUntil || now < this.gestureUntil || now < this.radioUntil;
      if (this.dirty || busy || this.wasBusy) {
        this.dirty = false;
        this.wasBusy = busy;
        this.ledEls.forEach((r, i) => r.classList.toggle('on', this.leds[i] > 0));
        this.rgbEls.forEach((c, i) => {
          const hex = this.rgb[i];
          const on = hex !== '#000000';
          c.setAttribute('fill', on ? hex : '#16383F');
          c.style.filter = on ? `drop-shadow(0 0 4px ${hex}) drop-shadow(0 0 7px ${hex})` : '';
        });
        const level = this.read('SOUND') / 255;
        this.micLevelEl.style.opacity = String(level * 0.55);
        this.micLevelEl.setAttribute('r', String(12 + level * 10));
        /* Libelle: zeigt die Neigung, Nadel: zeigt nach Norden */
        const ax = this.accel('x') / 1024, ay = this.accel('y') / 1024;
        this.bubbleEl.setAttribute('cx', String(106 + Math.max(-1, Math.min(1, ax)) * 6));
        this.bubbleEl.setAttribute('cy', String(180 + Math.max(-1, Math.min(1, ay)) * 6));
        this.needleEl.setAttribute('transform', `translate(106 180) rotate(${-this.heading})`);
        this.needleEl.classList.toggle('ok', this.compassOk);
        this.radioEl.classList.toggle('active', now < this.radioUntil);
        this.sunEl.style.opacity = String(0.35 + 0.65 * (this.sensors.LIGHT / 255));
        const tt = Math.max(0, Math.min(1, (this.sensors.TEMP + 10) / 60));
        this.thermoEl.setAttribute('fill', `hsl(${Math.round(210 - 210 * tt)}, 85%, 60%)`);
      }
      requestAnimationFrame(() => this.renderLoop());
    }

    /* Knöpfe */
    isPressed(btn) {
      return btn === 'AB' ? (this.pressed.A && this.pressed.B) : !!this.pressed[btn];
    }
    press(btn) {
      this.speaker.ensure();
      const names = btn === 'AB' ? ['A', 'B'] : [btn];
      const before = { ...this.pressed };
      names.forEach(n => { this.pressed[n] = true; this.btnEls[n].classList.add('down'); });
      if (btn === 'AB' || before.A !== this.pressed.A || before.B !== this.pressed.B) {
        const event = this.pressed.A && this.pressed.B ? 'AB' : btn;
        this.buttonListeners.forEach(fn => fn(event));
      }
    }
    release(btn) {
      const names = btn === 'AB' ? ['A', 'B'] : [btn];
      names.forEach(n => { this.pressed[n] = false; this.btnEls[n].classList.remove('down'); });
    }
    releaseAll() { this.release('AB'); }
    onButton(fn) { this.buttonListeners.push(fn); }

    reset() {
      this.clear();
      this.rgb = ['#000000', '#000000', '#000000'];
      this.speaker.stop();
      this.speaker.setVolume(100);
      this.compassOk = false;
      this.radioChannel = 7;
      this.gestureUntil = 0;
      this.dirty = true;
    }
  }

  /* ---------- Hilfsfunktionen wie in Scratch ---------- */
  const STOP = Symbol('stop');
  const STOP_SCRIPT = Symbol('stopScript');

  const toNum = v => {
    if (typeof v === 'boolean') return v ? 1 : 0;
    if (typeof v === 'string' && v.trim() === '') return 0;
    const n = Number(v);
    return Number.isNaN(n) ? 0 : n;
  };
  const isNumeric = v => typeof v === 'number' ||
    (typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v)));
  const toBool = v => {
    if (typeof v === 'boolean') return v;
    if (typeof v === 'number') return v !== 0 && !Number.isNaN(v);
    const s = String(v ?? '').trim().toLowerCase();
    return !(s === '' || s === '0' || s === 'false' || s === 'falsch');
  };
  const toText = v => {
    if (typeof v === 'number') {
      if (!Number.isFinite(v)) return Number.isNaN(v) ? 'NaN' : (v > 0 ? 'Unendlich' : '-Unendlich');
      return String(Math.round(v * 1e6) / 1e6);
    }
    if (typeof v === 'boolean') return v ? 'wahr' : 'falsch';
    return String(v ?? '');
  };
  const compare = (a, b) => {
    if (isNumeric(a) && isNumeric(b)) return toNum(a) - toNum(b);
    const sa = toText(a).toLowerCase(), sb = toText(b).toLowerCase();
    return sa < sb ? -1 : sa > sb ? 1 : 0;
  };
  const clamp255 = v => Math.max(0, Math.min(255, Math.round(toNum(v))));
  const hex2 = v => clamp255(v).toString(16).padStart(2, '0');
  const rad = d => d * Math.PI / 180;
  const cleanTrig = v => Math.round(v * 1e10) / 1e10;

  class Thread {
    constructor(root) { this.root = root; this.rootId = root.id; this.stopped = false; this.cancelSleep = null; }
    check() { if (this.stopped) throw STOP; }
    sleep(ms) {
      return new Promise(res => {
        const id = setTimeout(() => { this.cancelSleep = null; res(); }, Math.max(0, ms));
        this.cancelSleep = () => { clearTimeout(id); this.cancelSleep = null; res(); };
      }).then(() => this.check());
    }
    tick() { return this.sleep(0); }
    stop() { this.stopped = true; if (this.cancelSleep) this.cancelSleep(); }
  }

  const JD_HATS = ['jd_when_slider', 'jd_when_rotary', 'jd_when_button', 'jd_when_magnet',
    'jd_when_light', 'jd_when_distance', 'jd_when_accel', 'jd_when_env_temperature',
    'jd_when_switch', 'jd_when_motion',
    'jd_when_soil', 'jd_when_rain', 'jd_when_wind', 'jd_when_winddir', 'jd_when_uv'];
  /* Hüte vom Typ „ändert sich um X": Block -> Feld im Modulzustand */
  const JD_CHANGE_KEY = {
    jd_when_slider: 'position', jd_when_light: 'level', jd_when_distance: 'distance',
    jd_when_env_temperature: 'temperature', jd_when_soil: 'moisture', jd_when_rain: 'precipitation',
    jd_when_wind: 'speed', jd_when_winddir: 'direction', jd_when_uv: 'index'
  };
  const HATS = new Set(['cal_when_start', 'cal_when_button', 'cal_when_sensor', 'cal_when_gesture',
    'cal_when_radio', ...JD_HATS]);

  /* Alle Calliopes im Fenster – für die Hervorhebung laufender Skripte */
  const RUNTIMES = new Set();
  let boardCount = 0;

  /* ---------- Funkverbindung zwischen den Calliopes ---------- */
  class RadioBus {
    constructor() {
      this.members = new Set();
      this.log = [];
      this.listeners = [];
    }
    join(rt) { this.members.add(rt); }
    leave(rt) { this.members.delete(rt); }
    onLog(fn) { this.listeners.push(fn); }
    note(entry) {
      this.log.push(Object.assign({ at: Date.now() }, entry));
      if (this.log.length > 50) this.log.splice(0, this.log.length - 50);
      this.listeners.forEach(fn => fn(this.log));
    }
    clear() { this.log.length = 0; this.listeners.forEach(fn => fn(this.log)); }

    /* von einem Calliope gesendet: alle anderen auf demselben Kanal hören mit */
    send(sender, text) {
      const channel = sender.sim.radioChannel;
      sender.sim.blinkRadio();
      const heard = [];
      this.members.forEach(rt => {
        if (rt !== sender && rt.sim.radioChannel === channel) { heard.push(rt); rt.receiveRadio(text); }
      });
      this.note({ from: sender.name, channel, text, heard: heard.length });
    }

    /* von Hand im Funk-Monitor eingespielt */
    inject(channel, text) {
      const heard = [];
      this.members.forEach(rt => { if (rt.sim.radioChannel === channel) { heard.push(rt); rt.receiveRadio(text); } });
      this.note({ from: 'Monitor', channel, text, heard: heard.length });
      return heard.length;
    }
  }

  /* ---------- Interpreter ---------- */
  class Runtime {
    constructor(workspace, sim, options = {}) {
      this.ws = workspace;
      this.sim = sim;
      this.name = options.name || 'Calliope';
      this.radio = options.radio || null;
      this.jd = options.jacdac || null;
      this.lastRadio = '';
      if (this.radio) this.radio.join(this);
      RUNTIMES.add(this);
      this.threads = new Set();
      this.listeners = [];
      this.vars = new Map();
      this.monitors = new Set();
      this.monitorListeners = [];
      this.sensorHatState = new Map();
      this.jdHatState = new Map();
      this.lastGesture = '';
      this.bubbleHandler = null;
      sim.onButton(code => this.trigger('cal_when_button', b => b.getFieldValue('BTN') === code));
      setInterval(() => { this.pollSensorHats(); this.pollGestureHats(); this.pollJacdacHats(); }, 50);
    }

    onChange(fn) { this.listeners.push(fn); }
    emit() {
      /* Ein Skript gilt als laufend, sobald irgendein Calliope es ausführt. */
      const running = new Set();
      RUNTIMES.forEach(rt => rt.runningRootIds().forEach(id => running.add(id)));
      for (const b of this.ws.getTopBlocks(false)) {
        const svg = b.getSvgRoot && b.getSvgRoot();
        if (svg) svg.classList.toggle('calRunning', running.has(b.id));
      }
      RUNTIMES.forEach(rt => rt.listeners.forEach(fn => fn(running.size > 0)));
    }

    /* Variablen und Bühnenanzeige */
    onMonitors(fn) { this.monitorListeners.push(fn); }
    emitMonitors() { this.monitorListeners.forEach(fn => fn()); }
    getVar(id) { return this.vars.has(id) ? this.vars.get(id) : 0; }
    setVar(id, v) { this.vars.set(id, v); if (this.monitors.has(id)) this.emitMonitors(); }
    setMonitor(id, visible) {
      if (visible) this.monitors.add(id); else this.monitors.delete(id);
      this.emitMonitors();
    }
    forgetVar(id) { this.vars.delete(id); this.monitors.delete(id); this.emitMonitors(); }

    runningRootIds() {
      const ids = new Set();
      this.threads.forEach(t => { if (!t.stopped) ids.add(t.rootId); });
      return ids;
    }
    isRunning(root) { return this.runningRootIds().has(root.id); }

    start(root) {
      const t = new Thread(root);
      this.threads.add(t);
      this.emit();
      this.runThread(t);
      return t;
    }

    stopRoot(root) {
      this.threads.forEach(t => { if (t.rootId === root.id) t.stop(); });
      this.emit();
    }

    stopAll() {
      this.threads.forEach(t => t.stop());
      this.sim.speaker.stop();
      this.emit();
    }

    greenFlag() {
      this.stopAll();
      this.sim.reset();
      this.vars.clear();
      this.emitMonitors();
      this.sensorHatState.clear();
      this.jdHatState.clear();
      if (this.jd) this.jd.reset();
      this.lastGesture = '';
      this.lastRadio = '';
      for (const b of this.ws.getTopBlocks(true)) {
        if (b.type === 'cal_when_start' && b.isEnabled()) this.start(b);
      }
    }

    trigger(type, match) {
      for (const b of this.ws.getTopBlocks(true)) {
        if (b.type === type && b.isEnabled() && match(b) && !this.isRunning(b)) this.start(b);
      }
    }

    /* "Wenn Messwert > Grenze": startet beim Überschreiten */
    pollSensorHats() {
      const seen = new Set();
      for (const b of this.ws.getTopBlocks(false)) {
        if (b.type !== 'cal_when_sensor' || !b.isEnabled()) continue;
        seen.add(b.id);
        let now = false;
        try { now = this.sim.read(b.getFieldValue('SENSOR')) > this.num(b, 'VALUE'); } catch (e) { /* Block im Umbau */ }
        const before = this.sensorHatState.get(b.id) || false;
        this.sensorHatState.set(b.id, now);
        if (now && !before && !this.isRunning(b)) this.start(b);
      }
      for (const id of [...this.sensorHatState.keys()]) if (!seen.has(id)) this.sensorHatState.delete(id);
    }

    /* "Wenn Logo oben": startet, sobald der Calliope in diese Lage kommt */
    pollGestureHats() {
      const now = this.sim.currentGesture();
      if (now === this.lastGesture) return;
      this.lastGesture = now;
      if (!now) return;
      this.trigger('cal_when_gesture', b => b.getFieldValue('GESTURE') === now);
    }

    /* ---------- Jacdac-Ereignisse ----------
       „ändert sich um X": feuert, sobald der Messwert sich seit dem letzten Mal
       um mindestens X bewegt hat. Taster und Magnet feuern beim Zustandswechsel. */
    pollJacdacHats() {
      if (!this.jd) return;
      const seen = new Set();
      for (const b of this.ws.getTopBlocks(false)) {
        if (!JD_HATS.includes(b.type) || !b.isEnabled()) continue;
        const mod = CalJacdac.OWNER[b.type];
        if (!this.jd.isActive(mod)) continue;
        seen.add(b.id);
        const st = this.jd.state(mod);
        let fire = false, keep;
        switch (b.type) {
          case 'jd_when_slider':
          case 'jd_when_light':
          case 'jd_when_distance':
          case 'jd_when_env_temperature':
          case 'jd_when_soil':
          case 'jd_when_rain':
          case 'jd_when_wind':
          case 'jd_when_winddir':
          case 'jd_when_uv': {
            const now = toNum(st[JD_CHANGE_KEY[b.type]]);
            const thr = Math.abs(this.num(b, 'THRESHOLD'));
            const base = this.jdHatState.get(b.id);
            if (base === undefined) keep = now;
            else if (thr > 0 && Math.abs(now - base) >= thr) { fire = true; keep = now; }
            else keep = base;
            break;
          }
          case 'jd_when_rotary': {
            const now = st.position;
            const base = this.jdHatState.get(b.id);
            if (base !== undefined && now !== base) fire = true;
            keep = now;
            break;
          }
          case 'jd_when_button': {
            const want = b.getFieldValue('EVENT');
            const held = performance.now() - (this.jd.buttonDownAt[mod] || 0);
            const now = st.down ? (held >= 500 ? 'hold' : 'down') : 'up';
            const base = this.jdHatState.get(b.id);
            if (base !== undefined && now !== base && now === want) fire = true;
            keep = now;
            break;
          }
          case 'jd_when_magnet': {
            const now = toNum(st.strength) > 50 ? 'active' : 'inactive';
            const base = this.jdHatState.get(b.id);
            if (base !== undefined && now !== base && now === b.getFieldValue('EVENT')) fire = true;
            keep = now;
            break;
          }
          case 'jd_when_switch': {
            const now = st.on ? 'on' : 'off';
            const base = this.jdHatState.get(b.id);
            if (base !== undefined && now !== base && now === b.getFieldValue('EVENT')) fire = true;
            keep = now;
            break;
          }
          case 'jd_when_motion': {
            const now = !!st.moving;
            const base = this.jdHatState.get(b.id);
            if (base !== undefined && now && !base) fire = true;
            keep = now;
            break;
          }
          case 'jd_when_accel': {
            const now = CalJacdac.BY_ID.accel.gestureNow(st);
            const base = this.jdHatState.get(b.id);
            if (base !== undefined && now !== base && now === b.getFieldValue('GESTURE')) fire = true;
            keep = now;
            break;
          }
        }
        this.jdHatState.set(b.id, keep);
        if (fire && !this.isRunning(b)) this.start(b);
      }
      for (const id of [...this.jdHatState.keys()]) if (!seen.has(id)) this.jdHatState.delete(id);
    }

    /* Funk: eine ankommende Nachricht startet die Empfangsskripte neu */
    receiveRadio(text) {
      this.lastRadio = text;
      this.sim.blinkRadio();
      for (const b of this.ws.getTopBlocks(true)) {
        if (b.type !== 'cal_when_radio' || !b.isEnabled()) continue;
        if (this.isRunning(b)) this.stopRoot(b);
        this.start(b);
      }
    }

    async runThread(t) {
      try {
        if (t.root.outputConnection) {
          /* Reporter angeklickt: Wert anzeigen wie in Scratch */
          if (this.bubbleHandler) this.bubbleHandler(t.root, toText(this.evaluate(t.root)));
        } else {
          const first = HATS.has(t.root.type) ? t.root.getNextBlock() : t.root;
          await this.runStack(first, t);
        }
      } catch (e) {
        if (e !== STOP && e !== STOP_SCRIPT) console.error('Fehler im Skript:', e);
      } finally {
        this.threads.delete(t);
        this.emit();
      }
    }

    async runStack(block, t) {
      for (let b = block; b; b = b.getNextBlock()) {
        t.check();
        if (b.isDeadOrDying && b.isDeadOrDying()) throw STOP;
        if (!b.isEnabled()) continue;
        await this.exec(b, t);
      }
    }

    input(b, name) {
      const target = b.getInputTargetBlock(name);
      return target ? this.evaluate(target) : '';
    }
    num(b, name) { return toNum(this.input(b, name)); }
    bool(b, name) {
      const target = b.getInputTargetBlock(name);
      return target ? toBool(this.evaluate(target)) : false;
    }

    /* Ein nicht angeschlossenes Modul liefert 0 bzw. falsch, statt das Skript abzubrechen. */
    jdState(mod) {
      return this.jd && this.jd.isActive(mod) ? this.jd.state(mod) : null;
    }
    jdColour(b, name) {
      const v = toText(this.input(b, name)).trim();
      return /^#[0-9a-fA-F]{6}$/.test(v) ? v.toUpperCase() : '#000000';
    }
    jdNum(mod, read, fallback = 0) {
      if (!this.jd || !this.jd.isActive(mod)) return fallback;
      return read(this.jd.state(mod));
    }

    evaluate(b) {
      const sim = this.sim;
      switch (b.type) {
        case 'cal_num': {
          const v = b.getFieldValue('NUM');
          return v === '' ? '' : toNum(v);
        }
        case 'cal_txt': return b.getFieldValue('TEXT');
        case 'cal_colour': return b.getFieldValue('COLOUR');
        case 'cal_rgb_mix':
          return ('#' + hex2(this.input(b, 'R')) + hex2(this.input(b, 'G')) + hex2(this.input(b, 'B'))).toUpperCase();

        /* Fühlen */
        case 'cal_button_pressed': return sim.isPressed(b.getFieldValue('BTN'));
        case 'cal_light': return sim.read('LIGHT');
        case 'cal_temperature': return sim.read('TEMP');
        case 'cal_sound_level': return sim.read('SOUND');
        case 'cal_accel': return sim.accel(b.getFieldValue('AXIS'));
        case 'cal_gesture_is': return sim.currentGesture() === b.getFieldValue('GESTURE');
        case 'cal_compass': return sim.compassHeading();
        case 'cal_radio_message': return this.lastRadio;

        /* Jacdac-Module */
        case 'jd_slider_position': return this.jdNum('slider', st => st.position);
        case 'jd_rotary_position': return this.jdNum('rotary', st => st.position);
        case 'jd_button_pressed': return this.jdNum('button', st => !!st.down, false);
        case 'jd_button_hold': return this.jdNum('button',
          st => st.down ? Math.round(performance.now() - (this.jd.buttonDownAt.button || 0)) : 0);
        case 'jd_magnet_strength': return this.jdNum('magnet', st => st.strength);
        case 'jd_magnet_active': return this.jdNum('magnet', st => toNum(st.strength) > 50, false);
        case 'jd_light_level': return this.jdNum('light', st => st.level);
        case 'jd_distance': return this.jdNum('distance', st => Math.round(st.distance * 100) / 100);
        case 'jd_accel': return this.jdNum('accel',
          st => CalJacdac.BY_ID.accel.axes(st)[b.getFieldValue('AXIS')]);
        case 'jd_accel_is': return this.jdNum('accel',
          st => CalJacdac.BY_ID.accel.gestureNow(st) === b.getFieldValue('GESTURE'), false);
        case 'jd_relay_on': return this.jdNum('relay', st => !!st.on, false);
        case 'jd_env_temperature': return this.jdNum('env', st => Math.round(st.temperature * 10) / 10);
        case 'jd_env_humidity': return this.jdNum('env', st => Math.round(st.humidity));
        case 'jd_env_pressure': return this.jdNum('env', st => Math.round(st.pressure));
        case 'jd_servo_get': return this.jdNum('servo', st => Math.round(st.angle));
        case 'jd_switch_on': return this.jdNum('switch', st => !!st.on, false);
        case 'jd_motion_detected': return this.jdNum('motion', st => !!st.moving, false);
        case 'jd_traffic_is': return this.jdNum('traffic', st => !!st[b.getFieldValue('LAMP')], false);
        case 'jd_soil_moisture': return this.jdNum('soil', st => Math.round(st.moisture));
        case 'jd_rain': return this.jdNum('rain', st => Math.round(st.precipitation * 10) / 10);
        case 'jd_wind_speed': return this.jdNum('wind', st => Math.round(st.speed * 10) / 10);
        case 'jd_wind_direction': return this.jdNum('winddir', st => Math.round(st.direction));
        case 'jd_uv_index': return this.jdNum('uv', st => Math.round(st.index * 10) / 10);

        /* Operatoren */
        case 'cal_add': return this.num(b, 'A') + this.num(b, 'B');
        case 'cal_sub': return this.num(b, 'A') - this.num(b, 'B');
        case 'cal_mul': return this.num(b, 'A') * this.num(b, 'B');
        case 'cal_div': return this.num(b, 'A') / this.num(b, 'B');
        case 'cal_mod': {
          const n = this.num(b, 'A'), m = this.num(b, 'B');
          let r = n % m;
          if (r / m < 0) r += m;
          return r;
        }
        case 'cal_random': {
          const fromRaw = this.input(b, 'FROM'), toRaw = this.input(b, 'TO');
          let lo = toNum(fromRaw), hi = toNum(toRaw);
          if (lo > hi) [lo, hi] = [hi, lo];
          const isInt = v => Number.isInteger(toNum(v)) && !String(v).includes('.');
          if (isInt(fromRaw) && isInt(toRaw)) return lo + Math.floor(Math.random() * (hi - lo + 1));
          return lo + Math.random() * (hi - lo);
        }
        case 'cal_gt': return compare(this.input(b, 'A'), this.input(b, 'B')) > 0;
        case 'cal_lt': return compare(this.input(b, 'A'), this.input(b, 'B')) < 0;
        case 'cal_eq': return compare(this.input(b, 'A'), this.input(b, 'B')) === 0;
        case 'cal_and': return this.bool(b, 'A') && this.bool(b, 'B');
        case 'cal_or': return this.bool(b, 'A') || this.bool(b, 'B');
        case 'cal_not': return !this.bool(b, 'A');
        case 'cal_join': return toText(this.input(b, 'A')) + toText(this.input(b, 'B'));
        case 'cal_letter_of': {
          const chars = [...toText(this.input(b, 'TEXT'))];
          const i = Math.floor(this.num(b, 'INDEX')) - 1;
          return i >= 0 && i < chars.length ? chars[i] : '';
        }
        case 'cal_length': return [...toText(this.input(b, 'TEXT'))].length;
        case 'cal_contains':
          return toText(this.input(b, 'A')).toLowerCase().includes(toText(this.input(b, 'B')).toLowerCase());
        case 'cal_round': return Math.round(this.num(b, 'A'));
        case 'cal_mathop': {
          const n = this.num(b, 'A');
          switch (b.getFieldValue('OP')) {
            case 'abs': return Math.abs(n);
            case 'floor': return Math.floor(n);
            case 'ceiling': return Math.ceil(n);
            case 'sqrt': return Math.sqrt(n);
            case 'sin': return cleanTrig(Math.sin(rad(n)));
            case 'cos': return cleanTrig(Math.cos(rad(n)));
            case 'tan': return cleanTrig(Math.tan(rad(n)));
            case 'asin': return Math.asin(n) * 180 / Math.PI;
            case 'acos': return Math.acos(n) * 180 / Math.PI;
            case 'atan': return Math.atan(n) * 180 / Math.PI;
            case 'ln': return Math.log(n);
            case 'log': return Math.log10(n);
            case 'e^': return Math.exp(n);
            case '10^': return Math.pow(10, n);
          }
          return 0;
        }

        /* Variablen */
        case 'cal_var_get': return this.getVar(b.getFieldValue('VAR'));
        default: return '';
      }
    }

    async loopBody(b, t) {
      const body = b.getInputTargetBlock('DO');
      if (body) await this.runStack(body, t);
      await t.tick();
    }

    async exec(b, t) {
      const sim = this.sim;
      switch (b.type) {
        /* Steuerung */
        case 'cal_wait':
          await t.sleep(this.num(b, 'SECS') * 1000);
          break;
        case 'cal_repeat': {
          const n = Math.round(this.num(b, 'TIMES'));
          for (let i = 0; i < n; i++) await this.loopBody(b, t);
          break;
        }
        case 'cal_forever':
          for (;;) await this.loopBody(b, t);
        case 'cal_if':
          if (this.bool(b, 'COND')) {
            const body = b.getInputTargetBlock('DO');
            if (body) await this.runStack(body, t);
          }
          break;
        case 'cal_if_else': {
          const body = b.getInputTargetBlock(this.bool(b, 'COND') ? 'DO' : 'ELSE');
          if (body) await this.runStack(body, t);
          break;
        }
        case 'cal_wait_until':
          while (!this.bool(b, 'COND')) await t.tick();
          break;
        case 'cal_repeat_until':
          while (!this.bool(b, 'COND')) await this.loopBody(b, t);
          break;
        case 'cal_stop':
          if (b.getFieldValue('WHAT') === 'ALL') { this.stopAll(); throw STOP; }
          throw STOP_SCRIPT;

        /* Aussehen */
        case 'cal_show_leds':
          sim.showBits(b.getFieldValue('LEDS'));
          break;
        case 'cal_show_icon': {
          const icon = CalFont.ICONS.find(i => i[0] === b.getFieldValue('ICON'));
          if (icon) sim.showBits(icon[2]);
          break;
        }
        case 'cal_show_text':
          await this.scrollText(toText(this.input(b, 'TEXT')), t);
          break;
        case 'cal_plot': {
          const x = this.num(b, 'X'), y = this.num(b, 'Y');
          const mode = b.getFieldValue('MODE');
          const on = mode === 'ON' ? true : mode === 'OFF' ? false : !sim.getPixel(x, y);
          sim.setPixel(x, y, on);
          break;
        }
        case 'cal_clear':
          sim.clear();
          break;
        case 'cal_rgb_colour': {
          const v = toText(this.input(b, 'COLOUR')).trim();
          sim.setRgb(b.getFieldValue('LED'), /^#[0-9a-fA-F]{6}$/.test(v) ? v.toUpperCase() : '#000000');
          break;
        }
        case 'cal_rgb_off':
          sim.setRgb('ALL', '#000000');
          break;

        /* Klang */
        case 'cal_play_note':
        case 'cal_play_freq': {
          const ms = Math.max(0, this.num(b, 'SECS') * 1000);
          const freq = b.type === 'cal_play_note'
            ? CalSounds.midiToFreq(Number(b.getFieldValue('NOTE')))
            : this.num(b, 'FREQ');
          sim.speaker.tone(freq, ms);
          await t.sleep(ms);
          break;
        }
        case 'cal_play_sound': {
          const ms = sim.speaker.playTune(b.getFieldValue('SOUND'));
          await t.sleep(ms);
          break;
        }
        case 'cal_start_sound':
          sim.speaker.playTune(b.getFieldValue('SOUND'));
          break;
        case 'cal_stop_sounds':
          sim.speaker.stop();
          break;
        case 'cal_set_volume':
          sim.speaker.setVolume(this.num(b, 'VOL'));
          break;
        case 'cal_change_volume':
          sim.speaker.setVolume(sim.speaker.volume + this.num(b, 'VOL'));
          break;

        /* Lage und Kompass */
        case 'cal_compass_calibrate':
          await this.calibrateCompass(t);
          break;

        /* Funk */
        case 'cal_radio_channel':
          sim.setChannel(this.input(b, 'CHANNEL'));
          break;
        case 'cal_radio_send':
          if (this.radio) this.radio.send(this, toText(this.input(b, 'TEXT')));
          break;

        /* ---------- Jacdac-Aktoren ---------- */
        case 'jd_ring_all':
        case 'jd_strip_all': {
          const mod = b.type === 'jd_ring_all' ? 'ring' : 'strip';
          if (this.jd) this.jd.setAllPixels(mod, this.jdColour(b, 'COLOUR'));
          break;
        }
        case 'jd_ring_one':
        case 'jd_strip_one': {
          const mod = b.type === 'jd_ring_one' ? 'ring' : 'strip';
          if (this.jd) this.jd.setPixel(mod, this.num(b, 'INDEX'), this.jdColour(b, 'COLOUR'));
          break;
        }
        case 'jd_ring_brightness':
        case 'jd_strip_brightness': {
          const st = this.jdState(b.type === 'jd_ring_brightness' ? 'ring' : 'strip');
          if (st) st.brightness = Math.max(0, Math.min(100, this.num(b, 'VALUE')));
          break;
        }
        case 'jd_ring_off':
        case 'jd_strip_off':
          if (this.jd) this.jd.setAllPixels(b.type === 'jd_ring_off' ? 'ring' : 'strip', '#000000');
          break;
        case 'jd_strip_bar':
          if (this.jd) this.jd.bar('strip', this.num(b, 'VALUE'), this.num(b, 'MAX'));
          break;
        case 'jd_traffic_set': {
          const st = this.jdState('traffic');
          if (st) st[b.getFieldValue('LAMP')] = b.getFieldValue('STATE') === 'on';
          break;
        }
        case 'jd_traffic_phase': {
          const st = this.jdState('traffic');
          if (st) {
            const p = b.getFieldValue('PHASE');
            st.red = p === 'red' || p === 'redyellow';
            st.yellow = p === 'yellow' || p === 'redyellow';
            st.green = p === 'green';
          }
          break;
        }
        case 'jd_lcd_line': {
          const st = this.jdState('lcd');
          if (st) st.lines[Number(b.getFieldValue('LINE'))] = toText(this.input(b, 'TEXT')).slice(0, 16);
          break;
        }
        case 'jd_lcd_clear': {
          const st = this.jdState('lcd');
          if (st) st.lines = ['', ''];
          break;
        }
        case 'jd_seg_number': {
          const st = this.jdState('seg');
          if (st) {
            /* vier Stellen; zu große Zahlen zeigt die Anzeige als Striche */
            const v = this.num(b, 'VALUE');
            const t = toText(Math.round(v * 10) / 10);
            st.text = t.length > 4 ? '----' : t;
          }
          break;
        }
        case 'jd_seg_clear': {
          const st = this.jdState('seg');
          if (st) st.text = '';
          break;
        }
        case 'jd_relay_set': {
          const st = this.jdState('relay');
          if (st) st.on = b.getFieldValue('STATE') === 'on';
          break;
        }
        case 'jd_vibrate': {
          const st = this.jdState('vibration');
          const ms = Math.max(0, this.num(b, 'SECS') * 1000);
          if (st) {
            st.intensity = Math.max(0, Math.min(100, this.num(b, 'INTENSITY')));
            st.until = performance.now() + ms;
          }
          await t.sleep(ms);
          break;
        }
        case 'jd_servo_angle': {
          const st = this.jdState('servo');
          if (st) { st.angle = Math.max(0, Math.min(180, this.num(b, 'ANGLE'))); st.enabled = true; }
          break;
        }
        case 'jd_servo_off': {
          const st = this.jdState('servo');
          if (st) st.enabled = false;
          break;
        }
        case 'jd_servo360_speed': {
          const st = this.jdState('servo360');
          if (st) st.speed = Math.max(-100, Math.min(100, this.num(b, 'SPEED')));
          break;
        }
        case 'jd_servo360_stop': {
          const st = this.jdState('servo360');
          if (st) st.speed = 0;
          break;
        }

        /* Variablen */
        case 'cal_var_set':
          this.setVar(b.getFieldValue('VAR'), this.input(b, 'VALUE'));
          break;
        case 'cal_var_change': {
          const id = b.getFieldValue('VAR');
          this.setVar(id, toNum(this.getVar(id)) + this.num(b, 'VALUE'));
          break;
        }
        case 'cal_var_show':
          this.setMonitor(b.getFieldValue('VAR'), true);
          break;
        case 'cal_var_hide':
          this.setMonitor(b.getFieldValue('VAR'), false);
          break;
      }
    }

    /* Kalibrieren: ein Punkt läuft einmal im Kreis, danach ist der Kompass bereit */
    async calibrateCompass(t) {
      const ring = [];
      for (let x = 0; x < 5; x++) ring.push([x, 0]);
      for (let y = 1; y < 5; y++) ring.push([4, y]);
      for (let x = 3; x >= 0; x--) ring.push([x, 4]);
      for (let y = 3; y >= 1; y--) ring.push([0, y]);
      for (const [x, y] of ring) {
        t.check();
        this.sim.clear();
        this.sim.setPixel(x, y, true);
        await t.sleep(80);
      }
      this.sim.clear();
      this.sim.calibrateCompass();
      await t.sleep(200);
    }

    /* verhält sich wie display.scroll() der Firmware */
    async scrollText(text, t) {
      const s = CalFont.deviceText(text);
      if (s.length === 0) return;
      if (s.length === 1) {
        this.sim.showBits(CalFont.charImage(s));
        await t.sleep(400);
        return;
      }
      for (const frame of CalFont.scrollFrames(s)) {
        t.check();
        this.sim.showColumns(frame);
        await t.sleep(150);
      }
    }
  }

  window.CalRuntime = { CalliopeSim, Runtime, RadioBus, toText, RUNTIMES };
})();


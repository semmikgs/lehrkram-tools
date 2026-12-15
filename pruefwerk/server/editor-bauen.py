#!/usr/bin/env python3
"""Baut aus Scratchiope (kgs-digital: informatik/tools/Scratchiope.html) die Teile für Prüfwerk:

  lib/blockly.js        Blockly + deutsche Texte
  lib/calliope.js       Schrift, Klänge, Blöcke, Simulator/Interpreter (für Editor UND Auswertung)
  editor/editor.js      Toolbox-Plugin + Start der Prüfungsfassung (ohne Erweiterungen, Dateimenü, USB)
  editor/editor.css     Aussehen von Scratchiope
  editor/index.html     Seite der Prüfungsfassung (die Brücke zur Prüfung steht in editor/bruecke.js)

Aufruf: python3 server/editor-bauen.py /pfad/zu/Scratchiope.html
Danach mit node server/tests/bewertung-test.js prüfen.
"""
import re
import sys
import pathlib

h = pathlib.Path(__file__).resolve().parent.parent
quelle = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '../../kgs-digital/informatik/tools/Scratchiope.html').read_text(encoding='utf8')

teile = {}
for m in re.finditer(r'<script[^>]*>(.*?)</script>', quelle, re.S):
    body = m.group(1)
    name = re.match(r'\s*/\*\s*([^*]+?)\s*\*/', body).group(1)
    teile[name] = body


def ersetze(text, alt, neu, anzahl=1):
    if text.count(alt) != anzahl:
        raise SystemExit(f'Stelle nicht eindeutig gefunden ({text.count(alt)}x): {alt[:70]!r}')
    return text.replace(alt, neu)


# ---------- lib/blockly.js ----------
(h / 'lib' / 'blockly.js').write_text(teile['blockly_compressed.js'] + '\n' + teile['msg/de.js'], encoding='utf8')

# ---------- lib/calliope.js ----------
runtime = ersetze(teile['src/runtime.js'],
                  'window.CalRuntime = { CalliopeSim, Runtime, RadioBus, toText };',
                  'window.CalRuntime = { CalliopeSim, Runtime, RadioBus, toText, RUNTIMES };')
kopf = '/* Teile von Scratchiope (Calliope-Blöcke), automatisch übernommen von server/editor-bauen.py */\n'
(h / 'lib' / 'calliope.js').write_text(kopf + '\n'.join([teile['src/font.js'], teile['src/sounds.js'], teile['src/blocks.js'], runtime]), encoding='utf8')

# ---------- editor/editor.js ----------
main = teile['src/main.js']
main = ersetze(main, '  CalJacdac.defineBlocks();\n', '')
main = ersetze(main, "  const jacdac = new CalJacdac.JacdacHub(document.getElementById('jdCards'));", '  const jacdac = null;')
main = ersetze(main, "  workspace.registerToolboxCategoryCallback('CAL_JACDAC', () => CalJacdac.flyout(jacdac.active));\n", '')
main = ersetze(main, "  workspace.registerButtonCallback('CAL_JACDAC_PICK', () => openExtensionDialog());\n", '')
main = ersetze(main, '  workspace.updateToolbox(CalBlocks.toolbox);',
               "  workspace.updateToolbox({ kind: 'categoryToolbox', contents: CalBlocks.toolbox.contents.filter(c => c.custom !== 'CAL_JACDAC') });")
main = ersetze(main, '  Blockly.serialization.workspaces.load(CalBlocks.starter, workspace);\n', '')
a = main.index('  /* ---------- Erweiterungen wählen ---------- */')
e = main.index('  /* ---------- Start / Stopp ---------- */')
main = main[:a] + '  /* Prüfungsfassung: keine Erweiterungen */\n  app.activateUsedModules = () => {};\n  app.jacdacActive = () => [];\n  app.setJacdacModules = () => {};\n\n' + main[e:]
main = ersetze(main, '  CalProject.init(window.calApp);\n  CalDevice.init(window.calApp);', '  PruefwerkEditor.init(window.calApp);')
(h / 'editor' / 'editor.js').write_text('/* Prüfungsfassung von Scratchiope, automatisch erzeugt von server/editor-bauen.py */\n'
                                       + teile['continuous-toolbox.js'] + '\n' + main, encoding='utf8')

# ---------- editor/editor.css + index.html ----------
css = re.search(r'<style>(.*?)</style>', quelle, re.S).group(1)
css += """
/* Prüfwerk */
.pwTitel{font-weight:700;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:46vw}
.pwStatus{margin-left:auto;font-size:13px;opacity:.9;white-space:nowrap}
.pwSperre{position:fixed;inset:0;background:rgba(255,255,255,.75);display:flex;align-items:center;justify-content:center;font:600 18px system-ui,sans-serif;color:#333;z-index:50}
"""
(h / 'editor' / 'editor.css').write_text(css, encoding='utf8')

seite = re.sub(r'<script[^>]*>.*?</script>', '', quelle, flags=re.S)
seite = re.sub(r'<style>.*?</style>', '<link rel="stylesheet" href="editor.css">', seite, count=1, flags=re.S)
kopfzeile_alt = re.search(r'<div class="menuWrap">.*?</button>\s*</header>', seite, re.S).group(0)
seite = seite.replace(kopfzeile_alt, '<div id="pwTitel" class="pwTitel">Prüfung</div>\n  <div class="hint">Tipp: Ein Skript anklicken startet es.</div>\n  <span id="pwStatus" class="pwStatus" aria-live="polite"></span>\n</header>')
seite = re.sub(r'<details class="inputs panel" id="jdPanel" hidden>.*?</details>\s*', '', seite, flags=re.S)
seite = re.sub(r'<title>.*?</title>', '<title>Scratchiope – Prüfung</title>', seite, flags=re.S)
seite = seite.replace('Calliope-Blöcke\n  </div>', 'Scratchiope\n  </div>', 1)
skripte = '\n'.join(f'<script src="{s}"></script>' for s in ['../lib/blockly.js', '../lib/calliope.js', 'bruecke.js', 'editor.js'])
seite = seite.replace('</body>', skripte + '\n</body>')
(h / 'editor' / 'index.html').write_text(seite, encoding='utf8')

for p in ['lib/blockly.js', 'lib/calliope.js', 'editor/editor.js', 'editor/editor.css', 'editor/index.html']:
    print(f'{p:22s} {(h / p).stat().st_size // 1024:6d} KB')

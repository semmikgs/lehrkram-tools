#!/usr/bin/env python3
"""Baut die Demo von Prüfwerk mit simuliertem Server (Option "Development") in einen Ordner:
  <ziel>/index.html, shell.js, shell.css, vorlage.js, demo-mock.js und app/ (das echte Tool)
Aufruf: python3 server/demo/demo-bauen.py <ziel> <vorlage.json>
Die Vorlage (mit Lösungen) liegt bewusst NICHT im Repo (öffentlich) – Pfad angeben.
Wird nicht ausgeliefert (liegt unter server/)."""
import json, pathlib, re, shutil, sys

h = pathlib.Path(__file__).resolve().parent.parent.parent
demo = h / 'server' / 'demo'
ziel = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/pruefwerk-demo')
if ziel.exists():
    shutil.rmtree(ziel)
app = ziel / 'app'
for rel in ['index.html', 'schueler.js', 'stil.css', 'lehrer/index.html', 'lehrer/lehrer.js', 'lehrer/lehrer.css', 'lehrer/pdf.js',
            'lehrer/pruefer.html', 'lehrer/pruefer.js', 'editor/index.html', 'editor/editor.js', 'editor/editor.css', 'editor/bruecke.js',
            'lib/blockly.js', 'lib/calliope.js', 'lib/bewertung.js', 'lib/jspdf.umd.min.js']:
    q = h / rel
    z = app / rel
    z.parent.mkdir(parents=True, exist_ok=True)
    if rel.endswith('.html'):
        tiefe = rel.count('/')
        text = q.read_text(encoding='utf8').replace('<script src="/lib/lehrkram.js"></script>',
                                                    '<script src="' + '../' * (tiefe + 1) + 'demo-mock.js"></script>')
        text = text.replace('href="/konto/#gruppen"', 'href="#"').replace('href="/konto/"', 'href="#"')
        z.write_text(text, encoding='utf8')
    else:
        shutil.copy(q, z)
shutil.copy(demo / 'shell.html', ziel / 'index.html')
for f in ['shell.js', 'shell.css', 'demo-mock.js']:
    shutil.copy(demo / f, ziel / f)
vorlage = json.loads(pathlib.Path(sys.argv[2]).read_text(encoding='utf8'))
(ziel / 'vorlage.js').write_text('window.PW_DEMO_VORLAGE = ' + json.dumps(vorlage, ensure_ascii=False) + ';\n', encoding='utf8')
groesse = sum(p.stat().st_size for p in ziel.rglob('*') if p.is_file())
print('Demo gebaut:', ziel, round(groesse / 1024), 'KB')

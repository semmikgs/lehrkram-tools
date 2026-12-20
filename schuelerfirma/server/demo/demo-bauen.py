#!/usr/bin/env python3
"""Baut die Demo (Option "Development"): Kasse und Verwaltung als je eine HTML-Datei mit
simuliertem Server (demo-mock.js). Beide Seiten teilen sich die Daten im Browser.

Aufruf: python3 server/demo/demo-bauen.py ZIELORDNER
Ergebnis: ZIELORDNER/index.html (Kasse) und ZIELORDNER/verwaltung.html
"""
import re, sys, pathlib

h = pathlib.Path(__file__).resolve().parent.parent.parent
ziel = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else h / 'server' / 'demo' / 'ausgabe')
ziel.mkdir(parents=True, exist_ok=True)
mock = (h / 'server' / 'demo' / 'demo-bilder.js').read_text() + '\n' + (h / 'server' / 'demo' / 'demo-mock.js').read_text()

DEMO_CSS = """
.demo-kopf{min-height:56px;display:flex;align-items:center;gap:8px;padding:6px 12px;background:var(--lk-haupt);color:var(--lk-auf-haupt);flex-wrap:wrap}
.demo-marke{font-size:17px;white-space:nowrap}.demo-marke b{font-size:19px;margin-right:4px}
.demo-schild{background:var(--lk-akzent);color:#1f2933;border-radius:6px;padding:2px 8px;font-size:13px;font-weight:800;margin-left:6px}
.demo-info{margin-left:auto;font-size:14px;white-space:nowrap;opacity:.95}
.demo-k{border:0;border-radius:10px;padding:8px 12px;font-weight:700;cursor:pointer;background:rgba(255,255,255,.18);color:inherit;white-space:nowrap;min-height:40px;text-decoration:none;display:inline-flex;align-items:center}
.demo-k.aus{background:#b3261e}
.demo-ansicht{display:inline-flex;align-items:center;gap:6px;font-size:14px;font-weight:600}
.demo-ansicht select{font:inherit;padding:6px 8px;border-radius:8px;border:0}
.demo-codes{margin-top:14px;padding:12px;border-radius:12px;background:color-mix(in srgb,var(--lk-akzent) 20%,var(--lk-flaeche));display:flex;flex-wrap:wrap;gap:6px}
.demo-codes p{width:100%;margin:0 0 4px;font-size:14px}
@media(max-width:700px){.demo-info{display:none}.demo-marke{font-size:15px}}
"""

FUNKTIONEN = (h / 'verwaltung' / 'funktionen.js').read_text()

def seite(html_datei, css_dateien, js_datei, titel, ersetzungen):
    quelle = html_datei.read_text()
    koerper = re.search(r'<body[^>]*>(.*?)<script src="/lib/lehrkram.js[^"]*">', quelle, re.S).group(1)
    # alle eigenen Skripte der Seite in ihrer Reihenfolge (ohne lehrkram.js und funktionen.js, die kommen vor die Demo)
    eigene = [x for x in re.findall(r'<script src="([^"/][^"]*)"></script>', quelle) if not x.endswith('funktionen.js')]
    js = '\n'.join((html_datei.parent / x).read_text() for x in eigene)
    body_tag = re.search(r'<body[^>]*>', quelle).group(0)
    koerper = re.sub(r'<p class="fuss">.*?</p>', '', koerper, flags=re.S)
    for alt, neu in ersetzungen:
        koerper = koerper.replace(alt, neu)
    css = '\n'.join(c.read_text() for c in css_dateien) + DEMO_CSS
    return f"""<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="robots" content="noindex, nofollow">
<title>{titel}</title>
<style>
{css}
</style>
</head>
{body_tag}
{koerper}
<script>
{FUNKTIONEN}
</script>
<script>
{mock}
</script>
<script>
{js}
</script>
</body>
</html>
"""

(ziel / 'index.html').write_text(seite(h / 'kasse' / 'index.html', [h / 'kasse' / 'kasse.css'], h / 'kasse' / 'kasse.js', 'Schülerfirma-Kasse (Demo)',
                                       [('href="../verwaltung/"', 'href="verwaltung.html"')]))
(ziel / 'verwaltung.html').write_text(seite(h / 'verwaltung' / 'index.html', [h / 'kasse' / 'kasse.css', h / 'verwaltung' / 'verwaltung.css'],
                                            h / 'verwaltung' / 'verwaltung.js', 'Schülerfirma-Verwaltung (Demo)',
                                            [('href="../kasse/"', 'href="index.html"'), ('href="/konto/#gruppen"', 'href="#kassen"')]))
print('geschrieben:', ziel / 'index.html', ziel / 'verwaltung.html')

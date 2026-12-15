#!/usr/bin/env python3
"""Baut demo/kasse-demo.html: eine einzelne Datei mit der echten Kasse (kasse.css, kasse.js)
und dem simulierten Server (demo-mock.js). Aufruf: python3 server/demo/demo-bauen.py [ziel.html]"""
import re, sys, pathlib
h = pathlib.Path(__file__).resolve().parent.parent.parent
seite = (h / 'index.html').read_text()
koerper = re.search(r'<body>(.*?)<script src="/lib/lehrkram.js">', seite, re.S).group(1)
koerper = re.sub(r'<p class="fuss">.*?</p>', '', koerper, flags=re.S)
koerper = koerper.replace('href="verwaltung/"', 'href="#"')
demo_css = """
.demo-kopf{height:56px;display:flex;align-items:center;gap:10px;padding:0 14px;background:var(--lk-haupt);color:var(--lk-auf-haupt);flex-wrap:nowrap;overflow:hidden}
.demo-marke{font-size:17px;white-space:nowrap}.demo-marke b{font-size:19px;margin-right:4px}
.demo-schild{background:var(--lk-akzent);color:#1f2933;border-radius:6px;padding:2px 8px;font-size:13px;font-weight:800;margin-left:6px}
.demo-info{margin-left:auto;font-size:14px;white-space:nowrap;opacity:.95}
.demo-k{border:0;border-radius:10px;padding:8px 12px;font-weight:700;cursor:pointer;background:rgba(255,255,255,.18);color:inherit;white-space:nowrap;min-height:40px}
.demo-k.aus{background:#b3261e}
@media(max-width:700px){.demo-info{display:none}.demo-marke{font-size:15px}}
"""
html = f"""<title>Schülerfirma-Kasse Demo</title>
<meta name="claude:search" content="Demo einer Tablet-Kasse für eine Schülerfirma: Produkte als große Bildkacheln antippen, Bon mit Summe, Bezahlen mit Rückgeldanzeige, Storno und Tagesübersicht. Ein Schalter simuliert WLAN-Ausfall, Verkäufe warten dann im Gerät und werden später abgeglichen. Ähnlich einer Kassen-App bzw. einem Point-of-Sale-System.">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<style>
{(h / 'kasse.css').read_text()}
{demo_css}
</style>
{koerper}
<script>
{(h / 'server' / 'demo' / 'demo-mock.js').read_text()}
</script>
<script>
{(h / 'kasse.js').read_text()}
</script>
"""
ziel = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else h / 'server' / 'demo' / 'kasse-demo.html'
ziel.write_text(html)
print('geschrieben:', ziel, len(html) // 1024, 'KB')

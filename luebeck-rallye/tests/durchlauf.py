"""Spielt die ganze Rallye durch: python3 tests/durchlauf.py <Ordner fuer Bilder> [lib-Ordner]
Braucht playwright. Liefert den Tool-Ordner unter /luebeck-rallye/ und lehrkram.js unter /lib/ aus."""
import sys, os, threading, http.server
from playwright.sync_api import sync_playwright
T = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); aus = sys.argv[1]; lib = sys.argv[2] if len(sys.argv) > 2 else ''
class H(http.server.SimpleHTTPRequestHandler):
    def translate_path(s, p):
        p = p.split('?')[0].split('#')[0]
        if p.startswith('/luebeck-rallye/'): return os.path.join(T, p[16:] or 'index.html')
        return os.path.join(lib, p[5:]) if lib and p.startswith('/lib/') else '/nichts'
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
U = 'http://localhost:%d/luebeck-rallye/' % srv.server_port
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome') if os.path.exists('/usr/bin/google-chrome') else p.chromium.launch()
    c = b.new_context(viewport={'width': 390, 'height': 844}); g = c.new_page(); fehler = []
    g.on('pageerror', lambda e: (fehler.append(str(e)), print('JS:', e))); g.goto(U); g.wait_for_selector('.seal')
    breit = lambda w: (g.evaluate('document.documentElement.scrollWidth') <= 390) or print('ZU BREIT', w)
    bild = lambda n: g.screenshot(path=f'{aus}/{n}.png', full_page=True)
    breit('start'); bild('start')
    g.goto(U + '#kapitel-3'); g.wait_for_timeout(100); assert g.locator('.seal').count() == 7, 'Kapitel 3 darf noch nicht offen sein'
    g.click('a.haupt')
    for i in range(6): breit('intro'); bild(f'intro{i+1}'); g.click('[data-seite="1"]')
    g.wait_for_selector('[data-w=q]')
    for i in range(7):
        for w in 'qb':
            q = g.evaluate(f"(()=>{{const q=Inhalt.kapitel[{i}].{w};return q}})()"); s = f'[data-w={w}]'
            if w == 'q': bild(f'k{i+1}a')
            if q['k'] == 'c': g.click(f'[data-a=c{(q["a"]+1)%3}]{s}'); assert 'Noch nicht' in g.locator('.msg').first.inner_text(); g.click(f'[data-a=c{q["a"]}]{s}')
            if q['k'] == 'm': g.click('[data-a=m1]'); g.click('[data-a=m0]')
            if q['k'] in 'nt': g.fill(f'#f{i}{w}', str(q['a'] if q['k'] == 'n' else q['a'][0].lower())); g.click(f'[data-a=go]{s}')
            if q['k'] == 'o': [g.click(f'[data-a=o{j}]{s}') for j in range(len(q['i']))]; g.click(f'[data-a=go]{s}')
            if q['k'] == 's': [g.click(f'[data-a=s{j}_{x[1]}]{s}') for j, x in enumerate(q['i'])]; g.click(f'[data-a=go]{s}')
            if q['k'] == 'z': [g.click(f'[data-a=z1]{s}') for _ in range(q['d'])]; assert g.locator('.geheim').inner_text() == q['p']; g.click(f'[data-a=go]{s}')
            assert g.evaluate(f"document.querySelectorAll('[data-a]{s}').length") == 0, (i, w)
        g.click('[data-x]'); breit(f'k{i+1}'); g.wait_for_timeout(1400); bild(f'k{i+1}b')
        if i == 2:
            g.goto(U); g.reload(); g.wait_for_selector('.seal'); assert g.locator('.ship.out').count() == 3, 'Spielstand nach Neuladen weg'; bild('start3'); g.goto(U + '#kapitel-3'); g.wait_for_selector('.q.reihe')
        g.click('.q.reihe a.haupt'); g.wait_for_timeout(100)
    g.click('[data-ende="1"]')
    for i, q in enumerate(g.evaluate('Inhalt.quiz')): g.click(f'[data-quiz="{i}_{q[2]}"]')
    breit('ende'); bild('ende'); print(g.locator('.urkunde').inner_text())
    for h in ('buch', 'eltern', 'start'): g.goto(U + '#' + h); g.wait_for_timeout(150); breit(h); bild(h + 'Z')
    g.wait_for_timeout(800); g.reload(); g.wait_for_timeout(800); c.set_offline(True); srv.shutdown(); srv.server_close(); g.reload(); g.wait_for_selector('.seal', timeout=9000)
    print('offline ok, geloeste Schiffe:', g.locator('.ship.out').count(), 'Fehler:', fehler)
    c.set_offline(False); b.close()

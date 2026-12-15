#!/usr/bin/env python3
"""Durchlauf im Browser mit der Demo (simulierter Server).
Aufruf: python3 server/demo/demo-bauen.py /tmp/pruefwerk-demo VORLAGE.json && python3 server/tests/demo-test.py /tmp/pruefwerk-demo VORLAGE-ORDNER
VORLAGE-ORDNER enthält calliope-kl10.json und tests/calliope-kl10-muster.json (nicht im Repo, enthält Lösungen)."""
import functools, http.server, json, pathlib, sys, threading, time
from playwright.sync_api import sync_playwright

wurzel = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/pruefwerk-demo')
bilder = pathlib.Path('/tmp/pw-bilder'); bilder.mkdir(exist_ok=True)
vordir = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else '/home/claude/pw-vorlage')
muster = json.loads((vordir / 'tests' / 'calliope-kl10-muster.json').read_text())
vorlage = json.loads((vordir / 'calliope-kl10.json').read_text())

handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(wurzel))
handler.log_message = lambda *a: None
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8765), handler)
threading.Thread(target=srv.serve_forever, daemon=True).start()

fehler = []
def pruefe(b, text):
    print(('ok     ' if b else 'FEHLER ') + text)
    if not b: fehler.append(text)

with sync_playwright() as p:
    br = p.chromium.launch()
    seite = br.new_page(viewport={'width': 1700, 'height': 1000}, accept_downloads=True)
    konsole = []
    seite.on('console', lambda m: konsole.append(m.type + ': ' + m.text) if m.type in ('error', 'warning') else None)
    seite.on('pageerror', lambda e: konsole.append('pageerror: ' + str(e)))
    seite.goto('http://127.0.0.1:8765/index.html')
    L = seite.frame_locator('#links')
    R = seite.frame_locator('#rechts')

    # Lehrkraft: Arbeit öffnen und starten
    L.locator('.liste .karte').first.click()
    L.locator('#startKnopf').click()
    L.locator('#fJa').click()
    L.locator('#aStatus', has_text='läuft').wait_for()
    pruefe(True, 'Lehrkraft hat die Arbeit gestartet')

    # Schüler 1: anmelden
    R.locator('#codeFeld').fill('DEMO0001')
    R.locator('#codeForm button').click()
    R.locator('#aTitel').wait_for()
    pruefe(R.locator('#aVersion').inner_text() == 'Gruppe A', 'Schüler 1 ist in Gruppe A')
    seite.screenshot(path=str(bilder / '1-theorie.png'))

    # Theorie über die Oberfläche beantworten
    m = muster['muster']['A']['theorie']
    T = {a['id']: a for a in vorlage['inhalt']['versionen']['A']['theorie']}
    def zu(i): R.locator('#nummern button').nth(i).click()
    for i, (tid, a) in enumerate(T.items()):
        zu(i)
        box = R.locator('#aufgabe')
        if a['typ'] == 'einfach':
            text = next(o['text'] for o in a['optionen'] if o['id'] == m[tid])
            box.locator('label', has_text=text).first.click()
        elif a['typ'] == 'mehrfach':
            for oid in m[tid]:
                text = next(o['text'] for o in a['optionen'] if o['id'] == oid)
                box.locator('label', has_text=text).first.click()
        elif a['typ'] == 'zuordnen':
            sels = box.locator('select')
            for j, e in enumerate(a['elemente']):
                sels.nth(j).select_option(m[tid][e['id']])
        elif a['typ'] == 'luecken':
            sels = box.locator('select')
            for j, w in enumerate(m[tid]):
                sels.nth(j).select_option(w)
        elif a['typ'] == 'wert':
            box.locator('input').fill(m[tid])
        elif a['typ'] == 'reihenfolge':
            # mit ↑/↓ in die richtige Reihenfolge bringen
            soll = [next(e['text'] for e in a['elemente'] if e['id'] == x) for x in m[tid]]
            for ziel in range(len(soll)):
                texte = box.locator('.reihe li .txt').all_inner_texts()
                pos = next(k for k in range(ziel, len(texte)) if texte[k] == soll[ziel])
                while pos > ziel:
                    box.locator('.reihe li').nth(pos).locator('button', has_text='↑').click(); pos -= 1
    R.locator('#speicherstand', has_text='gespeichert').wait_for(timeout=10000)
    pruefe(R.locator('#theorieZaehler').inner_text().startswith('11 von 11'), 'alle 11 Theorieaufgaben beantwortet')
    seite.screenshot(path=str(bilder / '2-theorie-fertig.png'))

    # Lehrkraft sieht den Fortschritt
    time.sleep(5.5)
    zeile = L.locator('#liveTabelle tbody tr').first.inner_text()
    pruefe('11/11' in zeile and 'Theorie' in zeile, 'Live-Ansicht zeigt Theorie 11/11: ' + zeile.replace('\t', ' | '))

    # Theorie abschließen → Praxis
    R.locator('#theorieFertigKnopf').click()
    R.locator('#dJa').click()
    R.locator('#teilPraxis').wait_for()
    ed = R.frame_locator('#editor')
    ed.locator('.blocklyMainBackground').wait_for(timeout=20000)
    time.sleep(1.5)
    rahmen = next(f for f in seite.frames if f.url.endswith('editor/index.html'))
    n = rahmen.evaluate('calApp.workspace.getAllBlocks(false).length')
    pruefe(n >= 3, f'Startdatei P1 im Editor geladen ({n} Blöcke)')
    jd = rahmen.evaluate("calApp.workspace.getToolbox().getToolboxItems().map(c => c.getName && c.getName()).join(',')")
    pruefe('Jacdac' not in jd, 'keine Erweiterungen in der Palette: ' + jd)
    seite.screenshot(path=str(bilder / '3-praxis.png'))

    # Praxis: Musterlösungen „programmieren“ (in den Editor laden wie durch Bearbeiten)
    for k, pid in enumerate(['P1', 'P2', 'P3']):
        if k:
            R.locator('#aufgabenwahl button', has_text=pid).click()
            time.sleep(1.2)
        rahmen.evaluate('(p) => { calApp.workspace.clear(); Blockly.serialization.workspaces.load(p.workspace, calApp.workspace); }', muster['muster']['A']['praxis'][pid])
        time.sleep(1.5)
    R.locator('#speicherstand', has_text='gespeichert').wait_for(timeout=10000)
    # zurück zu P1: gespeicherter Stand muss wieder erscheinen
    R.locator('#aufgabenwahl button', has_text='P1').click(); time.sleep(1.2)
    n1 = rahmen.evaluate('calApp.workspace.getAllBlocks(false).length')
    pruefe(n1 > 10, f'P1 nach dem Wechsel mit gespeichertem Programm ({n1} Blöcke)')

    # Abgeben
    R.locator('#abgebenKnopf').click()
    R.locator('#dJa').click()
    R.locator('#fertig').wait_for()
    pruefe('Abgegeben' in R.locator('#fertigText').inner_text(), 'Schüler 1 hat abgegeben')
    seite.screenshot(path=str(bilder / '4-abgegeben.png'))

    # Lehrkraft: automatische Korrektur im Hintergrund
    t0 = time.time()
    L.locator('#liveTabelle tbody tr').first.locator('text=korrigiert').wait_for(timeout=60000)
    pruefe(True, f'automatisch korrigiert nach {time.time() - t0:.1f} s')
    seite.screenshot(path=str(bilder / '5-live.png'))
    L.locator('[data-reiter=korrektur]').click()
    erste = L.locator('#korrTabelle tbody tr').first
    zeile = erste.inner_text()
    pruefe('40/40' in zeile and '\t1\t' in zeile, 'Korrektur: 40/40, Note 1: ' + zeile.replace('\t', ' | '))
    erste.click()
    L.locator('#detail h2').first.wait_for()
    seite.screenshot(path=str(bilder / '6-korrektur.png'))
    # Punkte von Hand ändern
    L.locator('#detail input[aria-label="Punkte P3"]').fill('8')
    time.sleep(1.2)
    pruefe('38/40' in L.locator('#korrTabelle tbody tr').first.inner_text(), 'eigene Punkte überschreiben (38/40)')
    # Programm ansehen
    L.locator('#detail button', has_text='Programm ansehen').first.click()
    L.frame_locator('#progEditor').locator('.blocklyMainBackground').wait_for(timeout=20000)
    time.sleep(1)
    seite.screenshot(path=str(bilder / '7-programm.png'))
    L.locator('#progZu').click()

    # PDF und CSV
    with seite.expect_download() as d:
        L.locator('#detail button', has_text='PDF').first.click()
    pdf = d.value.path()
    pruefe(pathlib.Path(pdf).stat().st_size > 5000, f'PDF der Person ({pathlib.Path(pdf).stat().st_size // 1024} KB)')
    pathlib.Path('/tmp/pw-bilder/einzeln.pdf').write_bytes(pathlib.Path(pdf).read_bytes())
    L.locator('[data-reiter=noten]').click()
    with seite.expect_download() as d:
        L.locator('#csvKnopf').click()
    csv = pathlib.Path(d.value.path()).read_text(encoding='utf-8-sig')
    pruefe('Test 1;A;' in csv and ';38;40;95;1' in csv, 'CSV-Notenliste: ' + csv.splitlines()[1][:80])
    with seite.expect_download() as d:
        L.locator('#spiegelPdfKnopf').click()
    pathlib.Path('/tmp/pw-bilder/spiegel.pdf').write_bytes(pathlib.Path(d.value.path()).read_bytes())
    with seite.expect_download() as d:
        L.locator('#allePdfKnopf').click()
    pruefe(pathlib.Path(d.value.path()).stat().st_size > 5000, 'Alle Arbeiten als PDF')
    seite.screenshot(path=str(bilder / '8-noten.png'))

    # Zurückgeben → Schüler kann weiterarbeiten
    L.locator('[data-reiter=live]').click()
    L.locator('#liveTabelle tbody tr').first.locator('button', has_text='Zurückgeben').click()
    L.locator('#fJa').click()
    R.locator('#dTitel', has_text='Weiterarbeiten').wait_for(timeout=25000)
    pruefe(True, 'Rückgabe kommt beim Schüler an')
    R.locator('#dJa').click()

    # Schüler 2 (Gruppe B) meldet sich an
    seite.locator('#wer').select_option('s2')
    R.locator('#codeFeld').fill('DEMO0002')
    R.locator('#codeForm button').click()
    R.locator('#aVersion').wait_for()
    pruefe(R.locator('#aVersion').inner_text() == 'Gruppe B', 'Schüler 2 ist in Gruppe B')
    seite.screenshot(path=str(bilder / '9-gruppe-b.png'))

    br.close()
    rest = [k for k in konsole if 'favicon' not in k and 'flyoutinflater' not in k]  # Warnung kommt auch im Original-Scratchiope
    pruefe(not rest, 'keine Fehler in der Konsole' + ('' if not rest else ': ' + ' || '.join(rest[:6])))

srv.shutdown()
print('\n' + ('Alles bestanden.' if not fehler else f'{len(fehler)} Fehler'))
sys.exit(1 if fehler else 0)

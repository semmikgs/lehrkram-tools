"""Zwei getrennte Geraete gegen das echte Spielprogramm; Teamcode gegen PostgreSQL (PGHOST/PGPORT zeigen auf eine Testdatenbank mit server/setup.sql)"""
from playwright.sync_api import sync_playwright
import subprocess,os,json,time,atexit
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))));PORT='8797';srv=None
def start():
    global srv;srv=subprocess.Popen(['node','server/spielserver.js'],env=dict(os.environ,PORT=PORT,STATISCH='1'));time.sleep(1)
start();atexit.register(lambda:srv.kill());src=open([f for f in('test/online.py','tests/online.py') if os.path.exists(f)][0]).read();BOT=src.split('BOT="""')[1].split('"""')[0]
def rpc(route):
    fn=route.request.url.split('/rpc/')[1];a=json.loads(route.request.post_data);assert fn.startswith('handballschule_')
    q=lambda v:'null' if v is None else str(v) if isinstance(v,int) else "$q$"+(v if isinstance(v,str) else json.dumps(v))+"$q$"
    r=subprocess.run(['psql','-qAt','-U','postgres','-c','set role anon','-c',f"select to_json({fn}({','.join(k+'=>'+q(v) for k,v in a.items())}))"],capture_output=True,text=True);route.fulfill(status=200 if not r.returncode else 400,content_type='application/json',body=r.stdout.strip() or 'null')
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-sandbox','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'])
    def geraet():
        c=b.new_context(viewport={'width':844,'height':390});c.route('**/rest/v1/rpc/**',rpc);g=c.new_page();g.set_default_timeout(60000);g.on('pageerror',lambda e:print('ERR',e));g.on('console',lambda m:print('LOG',m.text[:160]) if m.type=='error' and 'WebSocket' not in m.text else None);g.add_init_script("window.OHNE_SCHLEIFE=1");g.goto(f'http://localhost:{PORT}/handball/handballschule/');g.wait_for_timeout(400);g.evaluate("APP.opt.grafik='spar';APP.A.stufe(0)");return g
    A,B=geraet(),geraet();print('Server erkannt',A.evaluate("!Netz.demo"),'Impressum sichtbar',A.is_visible('#recht'))
    A.click('#b-direkt');A.click('#b-online');print('Demohinweis weg:','Demo' not in A.inner_text('#online'));A.click('#online .gross');A.wait_for_selector('.okopf b');code=A.inner_text('.okopf b');print('kein Testgegner:','Testgegner' not in A.inner_text('#online'))
    B.click('#b-direkt');B.click('#b-online');B.fill('.ocode',code);B.click('#online .neben .hell');B.wait_for_selector('.okopf b');A.click('#online button:has-text("5/5") >> nth=0');B.wait_for_selector('#online .warn')
    for g in(A,B):g.click('#online .klebt .gross')
    for g in(A,B):g.wait_for_function("APP.ort==='einzug'");g.evaluate(BOT)
    for g in(A,B):g.wait_for_function("APP.ort==='spiel'&&APP.vs.t>3")
    B.context.set_offline(True);B.evaluate("0");A.wait_for_selector('#netzlage:not([hidden])');print('A:',A.inner_text('#netztext'));B.wait_for_function("!document.getElementById('netzlage').hidden");print('B:',B.inner_text('#netztext'));B.context.set_offline(False);t=A.evaluate("APP.vs.t");A.wait_for_function(f"APP.vs.t>{t}+2");print('wieder verbunden, Uhr laeuft, Hinweis weg',B.evaluate("document.getElementById('netzlage').hidden"))
    A.reload();A.wait_for_function("window.APP&&APP.ort==='spiel'");A.evaluate("APP.A.stufe(0)");A.evaluate(BOT);print('Gastgeber nach Neuladen wieder im Spiel')
    A.wait_for_function("APP.ort==='ergebnis'",timeout=200000);B.wait_for_function("APP.ort==='ergebnis'");print(A.inner_text('#ergebnis').replace('\n',' | ')[:110]);print(B.inner_text('#ergebnis').replace('\n',' | ')[:110])
    for g in(A,B):g.click('#nochmal');g.wait_for_selector('.okopf b')
    srv.kill();A.wait_for_timeout(1500);start();A.wait_for_selector('#online .warn',timeout=30000);print('nach Neustart des Programms:',A.inner_text('#online .warn'))
    # Teamcode: anlegen auf A, oeffnen auf B, auf B weiterspielen, A bekommt den neueren Stand
    A.evaluate("clearInterval(LAUF)");B.evaluate("clearInterval(LAUF)");A.click('text=Zurück');A.click('#b-direktzu');A.click('#b-team');A.click('#team .wahl button >> nth=4');A.click('text=Teamcode erstellen');A.wait_for_selector('text=Jetzt aufschreiben');tc=A.inner_text('.tcode');A.evaluate("APP.T().name='Nordlichter'");A.evaluate("APP.tc.sichern()");A.wait_for_timeout(500)
    B.wait_for_timeout(300);B.click('text=Zurück');B.click('#b-direktzu');B.click('#b-team');B.click('#team .wahl button >> nth=4');B.fill('#team input','WURF-AAAA-BBBB-CCCC');B.click('text=Team öffnen');B.wait_for_selector('#team .warn');print(B.inner_text('#team .warn'));B.fill('#team input',tc);B.click('text=Team öffnen');B.click('text=Team laden');B.wait_for_timeout(2500);print('B hat',B.evaluate("APP.T().name"));B.evaluate("APP.T().name='Suedlichter'");print('B sichert',B.evaluate("APP.tc.sichern()"));A.evaluate("APP.T().name='Alt'");A.evaluate("APP.tc.sichern()");A.wait_for_timeout(500);print('A hatte aelteren Stand, bekommt',A.evaluate("APP.T().name"))
    B.click('#team button:has-text("Code zeigen")') if B.query_selector('#team button:has-text("Code zeigen")') else None
    B.click('text=Gespeichertes Team löschen');B.click('text=Wirklich löschen');B.wait_for_selector('text=Gelöscht');print('geloescht, noch in der Datenbank:',subprocess.run(['psql','-qAt','-U','postgres','-c',"select count(*) from handballschule_ablage where stand->'team'->>'name' like '%lichter'"],capture_output=True,text=True).stdout.strip());b.close()

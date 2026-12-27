from playwright.sync_api import sync_playwright
import subprocess,cv2,numpy as np,glob,os,time
[os.remove(f) for f in glob.glob('/tmp/on_*.png')]
sv=subprocess.Popen(['python3','-m','http.server','8126'],stdout=-3,stderr=-3);k=0
BOT="""window.BOT=()=>{const s=APP.vs;if(!s||APP.ort!=='spiel')return;const b=s.ball,z=window.Z=window.Z||{};APP.stick.x=APP.stick.y=0;if(s.ph){if(s.ph.art==='tor'&&s.ph.team===1)APP.zielAn();return}if(b.zust==='hand'&&b.wer<7){const c=s.spieler[b.wer];if(c.k){APP.stick.y=-1;if(!c.wurf&&!APP.ein.wurf&&(s.sieben||Handball.torAbstand(c.x,c.z)<7.7))APP.zielAn();else if(c.wurf&&c.wurf.t>.3||APP.ein.wurf&&!c.wurf&&Math.random()<.05)APP.zielAus();else if(!c.wurf&&Math.random()<.02)APP.passen(s.nachbar(Math.random()<.5?-1:1))}}else{if(APP.ein.wurf)APP.zielAus();if(b.zust==='hand'){const c=s.spieler[b.wer],q=s.spieler[s.aktiv],dx=c.x*.95-q.x,dz=c.z+1-q.z,l=Math.hypot(dx,dz)||1;if(l<4){APP.stick.x=dx/l;APP.stick.y=dz/l}if(c.wurf&&l<3)APP.zielAn()}}};window.LAUF=setInterval(()=>{BOT();APP.takt(.045)},45)"""
import atexit;atexit.register(sv.kill)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-sandbox','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']);c=b.new_context(viewport={'width':844,'height':390})
    def seite():
        g=c.new_page();g.set_default_timeout(60000);g.on('pageerror',lambda e:print('ERR',e));g.on('console',lambda m:print('LOG',m.text[:200]) if m.type=='error' else None);g.add_init_script("window.DEMO=true;window.OHNE_SCHLEIFE=1");g.goto('http://localhost:8126/index.html');g.wait_for_timeout(300);g.evaluate("APP.opt.grafik='spar';APP.A.stufe(0)");return g
    def S(g):
        global k;g.screenshot(path=f'/tmp/on_{k:02d}.png');k+=1
    A=seite();A.click('#b-direkt');A.click('#b-online');A.wait_for_timeout(200);S(A);A.click('#online .gross');A.wait_for_selector('.okopf b');code=A.inner_text('.okopf b');print('Code',code);S(A)
    B=seite();B.evaluate("APP.T().name='Rote Raketen';APP.T().kurz='RAK';Object.assign(APP.T().kits.heim,{f1:'#ff7a1a',m:'laengs'});APP.T().wappen.f2='#d3202f';APP.opt.lernen={kreuzen:8,sperre:4}")
    B.click('#b-direkt');B.click('#b-online');B.fill('.ocode','XXXX');B.click('#online .neben .hell');B.wait_for_selector('#online .warn');print('falsch:',B.inner_text('#online .warn'));B.fill('.ocode',code.lower());B.click('#online .neben .hell');B.wait_for_selector('.okopf b')
    B.click('#online button:has-text("5/5") >> nth=0');A.wait_for_selector('#online .warn');S(A);S(B);print('Lobby A',A.inner_text('.oteams').replace('\n',' | '))
    C=seite();C.evaluate(f"APP.online.auf();APP.online.beitreten('{code}')");C.wait_for_selector('#online .warn');print('Dritter:',C.inner_text('#online .warn'));C.close()
    A.click('#online .klebt .gross');B.wait_for_timeout(300);S(B);B.click('#online .klebt .gross')
    for g in(A,B):g.wait_for_function("APP.ort==='einzug'");g.evaluate(BOT)
    for g in(A,B):g.wait_for_function("APP.ort==='spiel'")
    A.wait_for_timeout(7000);S(A);S(B);print('Stand',A.evaluate("[APP.vs.t,APP.vs.zahl[0].ang,APP.vs.zahl[1].ang]"),B.evaluate("[APP.vs.t,APP.vs.zahl[0].ang,APP.vs.zahl[1].ang]"))
    # Gast laedt neu
    B.reload();A.wait_for_selector('#netzlage:not([hidden])');print('A sieht:',A.inner_text('#netztext'));S(A);B.wait_for_function("window.APP&&APP.vs&&APP.vs.t>0||APP.ort==='spiel'");print('B wieder im Spiel',B.evaluate("APP.ort"));B.evaluate("APP.A.stufe(0)");B.evaluate(BOT);A.wait_for_timeout(5000);print('A',A.evaluate("[APP.ort,document.getElementById('netzlage').hidden,APP.vs&&APP.vs.t]"))
    try:
        A.wait_for_function("APP.ort==='ergebnis'",timeout=150000);B.wait_for_function("APP.ort==='ergebnis'")
    except Exception as e:print('kein Ende',A.evaluate("[APP.ort,APP.vs&&[APP.vs.t,APP.vs.zahl,APP.vs.ph,APP.vs.ball]]"))
    S(A);S(B);print('Ende A',A.inner_text('#ergebnis').replace('\n',' | '));print('Ende B',B.inner_text('#ergebnis').replace('\n',' | '))
    # Revanche und Aufgeben
    for g in(A,B):g.click('#nochmal');g.wait_for_selector('.okopf b')
    A.click('#online button:has-text("10/10")');A.wait_for_timeout(200)
    for g in(A,B):g.click('#online .klebt .gross')
    A.wait_for_function("APP.ort==='spiel'");A.wait_for_timeout(2500);A.click('#raus');S(A);A.click('#netzauf');A.wait_for_function("APP.ort==='ergebnis'");B.wait_for_function("APP.ort==='ergebnis'");print('Aufgegeben A',A.inner_text('#erg-text'),A.inner_text('#erg-tore'),'| B',B.inner_text('#erg-text'),B.inner_text('#erg-tore'))
    A.click('#b-menue');B.click('#nochmal');B.wait_for_timeout(1500);print('B nach Weggang',B.evaluate("APP.ort"),B.inner_text('#online').replace('\n',' | ')[:120]);S(B)
    B.click('#online .klebt .hell') if B.query_selector('#online .klebt') else None
    # Testgegner, Auszeit, Halbzeit
    A.evaluate("clearInterval(LAUF);APP.opt.lernen={kreuzen:8,sperre:4,anstossen:5}");A.click('#b-direkt');A.click('#b-online');A.click('#online .gross');A.click('text=Testgegner');A.wait_for_timeout(200);A.click('#online button:has-text("Spielzüge")');A.wait_for_timeout(200);print('Zugwahl',A.evaluate("APP.ort"));A.click('#z-los');A.click('#online .klebt .gross');A.evaluate("window.LAUF=setInterval(()=>{BOT();APP.takt(.045)},45)");A.wait_for_function("APP.ort==='spiel'&&APP.vs.auszeitGeht()",timeout=90000);A.evaluate("APP.auszeit()");A.wait_for_function("APP.ort==='plan'");A.wait_for_timeout(1500);S(A);A.click('#z-los');A.wait_for_function("APP.ort==='spiel'");A.wait_for_timeout(600);S(A);print('nach Auszeit',A.evaluate("[APP.ort,APP.vs.auszeiten]"))
    # Teamcode
    A.evaluate("clearInterval(LAUF)");A.click('#raus');A.click('#netzauf');A.wait_for_function("APP.ort==='ergebnis'");A.click('#b-menue');A.click('#b-team');A.click('#team .wahl button >> nth=4');S(A);A.click('text=Teamcode erstellen');A.wait_for_selector('.tcode');tc=A.inner_text('.tcode');S(A);A.evaluate("APP.T().name='Nordlichter';APP.opt.lernen.einlaufen=6;APP.tc.sichern()");A.wait_for_timeout(300)
    alt=A.evaluate("Object.fromEntries(Object.entries(localStorage).filter(e=>e[0].startsWith('hbs-ablage')))");D=seite();D.evaluate("a=>{localStorage.removeItem('handballschule')}",alt);D.reload();D.wait_for_timeout(400);print('frisch',D.evaluate("[APP.T().name,APP.opt.teamcode||null]"));D.click('#b-team');D.click('#team .wahl button >> nth=4');D.fill('#team input','WURF-1234');D.click('text=Team öffnen');D.wait_for_timeout(200);print(D.inner_text('#team .warn'));D.fill('#team input',tc.lower().replace('-',' '));D.click('text=Team öffnen');D.wait_for_selector('text=Team laden');S(D);D.click('text=Team laden');D.wait_for_timeout(300);print('geladen',D.evaluate("[APP.T().name,APP.opt.lernen,APP.opt.teamcode.length]"));D.click('#team .gross >> nth=-1')
    b.close()
sv.kill();q=[cv2.imread(f) for f in sorted(glob.glob('/tmp/on_*.png'))]
while len(q)%3:q.append(q[0]*0)
for n in range(0,len(q),9):
    t=q[n:n+9];cv2.imwrite(f'/tmp/ON{n//9}.jpg',np.vstack([np.hstack(t[i:i+3]) for i in range(0,len(t),3)]))

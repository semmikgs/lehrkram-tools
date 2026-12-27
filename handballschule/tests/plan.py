from playwright.sync_api import sync_playwright
import subprocess,cv2,numpy as np,glob,os
[os.remove(f) for f in glob.glob('/tmp/pl_*.png')]
sv=subprocess.Popen(['python3','-m','http.server','8124'],stdout=-3,stderr=-3)
try:
 with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-sandbox'])
    g=b.new_page(viewport={'width':844,'height':390});g.set_default_timeout(90000);g.on('pageerror',lambda e:print('ERR',e));g.add_init_script("window.DEMO=true;window.OHNE_SCHLEIFE=1");g.goto('http://localhost:8124/index.html');g.wait_for_timeout(400)
    g.evaluate("APP.opt.grafik='spar';APP.A.stufe(1);APP.opt.laenge='voll';APP.opt.replay=false;APP.opt.ort='turnhalle';window.f=(s,n=30)=>{for(let i=0;i<s*n;i++)APP.takt(1/n)}")
    k=0
    def S():
        global k;g.wait_for_timeout(150);g.screenshot(path=f'/tmp/pl_{k:02d}.png');k+=1
    g.click('#b-direkt');g.click('#b-start');g.evaluate("f(2)");S();print('leer',g.evaluate("APP.ort"))
    g.click('#planspalte .neben .hell');print('zurueck',g.evaluate("APP.ort"))
    g.evaluate("Object.assign(APP.opt.lernen,{anstossen:4,kreuzen:8,sperre:4,einlaufen:5})")
    g.click('#b-start');g.evaluate("f(2.2)");S();g.click('.pliste button >> nth=5');g.evaluate("f(2)");S();g.click('.pliste button >> nth=4');g.click('.pliste button >> nth=5');g.evaluate("f(2)");S();g.click('.pliste button >> nth=3');S();print('gewaehlt',g.evaluate("APP.plan.gewaehlt()"))
    g.set_viewport_size({'width':390,'height':844});g.evaluate("f(.1)");S();g.set_viewport_size({'width':844,'height':390});g.evaluate("dispatchEvent(new Event('resize'))")
    g.click('#z-los');g.evaluate("f(9)");S();print(g.evaluate("[APP.ort,APP.vs.zuege.map(l=>l.map(z=>z.id))]"))
    # Angriff bis vor das Tor, dann Spielzug ansagen und per Bot laufen
    r=g.evaluate("""()=>{const s=APP.vs,log=[];let n=0;window.weg=[];while(n++<60*60&&!(s.bes===0&&!s.ph&&s.ball.zust==='hand'&&s.ball.z<13.5&&s.ordnung>.6)){const c=s.spieler[s.aktiv];APP.stick.y=s.bes===0&&c.z>13?-1:0;APP.takt(1/30);if(APP.ort!=='spiel')return APP.ort}APP.stick.y=0;return [s.t,s.ball.z,document.querySelector('#zugk').innerText]}""");print(r);S()
    g.dispatch_event('#zugk button >> nth=1','pointerdown');g.evaluate("f(.3)");S()
    r=g.evaluate("""()=>{const s=APP.vs,o=[];let n=0;while(n++<300&&s.zug){const Z=s.zug,c=s.spieler[s.aktiv];if(s.ball.zust==='hand'){const w=Z.z.wege[Z.pass?Z.z.nehmer:Z.z.geber],a=Z.art==='hin'&&0?Z.z.start[Z.z.geber]:w.punkt(Z.phase+.3),dx=a[0]-c.x,dz=a[1]-c.z,l=Math.hypot(dx,dz)||1;APP.stick.x=dx/l;APP.stick.y=dz/l}APP.takt(1/30);if(s.zug&&s.zug.art==='lauf'&&!Z.pass&&Z.phase>Z.z.fenster[0]+.1){o.push(['pass',Z.phase]);window.halt=1;break}}APP.stick.x=APP.stick.y=0;return [o,n,s.zug&&s.zug.art]}""");print(r);S()
    g.evaluate("document.querySelector('#p-links').dispatchEvent(new PointerEvent('pointerdown',{pointerId:7,bubbles:true,cancelable:true}));dispatchEvent(new PointerEvent('pointerup',{pointerId:7}));f(.45)");S()
    print(g.evaluate("[APP.vs.zug&&APP.vs.zug.pass,document.querySelector('#meldung').textContent,document.querySelector('#ansage').textContent]"))
    r=g.evaluate("""()=>{const s=APP.vs;let n=0;while(n++<60*90&&!s.auszeitGeht()){APP.takt(1/30);if(APP.ort!=='spiel')return APP.ort}APP.auszeit();return APP.ort}""");print('auszeit',r);g.evaluate("f(1.5)");S();g.click('.pwahl button >> nth=0');g.click('#z-los');g.evaluate("f(.3)");print(g.evaluate("[APP.ort,APP.vs.ph&&APP.vs.ph.art,APP.pa.taktik,APP.vs.auszeiten]"));S()
    r=g.evaluate("""()=>{const s=APP.vs;let n=0;s.uhr=s.halb-2;while(n++<900&&APP.ort==='spiel'){APP.takt(1/20)}return [APP.ort,document.querySelector('#planspalte h2').textContent]}""");print(r);S();g.click('#z-los');print(g.evaluate("(f(2),[APP.ort,APP.vs.haelfte,APP.vs.auszeiten])"))
    # Trikots zu aehnlich
    g.evaluate("APP.hallenbild();Object.assign(APP.T().kits.heim,{m:'glatt',f1:'#d3202f',f2:'#ffffff',hose:'#17191d'});APP.testspiel()");g.evaluate("f(.1)")
    print(g.evaluate("""(()=>{const t=Team.trikotwahl,o=[],K=(f1,f2,m,hose)=>({m:m||'glatt',f1,f2:f2||'#ffffff',nr:'#fff',hose:hose||'#17191d',arm:false});const P=[['rot/orange',K('#d3202f'),K('#ff7a1a')],['orange/hellgruen',K('#ff7a1a'),K('#8bd450')],['rot/gruen',K('#d3202f'),K('#138a50')],['weiss/gelb',K('#ffffff'),K('#ffd23f')],['blau/hellblau',K('#1d4fd8'),K('#38b6ff')],['schwarz/dunkelblau',K('#17191d'),K('#15263d')],['blau/rot',K('#1d4fd8'),K('#d3202f')],['weiss/schwarz',K('#ffffff'),K('#17191d')],['weiss/grau',K('#ffffff'),K('#c9d2da')],['schwarz/weiss laengs gegen grau',K('#17191d','#ffffff','laengs'),K('#c9d2da')]];return P.map(q=>q[0]+' '+Math.round(Team.unterschied(q[1],q[2]))+(Team.klar(q[1],q[2])?' klar':' AEHNLICH')).join(' | ')})()"""))
    print(g.evaluate("""Liga.VEREINE.flat().map(v=>v.kurz+Math.round(Team.unterschied(Team.STD().kits.heim,v.kit))+Team.trikotwahl(Team.STD(),v.kit,false).vorschlag).join(' ')"""))
    g.evaluate("""(()=>{const v=Object.assign({},Liga.VEREINE[2][0],{kit:{m:'glatt',f1:'#c4202a',f2:'#fff',nr:'#ffffff',hose:'#17191d',arm:false}});v.kit.f2='#ffffff';APP.partie(Object.assign(Liga.Partie({heim:false,gegner:0,G:50,w:{ang:54,abw:54,tor:54},n:10,abw:1}),{halle:0}),v,'Direktspiel')})()""");S();g.click('.pwahl button >> nth=0');S();g.click('.ptrikot .hell');g.click('#z-los');g.evaluate("f(8)");S()
    g.evaluate("APP.teamAuf()");g.click('#team .wahl button >> nth=1');g.evaluate("Object.assign(APP.T().kits.ausw,{m:'glatt',f1:'#ff7a1a',hose:'#17191d'});APP.editor.zeichne();document.querySelector('#team').scrollTop=9999;f(.2)");S();g.click('#team button:has-text("vorschlagen")');g.evaluate("f(.5)");S()
    g.evaluate("APP.trainingAuf();f(.1)");S()
    b.close()
finally:
 sv.kill();q=[cv2.imread(f) for f in sorted(glob.glob('/tmp/pl_*.png'))];q=[cv2.resize(i,(844,390)) if i.shape[0]==390 else cv2.copyMakeBorder(cv2.resize(i,(180,390)),0,0,332,332,cv2.BORDER_CONSTANT) for i in q]
 while len(q)%3:q.append(q[0]*0)
 for n in range(0,len(q),12):
  t=q[n:n+12];cv2.imwrite(f'/tmp/PL{n//12}.jpg',np.vstack([np.hstack(t[i:i+3]) for i in range(0,len(t),3)]))

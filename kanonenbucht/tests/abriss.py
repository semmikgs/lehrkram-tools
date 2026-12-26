import subprocess,time,re
from playwright.sync_api import sync_playwright
src=open('tests/online.py').read();PUMP=re.search(r"PUMP='''(.*?)'''",src,re.S).group(1)
def server(): 
    q=subprocess.Popen(['node','server/spielserver.js'],env={'PORT':'8791','STATISCH':'1','PATH':__import__('os').environ['PATH']},stdout=subprocess.DEVNULL);time.sleep(.8);return q
s=server()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-sandbox'])
    def neu(u):
        g=b.new_context(viewport={'width':844,'height':390}).new_page();g.on('pageerror',lambda e:print('ERR',e));g.add_init_script('window.OHNE_SCHLEIFE=1;const W=WebSocket;window.WS=[];window.WebSocket=class extends W{constructor(...a){super(...a);WS.push(this)}}');g.goto(u);g.evaluate(PUMP);return g
    B='http://127.0.0.1:8791/kanonenbucht/';a=neu(B);a.click('#b-neu');a.wait_for_selector('#lobby:not([hidden])');c=neu(B+'#'+a.inner_text('#lcode'));c.fill('#name2','Mia');c.click('#code-ok');c.wait_for_selector('#lobby:not([hidden])');a.click('#r-modus [data-v=team]');a.click('#b-start');c.wait_for_selector('#hud:not([hidden])');c.wait_for_timeout(2500)
    c.evaluate('WS[WS.length-1].close()');c.wait_for_timeout(150);print('sucht',c.is_visible('#netzinfo'));c.wait_for_timeout(2000);t=c.evaluate('SPIEL.letzt.t');c.wait_for_timeout(500);print('wieder da',c.evaluate('SPIEL.letzt.t')>t,'Verbindungen',c.evaluate('WS.length'),'Hinweis weg',not c.is_visible('#netzinfo'))
    d=c.context.new_page();d.add_init_script('window.OHNE_SCHLEIFE=1');k=c.evaluate("sessionStorage.getItem('kanonenbucht-platz')");d.goto(B);d.evaluate("k=>sessionStorage.setItem('kanonenbucht-platz',k)",k);d.reload();d.wait_for_selector('#hud:not([hidden])');c.wait_for_timeout(1500);print('alter Tab:',c.inner_text('#startfehler'),'Verbindungen',c.evaluate('WS.length'))
    s.terminate();s.wait();time.sleep(1);print('Server aus, A sucht',a.is_visible('#netzinfo'));s=server();a.wait_for_selector('#start:not([hidden])',timeout=9000);print('nach Neustart:',a.inner_text('#startfehler'));b.close()
s.terminate()

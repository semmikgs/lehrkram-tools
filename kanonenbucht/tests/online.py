import sys,time
from playwright.sync_api import sync_playwright
PUMP='''()=>{const S=SPIEL;S._b=S._b||S.A.bild;S.A.bild=()=>{};let l=performance.now();clearInterval(window.pu);window.pu=setInterval(()=>{const n=performance.now();S.takt(Math.min(.1,(n-l)/1000));l=n;if(S.vor){S.ein.ruder=Math.sin(n/2500)*.7;if(Math.random()<.03)S.ein.feuer=Math.random()<.5?1:-1}},33)}'''
def bild(g,k): g.evaluate('()=>{SPIEL.A.bild=SPIEL._b;SPIEL.takt(.02);SPIEL.takt(.02);SPIEL.A.bild=()=>{}}');g.screenshot(path=f'/tmp/O{k}.png')
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-sandbox'])
    def neu(url,w,h,n):
        c=b.new_context(viewport={'width':w,'height':h},has_touch=True);g=c.new_page();g.on('pageerror',lambda e:print('ERR',n,e));g.on('console',lambda m:print('LOG',n,m.text[:200]) if m.type=='error' and 'WebSocket' not in m.text else None);g.add_init_script('window.OHNE_SCHLEIFE=1');g.goto(url);g.evaluate(PUMP);return g
    B='http://127.0.0.1:8790/kanonenbucht/'
    a=neu(B,844,390,'A');a.click('#b-schiff');a.fill('#name','Ole');a.click('#schiff-ok');a.click('#b-neu');a.wait_for_selector('#lobby:not([hidden])');code=a.inner_text('#lcode');print('Code',code,a.url)
    c=neu(B+'#'+code,390,844,'B');c.fill('#name2','Mia <b>');c.click('#code-ok');c.wait_for_selector('#lobby:not([hidden])');a.wait_for_timeout(300);print('A sieht',a.locator('#leute .n').all_inner_texts(),'| B',c.locator('#leute .n').all_inner_texts())
    a.click('#r-modus [data-v=death]');a.click('#r-laenge [data-v=kurz]');a.wait_for_timeout(300);print('B sieht Modus',c.locator('#r-modus [aria-pressed=true]').inner_text(),'Start sichtbar bei B:',c.is_visible('#b-start'));bild(a,0);bild(c,1)
    a.click('#b-start');c.wait_for_selector('#hud:not([hidden])');a.wait_for_timeout(9000);bild(a,2)
    print('gleiche Welt',a.evaluate('SPIEL.letzt.s.map(s=>s.name||s.id).length'),abs(a.evaluate('SPIEL.letzt.t')-c.evaluate('SPIEL.letzt.t'))<.6,'Messung',a.inner_text('#messung'),'Versatz',a.evaluate('JSON.stringify(SPIEL.versatz())'))
    c.click('#ruf');c.click('#signale [data-w=ahoi]');a.wait_for_timeout(500);print('A sieht Ruf',a.locator('.blase:not([hidden])').all_inner_texts())
    c.reload();c.evaluate(PUMP);c.wait_for_selector('#hud:not([hidden])',timeout=5000);print('B nach Neuladen wieder drin')
    c.click('#zahnrad');c.click('#verlassen');c.wait_for_timeout(400);print('B Lobby:',c.inner_text('#warten'));c.click('#b-rein');c.wait_for_selector('#hud:not([hidden])');print('B wieder am Steuer')
    a.wait_for_selector('#ende:not([hidden])',timeout=170000);c.wait_for_selector('#ende:not([hidden])');print('Ende A',a.inner_text('#endetitel'),'| B',c.inner_text('#endetitel'),'nochmal bei B',c.is_visible('#nochmal'),c.is_visible('#naechste'))
    a.click('#nochmal');c.wait_for_selector('#hud:not([hidden])');c.wait_for_timeout(1500);print('Runde 2 t=',c.evaluate('SPIEL.letzt.t'),'vor',c.evaluate('!!SPIEL.vor'))
    a.click('#zahnrad');a.click('#verlassen');a.click('#lobby [data-zurueck]');c.wait_for_timeout(500);c.click('#zahnrad');c.click('#verlassen');c.wait_for_timeout(300);print('B ist jetzt',c.locator('#leute .n').all_inner_texts(),a.url)
    a.click('#b-code');a.fill('#code','ZZZZ');a.click('#code-ok');a.wait_for_timeout(500);print('falscher Code:',a.inner_text('#codefehler'))
    b.close()

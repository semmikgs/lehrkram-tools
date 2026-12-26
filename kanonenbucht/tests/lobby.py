import json,sys
from playwright.sync_api import sync_playwright
AUTO='''([sek,stop])=>{const S=SPIEL,R=Regeln,echt=S.A.bild;S.A.bild=()=>{};for(let i=0;i<sek*30;i++){const v=S.vor,l=S.letzt;if(v&&l){let z={x:0,z:30};if(l.ins){const o=R.INSELN[1];const a=Math.atan2(v.x-o.x,v.z-o.z)+.5;z={x:o.x+Math.sin(a)*(o.r+6),z:o.z+Math.cos(a)*(o.r+6)}}else if(l.tr.length)z=l.tr[0];else z=l.s[l.s.length-1];S.ein.ruder=R.klemm(R.diff(Math.atan2(z.x-v.x,z.z-v.z),v.kurs)*2,-1,1);S.ein.segel=2;S.ein.feuer=i%2?1:-1}
S.takt(1/30);if(!document.getElementById('ende').hidden)break}S.A.bild=echt;for(let i=0;i<4;i++)S.takt(1/30);return JSON.stringify({t:S.letzt.t|0,tp:S.letzt.tp,p:S.letzt.s.map(s=>s.punkte),rest:S.letzt.rest,ins:S.letzt.ins&&S.letzt.ins.map(q=>q.b)})}'''
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-sandbox'])
    def neu(w,h,hash=''):
        c=b.new_context(viewport={'width':w,'height':h},has_touch=True,permissions=['clipboard-read','clipboard-write']);g=c.new_page();g.on('pageerror',lambda e:print('ERR',e));g.on('console',lambda m:print('LOG',m.text[:200]) if m.type=='error' else None);g.add_init_script('window.OHNE_SCHLEIFE=1;window.DEMO=true');g.goto('http://localhost:8123/index.html'+hash);g.evaluate('for(let i=0;i<4;i++)SPIEL.takt(1/15)');return g
    n=0
    def shot(g,k): g.screenshot(path=f'/tmp/L{k}.png')
    g=neu(844,390);shot(g,0);g.click('#b-schiff');g.fill('#name','Ole');g.click('#s-farbe button:nth-child(4)');g.click('#s-muster button:nth-child(4)');g.click('#s-wappen button:nth-child(8)');g.evaluate('for(let i=0;i<2;i++)SPIEL.takt(1/15)');shot(g,1);g.click('#schiff-ok')
    g.click('#b-neu');g.wait_for_timeout(6200);g.click('#r-modus [data-v=insel]');g.click('#r-plaetze [data-v="6"]');g.click('#kopieren');g.wait_for_timeout(200);print(repr(g.evaluate('navigator.clipboard.readText()')),g.inner_text('#kopieren'));shot(g,2)
    g.click('#b-start');print('insel',g.evaluate(AUTO,[28,0]));g.click('#ruf');shot(g,3);print(g.evaluate(AUTO,[900,0]));shot(g,4)
    g.click('#inslobby');g.click('#r-modus [data-v=death]');g.click('#r-laenge [data-v=kurz]');g.click('#b-start');print('death',g.evaluate(AUTO,[25,0]));shot(g,5);print(g.evaluate(AUTO,[900,0]));g.click('#nochmal');print('nochmal',g.evaluate(AUTO,[3,0]));g.click('#zahnrad');g.click('#verlassen')
    g.click('#r-modus [data-v=team]');g.click('#b-start');print('team',g.evaluate(AUTO,[22,0]));shot(g,6);print(g.evaluate(AUTO,[900,0]));g.click('#inslobby');g.click('#r-modus [data-v=schatz]');g.click('#r-teams [data-v=true]');g.click('#b-start');print('schatz-team',g.evaluate(AUTO,[900,0]))
    g=neu(390,844,'#BCDF');print('beitritt',g.input_value('#code'));g.fill('#code','abcd');g.click('#code-ok');print(g.inner_text('#codefehler'));g.fill('#code','bcdf');g.click('#code-ok');g.wait_for_timeout(300);shot(g,7);g.wait_for_timeout(9300);print('master startet',g.evaluate('!document.getElementById("hud").hidden'));g.evaluate(AUTO,[6,0]);shot(g,8)
    b.close()

const R=require('../js/regeln.js');require('../js/bots.js');
for(const [n,b] of [[2,'mutig'],[4,'ruhig'],[4,'mutig'],[4,'wild'],[8,'wild']]) for(let r=0;r<3;r++){
 let seed=r*77+n;const z=()=>{seed=(seed*1664525+1013904223)%4294967296;return seed/4294967296};
 const w=R.Welt({spieler:Array.from({length:n},(_,i)=>({name:'B'+i,bot:b})),wind:r==1,zufall:z});const c={};let fest=0,bytes=0;
 for(let i=0;i<30*900&&!w.ende;i++){w.schritt();if(i%2)continue;const p=w.paket();bytes+=JSON.stringify(p).length;p.ev.forEach(e=>c[e.art]=(c[e.art]||0)+1);for(const s of w.schiffe){if(isNaN(s.x))throw 'nan';if(s.tot<=0&&s.v<.8)fest++}}
 console.log(n,b,'t='+w.t.toFixed(0),w.schiffe.map(s=>s.punkte).join('/'),JSON.stringify(c),'steht%',(fest/(w.t*15*n)*100).toFixed(1),'kB/s',(bytes/w.t/1024).toFixed(1));}

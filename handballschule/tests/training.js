/* Autopilot spielt jede Stufe; dazu gezielte Fehler */
const H=require('../js/regeln.js'),S=require('../js/training.js');
function lauf(a,st,o={}){const T=S.Training(a,st),z={},n=o.n||60;let ok=0;const ROL=a.rollen||['RL','RM','RR'],ID=ROL.reduce((m,r,i)=>(m[r]=i,m),{});
 for(let v=0;v<n;v++){let i=0,war=0;while(!T.fertig&&i++<60*16){const s=T.s,ein={mx:0,mz:0,wurf:false,neuerWurf:false,zx:0,zy:1},p=s.spieler[s.aktiv],r=ROL[s.aktiv],w=a.wege[r],ich=s.ball.zust==='hand'&&s.ball.wer===s.aktiv;
  const b=st===7&&T.art==='b'&&!o.stur;
  if(w){const W=w.w;let k=T.ap&&T.ap.r===r&&T.ap.v===v?T.ap.k:1+W.slice(0,-1).reduce((b,q,i)=>Math.hypot(q[0]-p.x,q[1]-p.z)<Math.hypot(W[b][0]-p.x,W[b][1]-p.z)?i:b,0);while(k<W.length-1&&Math.hypot(W[k][0]-p.x,W[k][1]-p.z)<.6)k++;T.ap={r,k,v};let zx=W[k][0],zz=W[k][1];if(b&&T.phase>.8&&s.aktiv===ID[a.geber]){zx=p.x;zz=6}const dx=zx-p.x,dz=zz-p.z,l=Math.hypot(dx,dz)||1,m=Math.min(1,l/.4)*(o.v||.8);if(st!==3){ein.mx=dx/l*m;ein.mz=dz/l*m}}
  const wann=o.pass===undefined?(a.fenster[0]+a.fenster[1])/2:o.pass;if(st>2&&!T.pass&&!b&&T.phase>=wann)T.passen(ID[o.an||a.nehmer]);
  if(st>4&&ich&&((T.pass&&H.torAbstand(p.x,p.z)<8)||(b&&p.z<8.6)||war)){if(!war)war=s.t;if(s.t-war<.35||!p.wurf){ein.wurf=true;ein.neuerWurf=!p.wurf}[ein.zx,ein.zy]=s.besteEcke()}
  T.schritt(ein)}
  const f=T.fertig||{ok:false,text:'HAENGT phase '+T.phase.toFixed(1)+' fort '+T.fort.toFixed(1)};if(f.ok)ok++;z[f.text]=(z[f.text]||0)+1;T.neu()}
 return `${Math.round(ok/n*100)}%  `+Object.entries(z).sort((a,b)=>b[1]-a[1]).map(e=>e[1]+'x '+e[0]).join(' | ')}
for(const a of S.ABLAEUFE){console.log('==',a.titel);for(let st=2;st<8;st++)console.log(st,lauf(a,st));
 console.log('frueh',lauf(a,4,{pass:a.fenster[0]-.3,n:10}));console.log('spaet',lauf(a,3,{pass:a.fenster[1]+.15,n:10}));console.log('partner',lauf(a,3,{an:(a.rollen||['RL','RM','RR']).find(r=>r!==a.nehmer&&r!==a.geber),n:10}));console.log('stur7',lauf(a,7,{stur:1}));console.log('langsam',lauf(a,2,{v:.22,n:5}));console.log('kein Pass',lauf(a,6,{pass:99,n:5}))}

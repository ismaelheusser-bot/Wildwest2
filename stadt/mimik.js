"use strict";
/* Dusty Gulch – Mimik: Mund beim Reden, Lidschlag, Blick, Brauen und Gesten */
/* Mundformen je Laut: [offen, breit(+) oder rund(-)] */
const LAUT={a:[.95,.1],"ä":[.8,.35],e:[.5,.55],i:[.28,.85],o:[.7,-.75],"ö":[.5,-.7],u:[.35,-1],"ü":[.3,-.95],y:[.3,.3],m:[0,0],b:[0,0],p:[0,0],f:[.1,.15],v:[.1,.15],w:[.12,0],s:[.14,.45],z:[.14,.45],"ß":[.14,.45],c:[.2,.2],h:[.35,.1],l:[.3,.25],r:[.3,.05],n:[.18,.25],t:[.18,.3],d:[.2,.25],k:[.3,.15],g:[.3,.15],j:[.22,.6],x:[.2,.4],q:[.3,-.5]};
const SILBE=.066; /* Sekunden je Buchstabe */
function spricht(f,text){ if(f) f.wort={t:S.zeit,l:text.toLowerCase().replace(/[^a-zäöüß ,.!?…]/g,""),laut:/!/.test(text)?1:.72,frage:/\?/.test(text)}; }
{ const alt=blase; blase=function(f,text,d){ alt(f,text,d); if(f&&f.artU) spricht(f,text); }; }
const gesVon=f=>f.artU.ges||(f.artU.ges=new Float32Array(6));
function mimik(f,dt){ const g=gesVon(f),m=f.mi||(f.mi={lid:1+Math.random()*4,bl:0,sak:0,bx:0,by:0}); const k=1-Math.exp(-dt*20); let mund=0,breit=0,lid=0,braue=0; const held=f===heldF,tot=held?P.tot:f.tot;
  if(tot){ g[0]=lerp(g[0],.35,k*.3); g[1]=0; g[2]=lerp(g[2],.72,k*.3); g[3]=0; g[4]=g[5]=0; if(f.z) f.z.geste=0; return; }
  /* Reden */ let redet=0; const w=f.wort; if(w){ const i=(S.zeit-w.t)/SILBE,c=w.l[Math.floor(i)]; if(c===undefined||i<0){ f.wort=null; } else { redet=/[a-zäöüß]/.test(c)?1:.35; const q=LAUT[c]||[0,0],b=.8+.2*Math.sin(i*.37); mund=q[0]*w.laut*b; breit=q[1]*.8; if(w.frage) braue+=.55*smooth(.4,1,i/w.l.length); } } f.redA=lerp(f.redA||0,redet?1:0,1-Math.exp(-dt*5));
  /* Stimmung */ const zorn=held?(P.ziel>.4||P.box>.5?1:0):f.feind||f.gegner||f.modus==="pruegel"?1:0,angst=!held&&(f.hoch>0||f.duckT>0)?1:0; if(zorn){ braue-=.8; lid+=.2; breit+=.12; } if(angst){ braue+=.9; mund=Math.max(mund,.3); } if((f.zuck||0)>.2||f.stolper>.3||held&&S.zeit-P.treffer<.3){ mund=Math.max(mund,.6); lid=.6; braue=-.5; } if(!held&&f.b&&f.b.ruf>25&&f.d<4&&!zorn) breit+=.35; if(f.art==="rede"&&!w){ mund=Math.max(0,Math.sin(S.zeit*11+f.saat)*Math.sin(S.zeit*3.1+f.saat))*.5; f.redA=1; }
  if(f.redA>.3&&!zorn) braue+=.28*Math.sin(S.zeit*1.7+(f.saat||0));
  /* Lidschlag */ if((m.lid-=dt)<0){ m.lid=redet?1.2+Math.random()*2.6:1.8+Math.random()*4.6; m.bl=.17; } if(m.bl>0){ m.bl-=dt; lid=Math.max(lid,Math.sin(clamp(m.bl/.17,0,1)*Math.PI)*1.15); } if(f.schlaf||f.ko>0&&f.lieg>.4) lid=1.1;
  /* Blick: meist zum Gegenüber, mit kleinen Sprüngen */ if((m.sak-=dt)<0){ m.sak=.5+Math.random()*(redet?1.4:2.4); const weg=Math.random()<(redet?.3:.16); m.bx=weg?(Math.random()<.5?-1:1)*(.45+Math.random()*.4):rnd2()*.1; m.by=weg?-.15+Math.random()*.4:rnd2()*.07; }
  let zx=m.bx,zy=m.by; const o=held?S.redner:P; if(o&&o.p){ const fy=held?P.yaw:f.yaw+(f.kopf||0),a=winkelDiff(fy,Math.atan2(o.p[0]-f.p[0],o.p[2]-f.p[2])); const d=held?entf(o.p,P.p):f.d||9; if(d<6&&Math.abs(a)<1.1) zx=clamp(zx*.5+a*1.5,-1,1); }
  const kb=1-Math.exp(-dt*26); g[0]=lerp(g[0],mund,k); g[1]=lerp(g[1],breit,k); g[2]=lid>g[2]?lerp(g[2],lid,Math.min(1,dt*45)):lerp(g[2],lid,Math.min(1,dt*22)); g[3]=lerp(g[3],clamp(braue,-1,1),1-Math.exp(-dt*8)); g[4]=lerp(g[4],zx,kb); g[5]=lerp(g[5],zy,kb); if(f.z) f.z.geste=f.redA; }
function mimikTakt(dt){ const d=S.dialog; if(d&&d.zeilen&&!d.stumm){ if(d.wi!==d.i){ d.wi=d.i; const z=d.zeilen[d.i]||"",ich=z[0]===">"; if(S.redner) S.redner.wort=null; if(heldF) heldF.wort=null; spricht(ich?heldF:S.redner,z); } } else if(heldF&&heldF.wort&&!d) heldF.wort=null;
  const weit=GX.gut?15:9; for(const f of S.fig){ if(f.weg||f.fremd||!f.artU) continue; if(f.d<weit) mimik(f,dt); else if(f.artU.ges&&f.d>weit+4){ f.artU.ges.fill(0); f.wort=null; } } if(heldF){ heldF.p=P.p; heldF.yaw=P.yaw; heldF.art="steh"; mimik(heldF,dt); hz.geste=heldF.redA||0; } }

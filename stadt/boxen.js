"use strict";
/* Dusty Gulch – Boxen: Schläge, Deckung, Ausweichen, Ausdauer und Gegner */
/* T Dauer in Sekunden, qi Zeitpunkt des Treffers (Anteil), n Schaden, a Ausdauer, w Reichweite */
const SCHLAG={ geradeL:{T:.36,qi:.38,n:5,a:6,w:1.34}, geradeR:{T:.5,qi:.42,n:10,a:11,w:1.38}, hakenL:{T:.54,qi:.44,n:12,a:13,w:1.12}, hakenR:{T:.6,qi:.46,n:13,a:14,w:1.14}, aufL:{T:.56,qi:.46,n:12,a:13,w:1.04}, aufR:{T:.6,qi:.46,n:14,a:15,w:1.06} };
const neuerSchlag=(art,arm,ziel,muede)=>{ const d=SCHLAG[art+arm]; return {art,arm,ziel,t:0,qi:d.qi,T:d.T*(1+(muede||0)*.45),d,muede:muede||0}; };
const nullRe=()=>({y:0,p:0,r:0,k:0,vy:0,vp:0,vr:0,vk:0});
function feder(o,dt){ const n=Math.ceil(dt/.012),h=dt/n; for(let i=0;i<n;i++) for(const q of ["y","p","r","k"]){ const v="v"+q; o[v]+=(-(q==="k"?95:150)*o[q]-(q==="k"?13:14)*o[v])*h; o[q]=clamp(o[q]+o[v]*h,-.95,.95); } }
/* Kopf und Oberkörper reagieren in Schlagrichtung */
function ruck(o,s,k){ const r=o.re||(o.re=nullRe()),sd=s.arm==="L"?1:-1; if(s.art==="gerade"){ r.vp-=10*k; r.vy+=sd*2.2*k; r.vk-=2.6*k; } else if(s.art==="haken"){ r.vy+=sd*11*k; r.vr-=sd*6.5*k; r.vp-=2*k; r.vk+=1*k; } else { r.vp-=14*k; r.vr-=sd*2*k; r.vk-=3.2*k; } }

/* ---------- Spieler ----------
   O linke Faust, P rechte Faust. Allein: Jab und Gerade. Mit A oder D: Haken. Mit S: Aufwärtshaken. Leertaste: ausweichen. */
function schlagArt(){ const T=E.tasten,x=Math.abs(E.x)>.55,y=E.y<-.45; return T.KeyS||y?"auf":T.KeyA||T.KeyD||x?"haken":"gerade"; }
function schlagen(arm){ if(P.tot||S.dialog||P.reitet||S.duell||ZZ.sperre()) return; if(ZZ.m&&ZZ.m.a==='duell') return; if(P.gezogen) ziehen(false); P.boxT=5; if(P.taumel>0) return;
  let art=schlagArt(); if(!arm){ /* Maus und Handy: Kombination Jab, Gerade, Haken, Aufwärtshaken */ const jetzt=S.zeit; P.kombi=jetzt-(P.kombiT||-9)<1?((P.kombi||0)+1)%4:0; P.kombiT=jetzt; arm=["L","R","L","R"][P.kombi]; if(art==="gerade") art=["gerade","gerade","haken","auf"][P.kombi]; }
  if(P.schlag){ if(P.schlag.t>P.schlag.qi*.6) P.naechst=[art,arm]; return; } los1(art,arm); }
function los1(art,arm){ const d=SCHLAG[art+arm],mu=smooth(30,4,P.puste); P.schlag=neuerSchlag(art,arm,null,mu); P.arm=arm; P.puste=Math.max(0,P.puste-d.a); P.pausT=.55; TON.wusch(art==="gerade"?.8:1.1); }
function gegnerVor(max,winkel=1.1){ let b=null,bd=max; for(const f of S.fig){ if(f.tot||f.weg||f.ko>0||f.flug||f.lieg>.3) continue; const dx=f.p[0]-P.p[0],dz=f.p[2]-P.p[2],d=Math.hypot(dx,dz)-(f.gegner===P?.8:0); if(d<bd&&Math.abs(f.y-P.y)<.8&&(f.gegner===P&&d<1.2||Math.abs(winkelDiff(S.cy,Math.atan2(dx,dz)))<winkel)){ bd=d; b=f; } } return b; }
function ausweichen(){ if(P.aus||P.taumel>0) return; const x=(E.tasten.KeyA?1:0)-(E.tasten.KeyD?1:0)||-Math.sign(Math.abs(E.x)>.4?E.x:0); P.aus={t:0,x}; P.puste=Math.max(0,P.puste-5); P.boxT=4; }
function schlagTakt(dt){ if(P.puste===undefined) P.puste=100; P.re=P.re||nullRe(); feder(P.re,dt); P.boxT=Math.max(0,(P.boxT||0)-dt); P.taumel=Math.max(0,(P.taumel||0)-dt); P.pausT=Math.max(0,(P.pausT||0)-dt); if(!P.pausT) P.puste=Math.min(100,P.puste+dt*(P.deckt?11:20)*(P.box>.4?1:.6)); if(P.pruegel=S.fig.find(f=>f.gegner===P&&f.modus==="pruegel")) P.boxT=Math.max(P.boxT,.6);
  if(P.aus){ P.aus.t+=dt/.5; if(P.aus.t>=1) P.aus=null; }
  P.fern=P.pruegel&&Math.hypot(P.pruegel.p[0]-P.p[0],P.pruegel.p[2]-P.p[2])<3?P.pruegel:P.boxT>0?gegnerVor(1.7):null;
  const s=P.schlag; if(s){ const a=s.t; s.t+=dt/s.T; if(a<s.qi&&s.t>=s.qi){ const b=P.fern||gegnerVor(s.d.w,1); if(b){ s.ziel=b; const d=Math.hypot(b.p[0]-P.p[0],b.p[2]-P.p[2]); if(d<s.d.w+.12) boxTreffer(b,P,s); } else losFaust(); } if(P.naechst&&s.t>s.qi+.2){ const n=P.naechst; P.naechst=null; los1(...n); } else if(s.t>=1) P.schlag=null; } }

/* ---------- Treffer ---------- */
const weichtAus=(z,s)=>{ const a=z.aus; if(!a||a.t<.12||a.t>.8) return false; return a.x?s.art!=="haken":s.art!=="auf"; };
function boxTreffer(z,von,s){ const vp=von.p,zp=z.p,dx=zp[0]-vp[0],dz=zp[2]-vp[2],d=Math.hypot(dx,dz)||1,ux=dx/d,uz=dz/d; let n=s.d.n*rnd(.85,1.2)*(1-s.muede*.55)*(von.kraft||1), st=clamp(s.d.n/11,.45,1.3)*(1-s.muede*.4)*(von.kraft||1);
  if(z===P){ if(weichtAus(P,s)) return; if(P.deckt){ TON.block(st); P.re.vk+=1.6*st; P.puste=Math.max(0,P.puste-n*.8); P.leben-=n*.1; P.v[0]+=ux*.7*st; P.v[1]+=uz*.7*st; S.shake=.35; } else { TON.hieb(st); ruck(P,s,st); P.v[0]+=ux*1.7*st; P.v[1]+=uz*1.7*st; S.shake=.7*st+.2; P.leben-=n*.72; P.treffer=S.zeit; SZ.rot=.25+.2*st; if(s.art!=="gerade"&&Math.random()<.28){ P.taumel=.55; P.schlag=null; P.naechst=null; P.wackel=Math.max(P.wackel||0,2.4); } } if(P.leben<=0) spielerKO(ux,uz); anzeige(); return; }
  if(z.fremd){ ZZ.faust(s,n,st,ux,uz); return; } const w=MODELLE[z.typ].f,ort=von===P||z===P?undefined:[z.p[0],z.y+1.5,z.p[2]];
  if(von===P&&w){ /* Sie wehrt sich mit einer Ohrfeige */ if(z.schlag) return; z.schlag={...neuerSchlag("haken","R",P),ohrfeige:1,T:.6}; dreheZu(z,Math.atan2(-dx,-dz),1,1); blase(z,waehleZ(["Fass mich nicht an!","Was fällt dir ein?","Nimm die Hände weg!"])); return; }
  if(z.duell||weichtAus(z,s)) return; z.re=z.re||nullRe();
  if(z.deckT>0&&!z.schlag){ TON.block(st,ort); z.re.vk+=1.4*st; z.sv2=[ux*.8*st,uz*.8*st]; z.faust=(z.faust===undefined?z.faustMax||90:z.faust)-n*.12; return; }
  TON.hieb(st,ort); if(st>.8&&von===P){ S.halt=.045; S.shake=.35; } ruck(z,s,st*1.1); z.sv2=[ux*1.5*st,uz*1.5*st]; z.faust=(z.faust===undefined?z.faustMax||90:z.faust)-n;
  if(von===P&&z.rolle&&z.rolle!=="bruno"&&z.rolle!=="karten"&&!(z.rolle==="waerter"&&G.haft&&G.haft.st==="offen")){ if(z.rolle==="sheriff"){ verbrechen(10,"Den Sheriff schlagen?",true); } blase(z,"He! Bist du verrückt?"); z.duckT=3; z.faust=90; return; }
  if(z.feind){ if(z.faust<=0) verletze(z,999,von===P); return; }
  const max=z.faustMax||90; if(z.faust<=0||(z.faust<max*.22&&s.art!=="gerade"&&Math.random()<.45)){ ko(z,von,s); return; }
  if(s.art!=="gerade"&&Math.random()<.3||z.faust<max*.3&&Math.random()<.35){ z.taumel=rnd(.6,1.1); z.schlag=null; z.folge=null; z.deckT=0; }
  if(von===P){ merken(z,"schlag",-12); const g=z.b&&z.b.freund; if(g&&!g.tot&&!g.weg&&g.b.mut>.62&&g.modus!=="pruegel"&&!(g.ko>0)&&Math.hypot(g.p[0]-z.p[0],g.p[2]-z.p[2])<12){ pruegelBeginn(g,P); blase(g,"Lass meinen Freund in Ruhe!",2); } }
  if(z.modus!=="pruegel") pruegelBeginn(z,von); if(imSaloon(zp)) S.sal.funke=.4; }
function ko(f,von,s){ f.ko=f.rausT?3.4:rnd(8,11); f.fall=s&&s.art==="haken"&&Math.random()<.5||Math.random()<.25?1:-1; f.schlag=null; f.folge=null; f.guard=0; f.taumel=0; setTimeout(()=>{ TON.rumms([f.p[0],f.y,f.p[2]]); if(!drinnen(f.p)) staub(f.p,5,1.1); },420); f.faust=f.faustMax||90; if(von&&von!==P) von.gegner=null;
  if(von===P){ S.halt=.09; S.ko=(S.ko||0)+1; if(f.rolle==="bruno"&&S.wette){ P.geld+=S.wette*2; TON.muenze(); meldung("Bruno liegt am Boden! Wette gewonnen: "+geld(S.wette*2)); S.wette=0; anzeige(); } else meldung(waehleZ(["Er steht so schnell nicht wieder auf.","Er bleibt liegen."])); } }
function spielerKO(){ if(ZZ.spielt()){ P.koF=1; ZZ.gefallen(); return; } P.leben=0; P.tot=.001; P.koF=1; if(S.wette){ meldung("Bruno gewinnt. Dein Einsatz ist weg.",1); S.wette=0; } TON.rumms(); $("ende").firstChild.textContent="K. O. geschlagen"; $("ende").classList.add("an"); setTimeout(()=>{ if(ZZ.spielt()||!P.tot) return; P.tot=0; P.koF=0; P.leben=55; P.p=[SX+2,0,-5]; P.y=0; P.v=[0,0]; S.cy=P.yaw=Math.PI; $("ende").classList.remove("an"); setTimeout(()=>$("ende").firstChild.textContent="Du wurdest erwischt",1300); for(const f of S.fig) if(f.gegner===P) frieden(f); meldung("Jemand hat dich vor die Tür gelegt. Nichts gebrochen."); anzeige(); },3300); }

/* ---------- Gegner ---------- */
function pruegelBeginn(f,g){ if(f.modus!=="pruegel"){ f.vorher=f.modus; if(f.sitzArt===undefined) f.sitzArt=f.art; } f.modus="pruegel"; f.gegner=g; f.st=rnd(.7,1.3); f.abst=1.25; f.re=f.re||nullRe(); f.art="steh"; if(f.fest){ f.warFest=true; f.fest=false; } blase(f,waehleZ(["Das gibt Ärger!","Komm her!","Das hast du nicht umsonst getan!","Du hast es so gewollt."]),2); }
function frieden(f){ f.gegner=null; f.guard=0; f.schlag=null; f.folge=null; f.deckT=0; if(f.warFest){ f.modus="heim"; f.wp=heimWeg(f); } else f.modus=f.vorher==="pruegel"||!f.vorher?"geht":f.vorher; if(f.kn!==undefined) f.kn=naechster(f.p); }
function heimWeg(f){ const h=f.heim,w=[]; if(imSaloon(h)){ if(!imSaloon(f.p)){ w.push([SX,-9.2],[SX,-12.4]); } w.push([SX,clamp(h[2],-19.6,-12.6)]); } w.push([h[0],h[2]]); return w; }
const FOLGEN=[[["gerade","L"]],[["gerade","L"],["gerade","L"]],[["gerade","L"],["gerade","R"]],[["gerade","L"],["gerade","R"],["haken","L"]],[["gerade","R"],["haken","L"]],[["gerade","L"],["auf","R"]],[["haken","L"],["gerade","R"]],[["gerade","L"],["haken","R"]]];
function pruegelTakt(f,dt){ const g=f.gegner; f.guard=lerp(f.guard||0,1,Math.min(1,dt*6)); if(!g||g.tot||g.ko>0||g.flug||g.weg||(g!==P&&g.modus!=="pruegel")||Math.hypot(g.p[0]-f.p[0],g.p[2]-f.p[2])>11){ if(g&&(g.ko>0||g.tot)&&Math.random()<.7) blase(f,waehleZ(["Noch jemand?","Bleib liegen.","Das reicht."])); frieden(f); return; }
  const dx=g.p[0]-f.p[0],dz=g.p[2]-f.p[2],d=Math.hypot(dx,dz)||.01,ux=dx/d,uz=dz/d; dreheZu(f,Math.atan2(dx,dz),dt,10); f.deckT=Math.max(0,(f.deckT||0)-dt); f.taumel=Math.max(0,(f.taumel||0)-dt); if(f.aus&&(f.aus.t+=dt/.5)>=1) f.aus=null; f.um=Math.max(0,(f.um||0)-dt);
  /* Auf Schläge reagieren: decken oder auspendeln */
  const s=g.schlag; if(s&&s!==f.sah&&d<1.6&&s.t<s.qi){ f.sah=s; if(!f.schlag&&!(f.taumel>0)){ const r=Math.random(),k=f.rolle==="bruno"?1.25:1; if(r<.36*k) f.deckT=rnd(.35,.7); else if(r<.5*k) f.aus={t:0,x:s.art==="haken"?0:waehleZ([-1,1])}; } }
  /* Abstand halten, umkreisen, zum Angriff heran */
  const soll=f.taumel>0?1.7:f.folge||f.schlag?.92:f.abst||1.3; let v=clamp((d-soll)*4.5,-1.5,d>2.2?2.8:1.7); if(f.taumel>0) v=Math.min(v,-.7); f.krT=(f.krT||0)-dt; if(f.krT<0){ f.krT=rnd(1,2.6); f.kr=rnd(.2,.75)*(Math.random()<.5?-1:1); f.abst=rnd(1.12,1.42); } let sr=f.folge||f.schlag||f.taumel>0?0:f.kr; if(f.um>0){ sr=f.umS*2; v=Math.min(v,.4); }
  const x0=f.p[0],z0=f.p[2]; f.p[0]+=(ux*v-uz*sr)*dt; f.p[2]+=(uz*v+ux*sr)*dt; f.p[1]=f.y; stoss(f.p,.27,1.7,.5); const vx=(f.p[0]-x0)/Math.max(dt,.001),vz=(f.p[2]-z0)/Math.max(dt,.001); f.sv=Math.hypot(vx,vz); f.mv=lokal(f.yaw,vx,vz); if(d>1.7&&f.sv<.6&&!f.um){ f.steck=(f.steck||0)+dt; if(f.steck>.35){ f.steck=0; f.um=.75; f.umS=f.umS===1?-1:1; } } else f.steck=0;
  f.st-=dt; if(!f.folge&&!f.schlag&&f.st<0&&d<1.75&&!(f.taumel>0)&&!(f.deckT>0)){ f.folge=[...waehleZ(FOLGEN)]; f.st=9; f.folgeT=1.4; }
  if(f.folge){ f.folgeT-=dt; const n=f.folge[0]; if((!f.schlag||f.schlag.t>f.schlag.qi+.28)&&n&&d<SCHLAG[n[0]+n[1]].w+.02){ f.folge.shift(); f.schlag=neuerSchlag(n[0],n[1],g,smooth(.35,.05,(f.faust===undefined?90:f.faust)/(f.faustMax||90))*.7); f.schlag.T*=1.12; TON.wusch(.9,[f.p[0],f.y+1.4,f.p[2]]); } if(!f.folge.length||f.folgeT<0){ f.folge=null; f.st=rnd(.75,1.9)*(f.rolle==="bruno"?.75:1); f.abst=1.42; f.krT=rnd(.8,1.5); } } }
const lokal=(y,vx,vz)=>{ const l=Math.max(.01,Math.hypot(vx,vz)),c=Math.cos(y),s=Math.sin(y); return [(vx*c-vz*s)/l,(vx*s+vz*c)/l]; };
function faustFigur(f,dt){ if(f.re) feder(f.re,dt); if(f.sv2){ f.p[0]+=f.sv2[0]*dt; f.p[2]+=f.sv2[1]*dt; const k=Math.exp(-dt*7); f.sv2[0]*=k; f.sv2[1]*=k; f.p[1]=f.y; if(!f.fest) stoss(f.p,.27,1.7,.5); if(Math.abs(f.sv2[0])+Math.abs(f.sv2[1])<.05) f.sv2=null; }
  const s=f.schlag; if(s){ const a=s.t; s.t+=dt/s.T; if(a<s.qi&&s.t>=s.qi&&s.ziel){ const z=s.ziel,d=Math.hypot(z.p[0]-f.p[0],z.p[2]-f.p[2]); if(d<s.d.w+.12){ if(s.ohrfeige){ TON.klatsch(); ruck(P,s,.8); P.leben=Math.max(5,P.leben-4); S.shake=.7; anzeige(); } else boxTreffer(z,f,s); } } if(s.t>=1) f.schlag=null; } if(f.modus!=="pruegel"&&f.guard) f.guard=Math.max(0,f.guard-dt*3); }
/* Werte für die Körperhaltung */
const ausW=a=>a?Math.sin(Math.min(1,a.t)*Math.PI):0;
function boxZ(z,o,deck){ const w=ausW(o.aus); z.schlag=o.schlag; z.offenHand=o.schlag&&o.schlag.ohrfeige; z.deck=deck; z.weich=o.aus&&o.aus.x?o.aus.x*w:0; z.tief=o.aus&&!o.aus.x?w:0; z.re=o.re; z.mv=o.mv; z.muede=o===P?smooth(35,5,P.puste===undefined?100:P.puste)*.8:o.taumel>0?1:smooth(.4,.1,(o.faust===undefined?90:o.faust)/(o.faustMax||90))*.7; }
function boxAnzeige(){ const g=P.pruegel,an=P.boxT>0&&!P.gezogen&&!S.duell; $("puste").parentNode.style.opacity=an||P.puste<99?1:0; $("puste").style.width=(P.puste===undefined?100:P.puste)+"%"; const e=$("gegner"); e.classList.toggle("an",!!g); if(g){ e.firstChild.textContent=g.name; e.lastChild.firstChild.style.width=Math.max(0,(g.faust===undefined?100:g.faust/(g.faustMax||90)*100))+"%"; } }

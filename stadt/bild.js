"use strict";
/* Dusty Gulch – Bildaufbau: Tageszeit, Schatten, Szene, Nachbearbeitung */
const LICHT={ stunde:16, sonne:[0,1,0], richt:[0,1,0], nacht:0 };
/* Stützpunkte nach Sonnenhöhe: Zenit, Horizont, Sonnenlicht, Umgebungslicht, Boden, Schein */
const HIMMEL=[
  [-.30,[.006,.012,.034],[.020,.030,.060],[.125,.165,.255],[.058,.078,.130],[.024,.026,.034],[0,0,0]],
  [-.10,[.018,.030,.085],[.125,.082,.100],[.09,.11,.17],[.085,.098,.150],[.036,.032,.034],[.10,.04,.02]],
  [ .00,[.075,.120,.260],[.74,.33,.16],[.90,.32,.10],[.20,.20,.27],[.085,.060,.045],[1.1,.42,.12]],
  [ .12,[.110,.210,.430],[.86,.56,.33],[3.3,1.95,1.0],[.33,.37,.47],[.20,.140,.095],[1.0,.52,.22]],
  [ .32,[.105,.250,.560],[.74,.68,.58],[4.3,3.4,2.35],[.40,.49,.63],[.31,.23,.16],[.62,.45,.27]],
  [ .95,[.080,.225,.560],[.60,.68,.74],[5.0,4.25,3.25],[.42,.53,.69],[.38,.29,.21],[.40,.36,.28]]
];
function tageszeit(h){
  const w=(h-6)/12*Math.PI, el=Math.sin(w); const e=el*.93;
  LICHT.stunde=h; const c=Math.cos(w); const sd=V.norm([c*.92,e,.42+.12*c]); LICHT.sonne=sd;
  const k=sd[1]; let i=0; while(i<HIMMEL.length-2&&k>HIMMEL[i+1][0]) i++; const A=HIMMEL[i],B=HIMMEL[i+1],t=clamp((k-A[0])/(B[0]-A[0]),0,1);
  const m=j=>V.mix(A[j],B[j],t); LICHT.zen=m(1); LICHT.hor=m(2); LICHT.col=m(3); LICHT.amb=m(4); LICHT.gnd=m(5); LICHT.glow=m(6);
  LICHT.nacht=smooth(.06,-.12,k); LICHT.richt=k>-.05?V.norm([sd[0],Math.max(sd[1],.045),sd[2]]):V.norm([-sd[0]*.6+.25,Math.max(-sd[1],.35),-.55]);
  if(k<.03&&k>-.05){ LICHT.col=V.mul(LICHT.col,smooth(-.05,.03,k)); } else if(k<=-.05) LICHT.col=V.mul(LICHT.col,smooth(-.05,-.16,k));
  if(typeof wetterLicht==="function") wetterLicht();
}
const SZ={ stat:[], dyn:[], inst:[], figs:[], lampen:[], teil:[], himmel:true, boden:null, wasser:null, dunst:.0016, innen:0, belicht:1, rot:0 };
function bildInit(){
  GX.prog("stat",VS_STAT,FS_STAT); GX.prog("statT",VS_STAT,FS_TIEFE); GX.prog("inst",VS_STAT,FS_STAT,"#define INST\n"); GX.prog("instT",VS_STAT,FS_TIEFE,"#define INST\n");
  GX.prog("boden",VS_BODEN,FS_BODEN); GX.prog("fig",VS_FIG,FS_FIG); GX.prog("figT",VS_FIG,FS_LEER); GX.prog("himmel",VS_VOLL,FS_HIMMEL); GX.prog("teil",VS_PART,FS_PART);
  GX.prog("ao",VS_VOLL,FS_AO); GX.prog("hell",VS_VOLL,FS_HELL); GX.prog("weich",VS_VOLL,FS_WEICH); GX.prog("bild",VS_VOLL,FS_BILD); GX.prog("scharf",VS_VOLL,FS_SCHARF);
  nassInit(); const gl=GX.gl; SZ.pb=gl.createBuffer(); SZ.pv=gl.createVertexArray(); gl.bindVertexArray(SZ.pv); gl.bindBuffer(gl.ARRAY_BUFFER,SZ.pb); gl.bufferData(gl.ARRAY_BUFFER,600*32,gl.DYNAMIC_DRAW);
  for(let i=0;i<2;i++){ gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,i*16); gl.vertexAttribDivisor(i,1); } gl.bindVertexArray(null); SZ.pd=new Float32Array(600*8);
}
function ebenen(m){ const P=[]; for(let i=0;i<3;i++)for(const s of [1,-1]){ P.push([m[3]+s*m[i],m[7]+s*m[4+i],m[11]+s*m[8+i],m[15]+s*m[12+i]]); } return P; }
function sicht(P,a,b){ for(const p of P){ if(p[0]*(p[0]>0?b[0]:a[0])+p[1]*(p[1]>0?b[1]:a[1])+p[2]*(p[2]>0?b[2]:a[2])+p[3]<0) return false; } return true; }
const EINS=M4.id();
function schattenMatrix(mitte,r,s,tief){ const L=LICHT.richt,up=Math.abs(L[1])>.98?[0,0,1]:[0,1,0]; const v0=M4.look(L,[0,0,0],up); const c=M4.dir(v0,mitte),q=2*r/s; const sx=Math.round(c[0]/q)*q,sy=Math.round(c[1]/q)*q;
  const v=new Float32Array(v0); v[12]=-sx; v[13]=-sy; v[14]=-c[2]-tief*.55; return M4.mul(M4.ortho(r,r,0,tief),v); }
function zeichneSzene(vp,schatten,ebene){
  const gl=GX.gl,P=ebenen(vp),T=schatten?"T":""; let u=GX.nutze("stat"+T); gl.uniformMatrix4fv(u.uVP,false,vp); gl.uniformMatrix4fv(u.uMod,false,EINS); if(!schatten) gl.uniform1f(u.uKante,0);
  /* von vorn nach hinten: Verdecktes muss nicht berechnet werden */ if(!schatten&&SZ.auge){ const e=SZ.auge; for(const n of SZ.stat) n.weit=n.fern?1e9:Math.max(n.mn[0]-e[0],0,e[0]-n.mx[0])+Math.max(n.mn[2]-e[2],0,e[2]-n.mx[2]); SZ.stat.sort((a,b)=>a.weit-b.weit); }
  for(const n of SZ.stat){ if(n.nahNur&&n.weit>n.nahNur||n.fernAb&&!(n.weit>n.fernAb)) continue; if(!sicht(P,n.mn,n.mx)||(schatten&&n.fern)) continue; gl.bindVertexArray(n.vao); gl.drawElements(gl.TRIANGLES,n.anz,gl.UNSIGNED_INT,0); }
  for(const d of SZ.dyn){ if(d.aus) continue; gl.uniformMatrix4fv(u.uMod,false,d.m); gl.bindVertexArray(d.n.vao); gl.drawElements(gl.TRIANGLES,d.n.anz,gl.UNSIGNED_INT,0); }
  u=GX.nutze("inst"+T); gl.uniformMatrix4fv(u.uVP,false,vp); const kante=!schatten&&!!GX.z.ms; if(!schatten) gl.uniform1f(u.uKante,kante?1:0); if(kante) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  for(const n of SZ.inst){ const zahl=schatten?(ebene||SZ.drin?0:n.nah||0):n.zahl; if(!zahl||(schatten&&n.klein)||(SZ.drin&&n.klein)) continue; gl.bindVertexArray(n.netz.vao); gl.drawElementsInstanced(gl.TRIANGLES,n.netz.anz,gl.UNSIGNED_INT,0,zahl); }
  if(kante) gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  u=GX.nutze("fig"+T); gl.uniformMatrix4fv(u.uVP,false,vp);
  for(const f of SZ.figs){ const x=f.m[12],y=f.m[13],z=f.m[14],r=f.r||1.4; if(!sicht(P,[x-r,y-.5,z-r],[x+r,y+r*1.7,z+r])) continue; const d=f.d||0; if(schatten&&(d>(ebene?40:22)||(ebene&&SZ.drin))) continue;
    const L=f.modell[schatten?2:d>(SZ.drin?7:GX.gut?15:9)?2:d>(SZ.drin?2.6:GX.gut?4.5:3)?1:0]; gl.uniformMatrix4fv(u.uMod,false,f.m); gl.uniformMatrix4fv(u.uK,false,f.K); gl.uniform2f(u.uFaust,f.faust?f.faust[0]:0,f.faust?f.faust[1]:0); if(!schatten){ const G=d<18&&f.art&&f.art.ges||NULLGES; gl.uniform4f(u.uGes,G[0],G[1],G[2],G[3]); gl.uniform2f(u.uBlick,G[4],G[5]); gl.uniform3fv(u.uPal,f.pal); gl.uniform4fv(u.uArt,f.art); gl.uniform1f(u.uEgo,f.ego||0); } gl.bindVertexArray(L.vao); gl.drawElements(gl.TRIANGLES,L.anz,gl.UNSIGNED_INT,0); }
}
const NULLGES=[0,0,0,0,0,0];
let _bildNr=0;
function zeichne(cam,t){ /* cam: {pos,blick,fov} */
  SZ.auge=cam.pos; const gl=GX.gl,w=GX.breite,h=GX.hoehe,Z=GX.z; const proj=M4.persp(cam.fov,w/h,.12,3200),view=M4.look(cam.pos,cam.blick,[0,1,0]),vp=M4.mul(proj,view); const vd=V.norm(V.sub(cam.blick,cam.pos));
  const r0=15,r1=GX.gut?95:75; const s0=schattenMatrix(V.add(cam.pos,V.mul(vd,10)),r0,GX.sm[0].s,220); if(_bildNr%3===0||!SZ.s1||SZ.sofort) SZ.s1=schattenMatrix(V.add(cam.pos,V.mul(vd,55)),r1,GX.sm[1].s,460);
  const U=GX.uboD; U.set(s0,0); U.set(SZ.s1,16); const S=LICHT; const set=(i,a,b)=>{ U[i]=a[0];U[i+1]=a[1];U[i+2]=a[2];U[i+3]=b; };
  set(32,cam.pos,t); set(36,S.richt,S.nacht); set(40,S.col,SZ.dunst); set(44,S.zen,0); set(48,S.hor,0); set(52,S.amb,0); set(56,S.gnd,0);
  const lp=SZ.lampen.map(l=>{ const k=l.immer?1:S.nacht; return {l,k,d:V.len(V.sub(l.p,cam.pos))}; }).filter(q=>q.k>.02&&q.d<70).sort((a,b)=>a.d-b.d).slice(0,GX.gut?10:6);
  set(60,S.glow,lp.length); set(64,S.sonne,0); lp.forEach((q,i)=>{ set(68+i*4,q.l.p,q.l.r); const fl=.9+.1*Math.sin(t*9+q.l.p[0]*7)*Math.sin(t*13.7+q.l.p[2]); set(108+i*4,V.mul(q.l.c,q.k*fl*smooth(70,45,q.d)),0); });
  dachBild(cam); { const k=WET.k; set(148,[WET.nass,k.regen,k.wolken],k.wind); set(152,[WET.blitz,WET.az,WET.saat],LICHT.mond||0); set(156,[NASS.h[0],NASS.h[1],SPUR.g],SPUR.l.length?1:0); U.set(NASS.m,160); }
  gl.bindBuffer(gl.UNIFORM_BUFFER,GX.ubo); gl.bufferSubData(gl.UNIFORM_BUFFER,0,U);
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2.2,3);
  const SMv=[s0,SZ.s1]; for(let i=0;i<2;i++){ if(i&&_bildNr%3&&!SZ.sofort) continue; const q=GX.sm[i]; gl.bindFramebuffer(gl.FRAMEBUFFER,q.f); gl.viewport(0,0,q.s,q.s); gl.clear(gl.DEPTH_BUFFER_BIT); zeichneSzene(SMv[i],true,i); if(i&&SZ.boden){ gl.useProgram(GX.progs.statT.p); } }
  _bildNr++;
  gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER,Z.ms||Z.farbe.f); gl.viewport(0,0,w,h); gl.clearColor(0,0,0,1); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  zeichneSzene(vp,false,0);
  let u; if(SZ.boden){ u=GX.nutze("boden"); gl.uniformMatrix4fv(u.uVP,false,vp); gl.uniform1f(u.uWelt,SZ.welt); gl.uniform1f(u.uWasser,0); gl.bindVertexArray(SZ.boden.vao); const Q=ebenen(vp); for(const k of SZ.boden.kacheln) if(sicht(Q,k.mn,k.mx)) gl.drawElements(gl.TRIANGLES,k.anz,gl.UNSIGNED_INT,k.ab); gl.drawElements(gl.TRIANGLES,SZ.boden.anz-SZ.boden.rest,gl.UNSIGNED_INT,SZ.boden.rest*4); }
  gl.depthMask(false); u=GX.nutze("himmel"); gl.uniformMatrix4fv(u.uInv,false,M4.inv(vp)); GX.voll();
  gl.enable(gl.BLEND);
  if(SZ.wasser){ gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA); u=GX.nutze("boden"); gl.uniform1f(u.uWasser,1); gl.bindVertexArray(SZ.wasser.vao); gl.drawElements(gl.TRIANGLES,SZ.wasser.anz,gl.UNSIGNED_INT,0); fallZeichnen(vp); }
  const n=Math.min(SZ.teil.length,600); if(n){ gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA); const D=SZ.pd; SZ.teil.slice(0,n).forEach((p,i)=>{ D.set([p.p[0],p.p[1],p.p[2],p.g,p.c[0],p.c[1],p.c[2],p.a],i*8); }); gl.bindBuffer(gl.ARRAY_BUFFER,SZ.pb); gl.bufferSubData(gl.ARRAY_BUFFER,0,D.subarray(0,n*8));
    u=GX.nutze("teil"); gl.uniformMatrix4fv(u.uVP,false,vp); gl.uniform3f(u.uRe,view[0],view[4],view[8]); gl.uniform3f(u.uOb,view[1],view[5],view[9]); gl.bindVertexArray(SZ.pv); gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n); }
  regenZeichnen(vp,view);
  gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
  if(Z.ms){ gl.bindFramebuffer(gl.READ_FRAMEBUFFER,Z.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,Z.farbe.f); gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST); }
  const T=(e,t)=>{ gl.activeTexture(gl.TEXTURE0+e); gl.bindTexture(gl.TEXTURE_2D,t); };
  const ao=GX.gut&&!SZ.ohneAO; T(6,null);T(7,null);T(8,null);T(9,null);
  if(ao){ T(7,Z.td); gl.bindFramebuffer(gl.FRAMEBUFFER,Z.ao.f); gl.viewport(0,0,Z.ao.w,Z.ao.h); u=GX.nutze("ao"); gl.uniformMatrix4fv(u.uPI,false,M4.inv(proj)); gl.uniform2f(u.uPS,proj[0]*.5,proj[5]*.5); GX.voll(); }
  gl.viewport(0,0,Z.b1.w,Z.b1.h); T(6,Z.farbe.t); gl.bindFramebuffer(gl.FRAMEBUFFER,Z.b1.f); GX.nutze("hell"); GX.voll();
  u=GX.nutze("weich"); T(6,Z.b1.t); gl.bindFramebuffer(gl.FRAMEBUFFER,Z.b2.f); gl.uniform2f(u.uD,1.3/Z.b1.w,0); GX.voll(); T(6,Z.b2.t); gl.bindFramebuffer(gl.FRAMEBUFFER,Z.b1.f); gl.uniform2f(u.uD,0,1.3/Z.b1.h); GX.voll();
  const so=SZ.ohneStr?null:strahlen(vp); T(12,null); if(so){ T(7,Z.td); gl.bindFramebuffer(gl.FRAMEBUFFER,Z.b2.f); u=GX.nutze("strahl"); gl.uniform3f(u.uSonne,...so); gl.uniform3f(u.uFarbe,...V.mul(V.add(S.glow,V.mul(S.col,.12)),.34)); GX.voll(); T(12,Z.b2.t); }
  gl.bindFramebuffer(gl.FRAMEBUFFER,Z.ldr.f); gl.viewport(0,0,w,h); T(6,Z.farbe.t); T(8,Z.ao.t); T(9,Z.b1.t); u=GX.nutze("bild"); gl.uniform1f(u.uExp,SZ.belicht); gl.uniform1f(u.uMitStr,so?1:0); gl.uniform1f(u.uMitAO,ao?1:0); gl.uniform4f(u.uRot,.35,.02,.0,SZ.rot); GX.voll();
  gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.viewport(0,0,GX.aus[0],GX.aus[1]); T(6,Z.ldr.t); u=GX.nutze("scharf"); gl.uniform1f(u.uGlatt,Z.ms?0:1); gl.uniform1f(u.uSch,w>=GX.aus[0]*.98?.1:.15); GX.voll();
  T(6,null);T(7,null);T(8,null);T(9,null);T(12,null); SZ.vp=vp; GX.zaun=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0); gl.flush();
}
/* Ist die Grafikkarte mit dem letzten Bild noch beschäftigt? Dann kein neues Bild in die Schlange stellen. */
function grafikBelegt(){ const gl=GX.gl; if(!GX.zaun) return false; const s=gl.clientWaitSync(GX.zaun,0,0); if(s===gl.TIMEOUT_EXPIRED) return true; gl.deleteSync(GX.zaun); GX.zaun=null; return false; }

"use strict";
/* Dusty Gulch – Menschen und Pferde
   Körper, Kleider und Gesichter werden aus Formeln (Distanzfeldern) modelliert, zu Netzen gemacht und mit einem Skelett bewegt. */

/* ---------- Formeln ---------- */
const smin=(a,b,k)=>{ const h=Math.max(k-Math.abs(a-b),0)/k; return Math.min(a,b)-h*h*k*.25; };
const smax=(a,b,k)=>-smin(-a,-b,k);
function ell(x,y,z,cx,cy,cz,rx,ry,rz){ x-=cx;y-=cy;z-=cz; const a=Math.hypot(x/rx,y/ry,z/rz),b=Math.hypot(x/(rx*rx),y/(ry*ry),z/(rz*rz)); return b<1e-9?-Math.min(rx,ry,rz):a*(a-1)/b; }
const kug=(x,y,z,cx,cy,cz,r)=>Math.hypot(x-cx,y-cy,z-cz)-r;
function kap(x,y,z,ax,ay,az,bx,by,bz,r0,r1){ const px=x-ax,py=y-ay,pz=z-az,dx=bx-ax,dy=by-ay,dz=bz-az; const t=clamp((px*dx+py*dy+pz*dz)/(dx*dx+dy*dy+dz*dz),0,1); return Math.hypot(px-dx*t,py-dy*t,pz-dz*t)-(r0+(r1-r0)*t); }
function qua(x,y,z,cx,cy,cz,hx,hy,hz,r){ const a=Math.abs(x-cx)-hx+r,b=Math.abs(y-cy)-hy+r,c=Math.abs(z-cz)-hz+r; return Math.hypot(Math.max(a,0),Math.max(b,0),Math.max(c,0))+Math.min(Math.max(a,b,c),0)-r; }
function n3(x,y,z){ const i=Math.floor(z),f=z-i,g=f*f*(3-2*f); return lerp(vn(x+i*37.3,y+i*17.7),vn(x+(i+1)*37.3,y+(i+1)*17.7),g)-.5; }

/* ---------- Netz aus Distanzfeld (Surface Nets) ---------- */
function formen(sdf,lo,hi,s){
  const nx=Math.ceil((hi[0]-lo[0])/s)+1,ny=Math.ceil((hi[1]-lo[1])/s)+1,nz=Math.ceil((hi[2]-lo[2])/s)+1,g=new Float32Array(nx*ny*nz),B=4;
  for(let k=0;k<nz;k+=B)for(let j=0;j<ny;j+=B)for(let i=0;i<nx;i+=B){
    const d=sdf(lo[0]+(i+1.5)*s,lo[1]+(j+1.5)*s,lo[2]+(k+1.5)*s), weit=Math.abs(d)>s*B*1.5;
    for(let c=k;c<Math.min(k+B,nz);c++)for(let b=j;b<Math.min(j+B,ny);b++)for(let a=i;a<Math.min(i+B,nx);a++) g[a+nx*(b+ny*c)]=weit?d:sdf(lo[0]+a*s,lo[1]+b*s,lo[2]+c*s);
  }
  const P=[],N=[],I=[],id=new Int32Array(nx*ny*nz).fill(-1),e=s*.35;
  const KA=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
  const sx=1,sy=nx,sz=nx*ny,q=new Float32Array(8);
  for(let c=0;c<nz-1;c++)for(let b=0;b<ny-1;b++)for(let a=0;a<nx-1;a++){
    const o=a+nx*(b+ny*c); let m=0; for(let v=0;v<8;v++){ q[v]=g[o+(v&1)+((v>>1)&1)*sy+(v>>2)*sz]; if(q[v]<0)m++; } if(m===0||m===8) continue;
    let x=0,y=0,z=0,n=0; for(const [u,v] of KA) if((q[u]<0)!==(q[v]<0)){ const t=q[u]/(q[u]-q[v]); x+=lerp(u&1,v&1,t); y+=lerp((u>>1)&1,(v>>1)&1,t); z+=lerp(u>>2,v>>2,t); n++; }
    x=lo[0]+(a+x/n)*s; y=lo[1]+(b+y/n)*s; z=lo[2]+(c+z/n)*s;
    let G; for(let w=0;w<2;w++){ const d=sdf(x,y,z); G=V.norm([sdf(x+e,y,z)-sdf(x-e,y,z),sdf(x,y+e,z)-sdf(x,y-e,z),sdf(x,y,z+e)-sdf(x,y,z-e)]); if(!w){ const f=clamp(d,-s*.6,s*.6); x-=G[0]*f; y-=G[1]*f; z-=G[2]*f; } }
    id[o]=P.length/3; P.push(x,y,z); N.push(G[0],G[1],G[2]);
  }
  const Q=(a,b,c,d,f)=>{ if(a<0||b<0||c<0||d<0) return; f?I.push(a,b,c,a,c,d):I.push(a,c,b,a,d,c); };
  for(let c=1;c<nz-1;c++)for(let b=1;b<ny-1;b++)for(let a=1;a<nx-1;a++){ const o=a+nx*(b+ny*c),i=g[o]<0;
    if(i!==(g[o+sx]<0)) Q(id[o-sy-sz],id[o-sz],id[o],id[o-sy],i);
    if(i!==(g[o+sy]<0)) Q(id[o-sx-sz],id[o-sx],id[o],id[o-sz],i);
    if(i!==(g[o+sz]<0)) Q(id[o-sx-sy],id[o-sy],id[o],id[o-sx],i); }
  return {P,N,I};
}
/* Drehteil mit freier Verformung – für Hüte */
function hutform(prof,n,fn){ const P=[],N=[],I=[],m=prof.length; const at=(j,w)=>{ const [r,y]=prof[j]; return fn(Math.sin(w)*r,y,Math.cos(w)*r,r,w); };
  for(let j=0;j<m;j++)for(let i=0;i<=n;i++){ const w=i/n*TAU,p=at(j,w),a=at(j,w+.02),b=at(j,w-.02),c=at(Math.min(j+1,m-1),w),d=at(Math.max(j-1,0),w); let q=V.norm(V.cross(V.sub(a,b),V.sub(c,d))); P.push(...p); N.push(...q); }
  for(let j=0;j<m-1;j++)for(let i=0;i<n;i++){ const a=j*(n+1)+i,b=a+1,c=a+n+1,d=c+1; I.push(a,b,d,a,d,c); } return {P,N,I}; }

/* ---------- Skelett Mensch ---------- */
const ARM=[Math.sin(.7),-Math.cos(.7)], J={ hueft:[0,.98,0], brust:[0,1.14,0], hals:[0,1.52,-.012] };
for(const [k,s] of [["L",1],["R",-1]]){ J["s"+k]=[.172*s,1.422,-.014]; J["e"+k]=[(.172+.285*ARM[0])*s,1.422+.285*ARM[1],-.02]; J["h"+k]=[(.172+.54*ARM[0])*s,1.422+.54*ARM[1],-.006]; J["f"+k]=[(.172+.72*ARM[0])*s,1.422+.72*ARM[1],.002];
  J["o"+k]=[.092*s,.94,0]; J["k"+k]=[.1*s,.5,.012]; J["a"+k]=[.104*s,.085,-.022]; J["z"+k]=[.118*s,.03,.13]; }
/* 0 Hüfte 1 Brust 2 Kopf | 3 4 5 linker Arm | 6 7 8 rechter Arm | 9 10 11 linkes Bein | 12 13 14 rechtes Bein */
const KNOCHEN=[["hueft",[0,1.1,0]],["brust",[0,1.42,0]],["hals",[0,1.72,0]],["sL","eL"],["eL","hL"],["hL","fL"],["sR","eR"],["eR","hR"],["hR","fR"],["oL","kL"],["kL","aL"],["aL","zL"],["oR","kR"],["kR","aR"],["aR","zR"]].map(([a,b])=>[J[a],typeof b==="string"?J[b]:b]);
function gewichte(x,y,z,art){
  const w=[]; if(art==="kopf") return [[2,1]]; if(typeof art==="number") return [[art,1]];
  for(let i=0;i<15;i++){ if(art==="rumpf"&&i>2&&i<9&&i!==3&&i!==6) continue; if(art==="hand"&&!(i===4||i===5||i===7||i===8)) continue;
    const [a,b]=KNOCHEN[i]; let d=kap(x,y,z,...a,...b,0,0); if(i===0) d=Math.max(d-.09,.012); if(i===1) d=Math.max(d-.115,.012); if(i===2&&y<1.5) d+=.1;
    if((i===3||i===6)&&Math.abs(x)<.13) d+=.12;
    if(i>8&&x*(i<12?1:-1)<-.01) d+=.12; if(i>8&&y>1) d+=(y-1)*.6;
    w.push([i,1/Math.pow(d+.012,5)]); }
  if(art==="rock"){ const t=smooth(1.0,.55,y),l=smooth(-.1,.1,x); return [[0,1-t*.72],[9,t*.72*l*.8],[12,t*.72*(1-l)*.8],[10,t*.72*l*.2*smooth(.6,.2,y)],].filter(q=>q[1]>0); }
  w.sort((a,b)=>b[1]-a[1]); return w.slice(0,4);
}

/* ---------- Körperteile ---------- */
const spiegeln=x=>Math.abs(x);
function rumpf(x,y,z,f){ const a=spiegeln(x);
  let d=f?ell(x,y,z,0,1.31,-.004,.138,.175,.1):ell(x,y,z,0,1.31,-.004,.166,.2,.117);
  d=smin(d,kap(a,y,z,0,1.45,-.016,f?.12:.152,1.415,-.016,.064,f?.046:.056),.06);
  d=smin(d,f?ell(x,y,z,0,1.12,0,.112,.13,.086):ell(x,y,z,0,1.12,.004,.143,.16,.104),.07);
  d=smin(d,f?ell(x,y,z,0,.96,-.006,.158,.12,.118):ell(x,y,z,0,.98,-.004,.15,.1,.112),.07);
  if(f) d=smin(d,ell(a,y,z,.066,1.305,.078,.058,.06,.052),.035); else d=smin(d,ell(a,y,z,.075,1.34,.066,.085,.07,.045),.05);
  return smin(d,kap(x,y,z,0,1.45,-.022,0,1.53,-.014,f?.052:.064,f?.045:.058),.05); }
const arm=(x,y,z,o,f)=>{ const a=spiegeln(x),e=J.eL,h=J.hL,s=J.sL,k=f?.82:1; return smin(kap(a,y,z,...s,...e,.053*k+o,.043*k+o),kap(a,y,z,...e,...h,.045*k+o,.031*k+o),.02); };
const falten=(x,y,z,s,t)=>n3(x*s,y*s*.55,z*s)*t+n3(x*s*2.3+5,y*s*1.1,z*s*2.3)*t*.45;
const TEILE={
  kopf:{ m:0, g:"kopf", s:.0037, lo:[-.115,1.45,-.14], hi:[.115,1.84,.15], fn:(x,y,z,p)=>{ const f=p.f,a=Math.abs(x);
    let d=ell(x,y,z,0,1.722,-.014,.0765,.086,.0965);
    d=smin(d,ell(x,y,z,0,1.66,.02,f?.0595:.062,.074,.066),.04);
    d=smin(d,ell(x,y,z,0,1.592,.062,f?.0205:.023,.017,.02),.034);
    d=smin(d,kug(a,y,z,f?.0355:.047,f?1.626:1.622,.006,f?.018:.02),.034);
    d=smin(d,kap(a,y,z,.012,1.7075,.081,.043,1.7085,.062,f?.0085:.0115,.009),.018);
    d=smin(d,ell(a,y,z,.044,1.668,.05,.021,.02,.022),.03); d=smin(d,ell(a,y,z,.036,1.64,.055,.022,.026,.024),.03);
    d=smax(d,-ell(a,y,z,.0315,1.692,.1,.0185,.0115,.0195),.013);
    d=smin(d,kap(x,y,z,0,1.7,.086,0,1.663,f?.104:.109,.0072,f?.0085:.0105),.013); d=smin(d,kug(a,y,z,.0115,1.658,.096,f?.0068:.0082),.007);
    d=smax(d,-kug(a,y,z,.0062,1.6505,.103,.0036),.004);
    d=smin(d,ell(x,y,z,0,1.634,.079,.027,.016,.017),.016);
    d=smin(d,kap(a,y,z,0,1.6295,.0955,.018,1.6275,.087,f?.0052:.0042,.0022),.006); d=smin(d,kap(a,y,z,0,1.6185,.0945,.016,1.6205,.087,f?.0066:.0056,.003),.006);
    d=smax(d,-(Math.hypot((y-1.6242-a*a*3),(z-.1005)*.8)-.0018+Math.max(a-.02,0)),.003);
    /* Augäpfel und Lider */
    const ex=a-.0315,ey=y-1.6915,ez=z-.0755; const eb=Math.hypot(ex,ey,ez); const lid=Math.max(eb-.0144,Math.min(-(ey-.0021+ex*ex*14),ey+.0047-ex*ex*12),-ez-.002); d=smin(d,lid,.004);
    d=smin(d,smax(ell(a,y,z,.0785,1.682,-.012,.0085,.031,.019),-ell(a,y,z,.087,1.684,-.007,.006,.019,.011),.006),.008);
    d=smin(d,kap(x,y,z,0,1.47,-.03,0,1.63,-.018,f?.047:.061,f?.039:.054),.03);
    return smax(d,-(y-1.462),.004); }},
  auge:{ m:13, g:"kopf", s:.0045, lo:[-.05,1.67,.055], hi:[.05,1.71,.095], fn:(x,y,z)=>kug(Math.abs(x),y,z,.0315,1.6915,.0755,.0128) },
  hand:{ m:0, g:"hand", s:.0065, lo:[-.7,.81,-.08], hi:[.7,1.05,.08], fn:(x,y,z,p)=>{ const a=Math.abs(x),k=p.f?.86:1, u=(a-J.hL[0])*ARM[0]+(y-J.hL[1])*ARM[1], v=(a-J.hL[0])*-ARM[1]+(y-J.hL[1])*ARM[0]; /* u entlang, v nach aussen */
    let d=kap(u,v,z,-.05,0,0,.02,0,0,.028*k,.026*k); d=smin(d,qua(u,v,z,.055,0,0,.045,.016*k,.041*k,.014),.03);
    for(let i=0;i<4;i++){ const zz=(-.031+i*.0205)*k,l=[.07,.082,.079,.06][i]; d=smin(d,smin(kap(u,v,z,.092,.002,zz,.092+l*.5,-.006,zz,.0102*k,.0092*k),kap(u,v,z,.092+l*.5,-.006,zz,.092+l*.85,-.03,zz,.0092*k,.0072*k),.004),.006); }
    d=smin(d,smin(kap(u,v,z,.02,-.005,.03,.062,-.016,.058*k,.0145*k,.0115*k),kap(u,v,z,.062,-.016,.058*k,.098,-.026,.052*k,.0115*k,.0085*k),.006),.014); return d; }},
  hemd:{ m:1, s:.0125, lo:[-.6,.94,-.2], hi:[.6,1.58,.2], fn:(x,y,z,p)=>{ const f=p.f; let d=rumpf(x,y,z,f)-.008; const bl=smooth(1.2,1.02,y)*.012; d-=bl; d=smin(d,arm(x,y,z,.012,f),.05);
      const a=Math.abs(x); const u=(a-J.hL[0])*ARM[0]+(y-J.hL[1])*ARM[1]; d=Math.max(d,u+.012); d=Math.min(d,Math.max(arm(x,y,z,.014,f),Math.abs(u+.035)-.025));
      if(Math.abs(d)<.05) d+=falten(x,y,z,15,.016)*(a>.2?1.2:.7); d=smax(d,y-1.535-.04*smooth(.05,-.06,z),.01); return Math.max(d,.955-y); }},
  hose:{ m:2, s:.013, lo:[-.24,.06,-.2], hi:[.24,1.09,.2], fn:(x,y,z,p)=>{ const a=Math.abs(x); let d=smin(kap(a,y,z,...J.oL,...J.kL,.088,.064),kap(a,y,z,...J.kL,.104,.12,-.018,.063,.05),.03); d=smin(d,smin(ell(x,y,z,0,.965,-.006,.158,.115,.118),ell(a,y,z,.07,.93,-.05,.085,.085,.08),.05),.06); 
      if(Math.abs(d)<.05) d+=falten(x,y,z,13,.02)*(.5+smooth(.25,.1,Math.abs(y-.52))+smooth(.3,.1,y)*1.2); return Math.max(d,y-1.055,.27-y); }},
  stiefel:{ m:3, s:.0095, lo:[-.2,-.005,-.13], hi:[.2,.42,.22], fn:(x,y,z,p)=>{ const a=Math.abs(x); let d=kap(a,y,z,.101,.36,0,.104,.1,-.02,.08,.051); d=Math.max(d,y-.36-.035*smooth(.0,.06,Math.abs(z)));
      let q=smin(kap(a,y,z,.104,.05,-.045,.106,.05,.02,.041,.044),kap(a,y,z,.106,.045,.03,.121,.03,.17,.045,.027),.03); d=smin(d,q,.045); d=smax(d,.014-y,.006); d=Math.min(d,qua(a,y,z,.104,.016,-.058,.03,.016,.026,.006)); d=Math.min(d,Math.max(qua(a,y,z,.111+(z-.06)*.07,.011,.075,.046,.007,.125,.006),kap(a,y,z,.106,.01,0,.121,.01,.16,.047,.034)));
      return d; }},
  weste:{ m:4, g:"rumpf", s:.0105, lo:[-.24,.93,-.19], hi:[.24,1.56,.2], fn:(x,y,z,p)=>{ const a=Math.abs(x); let d=rumpf(x,y,z,p.f)-.021-smooth(1.2,1.0,y)*.012; if(Math.abs(d)<.04) d+=falten(x,y,z,11,.007); d=smax(d,-(kap(a,y,z,.215,1.5,-.01,.19,1.3,-.01,.075,.062)),.012); if(z>-.01) d=smax(d,.004+Math.max(y-1.27,0)*.36+Math.max(1.06-y,0)*.3-a,.006); d=smax(d,.985-y-.05*smooth(.1,0,a)*(z>0?1:0),.006); return smax(d,y-1.5+Math.max(-z,0)*-.25,.01); }},
  mantel:{ m:5, g:"mantel", s:.0115, lo:[-.62,.26,-.33], hi:[.62,1.6,.32], fn:(x,y,z,p)=>{ const a=Math.abs(x),un=p.lang?.3:.74; let d=rumpf(x,y,z,0)-.041; const au=smin(d,arm(x,y,z,.029,0),.055);
      const t=clamp((1.1-y)/.8,0,1), rx=.178+t*.12,rz=.142+t*.125; const w=Math.atan2(x,z); const ro=(Math.hypot(x/rx,(z+.012)/rz)-1)*Math.min(rx,rz)*.9-Math.sin(w*7+2)*.011*t-Math.sin(w*3+y*2)*.01*t; let sk=Math.max(ro,-(ro+Math.max(.02,p.dick)),y-1.13,un-y);
      let q=y>1.13?au:smin(Math.max(au,1.05-y),sk,.03); const u=(a-J.hL[0])*ARM[0]+(y-J.hL[1])*ARM[1]; q=Math.max(q,u-.004); if(Math.abs(q)<.05) q+=falten(x,y,z,10,.011);
      const of=.022+Math.max(y-1.2,0)*.3+t*.05; if(z>0) q=smax(q,of-a,.008);
      /* Kragen und Revers */
      const kr=Math.max(rumpf(x,y,z,0)-.030-.034*smooth(1.36,1.47,y),1.35-y,y-1.545-.02*smooth(.02,-.06,z), z>0?of+.004-a:-1); const rv=Math.max(rumpf(x,y,z,0)-.030-.031*smooth(1.2,1.3,y)*smooth(.085,.05,a-of),1.19-y,y-1.46,of-a,-z); return smin(smin(q,kr,.006),rv,.006); }},
  kleid:{ m:10, g:"kleid", s:.0145, lo:[-.6,.02,-.46], hi:[.6,1.56,.46], fn:(x,y,z,p)=>{ const a=Math.abs(x); let d=rumpf(x,y,z,1)-.012; let ar=arm(x,y,z,.014,1); ar=smin(ar,ell(a,y,z,.198,1.392,-.012,.06,.062,.06),.03); d=smin(d,ar,.035); const u=(a-J.hL[0])*ARM[0]+(y-J.hL[1])*ARM[1]; d=Math.max(d,u+.01,1.0-y);
      const t=clamp((1.09-y)/1.05,0,1),r=.118+Math.pow(t,.62)*.265,w=Math.atan2(x,z); let sk=(Math.hypot(x,(z+.02*t)*1.06)-r)*.88-(Math.sin(w*13)*.013+Math.sin(w*5+1)*.013)*Math.sqrt(t); sk=Math.max(sk,-(sk+Math.max(.03,p.dick)),y-1.09,.035-y); const sm=Math.max(Math.abs(y-.2)-.012,Math.abs(sk)-.012); d=smin(d,sk,.02); d=Math.min(d,Math.max(sk-.006,Math.abs(y-.17)-.016));
      if(Math.abs(d)<.04) d+=falten(x,y,z,14,.008); d=Math.max(d,y-1.525); return d; }},
  schuerze:{ m:11, g:"mantel", s:.0125, lo:[-.24,.42,-.02], hi:[.24,1.4,.42], fn:(x,y,z,p)=>{ const v=p.f?.27:.135; const b=y>1.02?rumpf(x,y,z,p.f)-(p.f?.03:.044):Math.min((Math.hypot(x/((p.f?.15:.19)+(1.02-y)*(p.f?.36:.1)),z/((p.f?.135:.155)+(1.02-y)*v))-1)*.14,rumpf(x,y,z,p.f)-.044); let d=Math.abs(b)-Math.max(.007,p.dick*.4); if(Math.abs(d)<.04) d+=falten(x,y,z,12,.01); return Math.max(d,Math.abs(x)-(y>1.05?.105:.19),.45-y,y-1.37,.02-z); }},
  guertel:{ m:8, g:"rumpf", s:.0095, lo:[-.21,.88,-.18], hi:[.21,1.09,.18], fn:(x,y,z,p)=>{ const b=smin(rumpf(x,y,z,0),ell(x,y,z,0,.965,-.006,.158,.115,.118),.05)-.02; const d=Math.max(Math.abs(b)-.007,Math.abs(y-1.035)-.017); const e=Math.max(Math.abs(b-.008)-.009,Math.abs(y-.965-x*.17)-.024); return Math.min(d,e); }},
  schnalle:{ m:9, g:"rumpf", s:.007, lo:[-.05,.99,.05], hi:[.05,1.08,.18], fn:(x,y,z)=>Math.max(Math.abs(rumpf(x,y,z,0)-.032)-.006,Math.abs(x)-.026,Math.abs(y-1.035)-.021) },
  holster:{ m:8, g:12, s:.0085, lo:[-.26,.68,-.1], hi:[-.11,1.0,.1], fn:(x,y,z)=>smin(kap(x,y,z,-.188,.93,-.01,-.186,.74,.012,.036,.026),qua(x,y,z,-.18,.93,-.005,.012,.05,.05,.01),.02) },
  griff:{ m:14, g:12, s:.0065, lo:[-.24,.92,-.09], hi:[-.15,1.06,.05], fn:(x,y,z)=>smin(kap(x,y,z,-.19,.96,-.012,-.193,1.0,-.045,.014,.017),kap(x,y,z,-.19,.945,-.004,-.19,.965,.01,.017,.013),.01) },
  tuch:{ m:12, g:"kopfhals", s:.0085, lo:[-.13,1.4,-.13], hi:[.13,1.58,.15], fn:(x,y,z,p)=>{ const w=Math.atan2(x,z); let d=Math.hypot(Math.hypot(x*.95,z+.016)-.071,(y-1.522-z*.28))-.017-Math.sin(w*9+y*70)*.004; d=smin(d,Math.max(Math.abs(rumpf(x,y,z,0)-.03)-.008-Math.sin(x*110)*.003,Math.abs(x)-(y-1.41)*.85,y-1.52,-z),.02); return d; }},
  schnauz:{ m:7, g:"kopf", s:.005, lo:[-.06,1.6,.05], hi:[.06,1.66,.13], fn:(x,y,z)=>{ const a=Math.abs(x); let d=smin(kap(a,y,z,.004,1.6415,.101,.026,1.635,.092,.0085,.0078),kap(a,y,z,.026,1.635,.092,.042,1.613,.076,.0075,.003),.008); return d+n3(x*260,y*90,z*200)*.004; }},
  bart:{ m:7, g:"kopf", s:.0065, lo:[-.09,1.5,-.03], hi:[.09,1.69,.14], fn:(x,y,z,p)=>{ const a=Math.abs(x); let d=TEILE.kopf.fn(x,y,z,p)-.011; const l=ell(x,y,z,0,1.575,.052,.044,.05,.036); d=smin(Math.max(d,y-1.612-smooth(.032,.062,a)*.07,1.555-y,-z-.004),l,.02); d=smax(d,-ell(x,y,z,0,1.6235,.1,.024,.0085,.03),.005); return d+n3(x*190,y*70,z*190)*.007; }},
  haar:{ m:7, g:"kopf", s:.0075, lo:[-.12,1.55,-.15], hi:[.12,1.84,.12], fn:(x,y,z,p)=>{ const a=Math.abs(x); let d=ell(x,y,z,0,1.727,-.02,.0855,.092,.104); d=smax(d,-(ell(x,y,z,0,1.685,.095,.066,.066,.075)),.02); d=Math.max(d,1.632-y+(z>-.02?(z+.02)*1.3:0)); d=smax(d,-ell(a,y,z,.09,1.675,-.008,.02,.032,.024),.01); return d+n3(x*150,y*40,z*110)*.01; }},
  frisur:{ m:7, g:"kopf", s:.0075, lo:[-.13,1.55,-.2], hi:[.13,1.88,.12], fn:(x,y,z,p)=>{ const a=Math.abs(x); let d=ell(x,y,z,0,1.732,-.022,.091,.098,.108); d=smax(d,-(ell(x,y,z,0,1.672,.1,.06,.072,.082)),.02); d=Math.max(d,1.625-y+(z>-.03?(z+.03)*.9:0)); d=smin(d,ell(x,y,z,0,1.765,-.118,.052,.046,.045),.012); d=smin(d,kap(a,y,z,.072,1.7,.035,.078,1.635,.028,.013,.007),.012); return d+Math.sin((Math.atan2(y-1.72,z+.02)*3+a*30)*7)*.0018+n3(x*120,y*60,z*120)*.007; }}
};
const HUT={
  cowboy:(b=1)=>hutform([[.086,1.752],[.12,1.7485],[.16,1.748],[.186,1.7485],[.19,1.7515],[.186,1.7545],[.15,1.7545],[.115,1.7555],[.097,1.7605],[.0955,1.79],[.092,1.83],[.084,1.868],[.068,1.884],[.04,1.878],[.0001,1.87]],44,(x,y,z,r,w)=>{ const t=clamp((r-.095)/.095,0,1)*(y<1.758?1:0); const k=Math.abs(x)/.19; y+=t*t*(k*k*.052*b-.016*Math.abs(z)/.19); x*=1-t*.07*k; z*=y<1.758?1.13:1.13; if(y>1.8){ const q=smooth(1.8,1.875,y); x*=1-.22*q*smooth(-.05,.09,z); y-=q*.03*Math.exp(-x*x*900)*1; } return [x,y+z*-.05,z-.012]; }),
  melone:()=>hutform([[.086,1.752],[.11,1.75],[.128,1.755],[.131,1.761],[.126,1.762],[.106,1.758],[.0945,1.764],[.094,1.8],[.085,1.84],[.06,1.872],[.03,1.882],[.0001,1.884]],36,(x,y,z,r,w)=>[x,y+(r>.1&&y<1.77?Math.abs(x)*.11:0),z*1.14-.012]),
  zylinder:()=>hutform([[.086,1.752],[.12,1.75],[.139,1.756],[.139,1.76],[.115,1.757],[.094,1.762],[.09,1.83],[.093,1.9],[.096,1.925],[.093,1.929],[.0001,1.929]],36,(x,y,z,r,w)=>[x,y+(r>.1&&y<1.77?Math.abs(x)*.13:0),z*1.13-.012]),
  stroh:()=>hutform([[.088,1.765],[.13,1.757],[.185,1.75],[.21,1.748],[.21,1.752],[.18,1.757],[.13,1.764],[.1,1.77],[.097,1.79],[.092,1.835],[.075,1.852],[.0001,1.856]],40,(x,y,z,r,w)=>[x,y+Math.sin(w*3)*.006*clamp((r-.1)*9,0,1),z*1.06-.014]),
  band:()=>hutform([[.0985,1.7605],[.0995,1.763],[.0985,1.786],[.0965,1.788]],36,(x,y,z)=>[x,y-z*.0565,z*1.13-.012])
};

/* ---------- Modelle zusammensetzen ---------- */
class FigurNetz {
  constructor(){ this.P=[];this.N=[];this.B=[];this.W=[];this.Mt=[];this.I=[]; }
  dazu(net,m,gw){ const o=this.P.length/3; for(let i=0;i<net.P.length;i+=3){ const x=net.P[i],y=net.P[i+1],z=net.P[i+2]; this.P.push(x,y,z); this.N.push(net.N[i],net.N[i+1],net.N[i+2]);
      let g=gw(x,y,z),s=0; for(const q of g) s+=q[1]; for(let k=0;k<4;k++){ this.B.push(g[k]?g[k][0]:0); this.W.push(g[k]?g[k][1]/s:0); } this.Mt.push(m); } for(const i of net.I) this.I.push(i+o); return this; }
  hoch(){ const n=this.P.length/3,b=new ArrayBuffer(n*28),f=new Float32Array(b),i8=new Int8Array(b),u8=new Uint8Array(b);
    for(let i=0;i<n;i++){ f[i*7]=this.P[i*3];f[i*7+1]=this.P[i*3+1];f[i*7+2]=this.P[i*3+2]; const o=i*28; for(let k=0;k<3;k++) i8[o+12+k]=Math.round(this.N[i*3+k]*127); let s=0,mx=0; for(let k=0;k<4;k++){ u8[o+16+k]=this.B[i*4+k]; const w=Math.round(this.W[i*4+k]*255); u8[o+20+k]=w; s+=w; if(this.W[i*4+k]>this.W[i*4+mx]) mx=k; } u8[o+20+mx]+=255-s; u8[o+24]=this.Mt[i]; }
    if(VORRAT.liste) VORRAT.liste.push([b,this.I,n]); return figurNetzHoch(b,this.I,n); }
}
const _teil={};
/* ---------- Vorrat: fertig gerechnete Netze aus modelle.js. Fehlt die Datei, wird wie früher selbst gerechnet. ---------- */
const VORRAT={ da:null, sammeln:null,
  async holen(gut){ if(this.sammeln||typeof DecompressionStream==="undefined") return; await new Promise(r=>{ const e=document.createElement("script"); e.src=gut?"modelle-hoch.js":"modelle-tief.js"; e.onload=e.onerror=r; setTimeout(r,20000); document.head.append(e); }); const t=window.MODELLPAKET; if(!t) return; delete window.MODELLPAKET; try{ const s=atob(t),a=new Uint8Array(s.length); for(let i=0;i<s.length;i++) a[i]=s.charCodeAt(i); const r=await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(); const n=new DataView(r).getUint32(0,true),k=JSON.parse(new TextDecoder().decode(new Uint8Array(r,4,n))); this.puf=r; this.ab=4+n+(8-(4+n)%8)%8; this.da=k; }catch(e){ this.da=null; } },
  netz(k){ const l=this.da&&this.da[k]; return l?l.map(q=>this.laden(q)):null; },
  /* [Anfang, Ecken, Indizes, -, Rahmen]: Werte liegen spaltenweise und als Unterschied zum Vorgänger, so packt gzip besser */
  laden([ab,n,ni,br,lo,hi]){ let o=this.ab+ab; const S=k=>{ const a=new Uint8Array(this.puf,o,k); o+=k; return a; }; const P_=[0,1,2].map(()=>[S(n),S(n)]),n1=S(n),n2=S(n),b1=S(n),b2=S(n),w0=S(n),w1=S(n),w2=S(n),mt=S(n); const b=new ArrayBuffer(n*28),f=new Float32Array(b),u=new Uint8Array(b),i8=new Int8Array(b),s=[0,1,2].map(j=>(hi[j]-lo[j])/8191),v=[0,0,0];
    for(let i=0;i<n;i++){ for(let j=0;j<3;j++){ const z=P_[j][0][i]|P_[j][1][i]<<8; v[j]+=(z>>1)^-(z&1); f[i*7+j]=lo[j]+v[j]*s[j]; } const q=i*28; let x=n1[i]/127*2-1,y=n2[i]/127*2-1,z=1-Math.abs(x)-Math.abs(y); if(z<0){ const a=x; x=(1-Math.abs(y))*(x>=0?1:-1); y=(1-Math.abs(a))*(y>=0?1:-1); } const l=127/Math.hypot(x,y,z); i8[q+12]=Math.round(x*l); i8[q+13]=Math.round(y*l); i8[q+14]=Math.round(z*l); u[q+16]=b1[i]&15; u[q+17]=b1[i]>>4; u[q+18]=b2[i]&15; u[q+19]=b2[i]>>4; const a=Math.round(w0[i]/63*255),c=Math.round(w1[i]/63*255),d=Math.round(w2[i]/63*255); u[q+21]=a; u[q+22]=c; u[q+23]=d; u[q+20]=Math.max(0,255-a-c-d); u[q+24]=mt[i]; }
    const m=ni/6,I=new Uint32Array(ni),D=[0,1,2,3].map(()=>[S(m),S(m),S(m)]),g=(k,i)=>{ const z=D[k][0][i]|D[k][1][i]<<8|D[k][2][i]<<16; return (z>>>1)^-(z&1); }; let A=0; for(let i=0;i<m;i++){ A+=g(0,i); const B=A+g(1,i),C=A+g(2,i),E=A+g(3,i),k=i*6; I[k]=A; I[k+1]=B; I[k+2]=C; I[k+3]=A; I[k+4]=C; I[k+5]=E; }
    return figurNetzHoch(b,I,n); } };
function figurNetzHoch(b,I,n){ const gl=GX.gl,v=gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,b,gl.STATIC_DRAW);
  const A=(l,s,t,no,o)=>{ gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l,s,t,no,28,o); }; A(0,3,gl.FLOAT,false,0);A(1,3,gl.BYTE,true,12);A(2,4,gl.UNSIGNED_BYTE,false,16);A(3,4,gl.UNSIGNED_BYTE,true,20);A(4,4,gl.UNSIGNED_BYTE,false,24);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,I instanceof Uint32Array?I:new Uint32Array(I),gl.STATIC_DRAW); gl.bindVertexArray(null); return {vao:v,anz:I.length,n}; }
const mitVorrat=(k,fn)=>{ const f=VORRAT.netz(k); if(f) return f; if(!VORRAT.sammeln) return fn(); VORRAT.liste=[]; const r=fn(); VORRAT.sammeln[k]=VORRAT.liste; VORRAT.liste=null; return r; };
function teil(name,p,grob){ const k=name+(p.f?"f":"")+(p.lang?"l":"")+grob; if(_teil[k]) return _teil[k]; const T=TEILE[name],s=T.s*grob;
  const lo=T.lo.map(v=>v-s*2.01),hi=T.hi.map(v=>v+s*2.02); const q={...p,dick:grob>1.4?s*2.1:0}; return _teil[k]=formen((x,y,z)=>T.fn(x,y,z,q),lo,hi,s); }
const _hut={}; const hutTeil=n=>_hut[n]||(_hut[n]=HUT[n]());
function gewichtFuer(g){ if(typeof g==="number"||g==="kopf") return ()=>g==="kopf"?[[2,1]]:[[g,1]];
  if(g==="kopfhals") return (x,y,z)=>{ const t=smooth(1.46,1.53,y); return [[1,1-t],[2,t]].filter(q=>q[1]>0); };
  if(g==="mantel") return (x,y,z)=>y<1.0?mix(gewichte(x,y,z,"rock"),gewichte(x,y,z,"rumpf"),smooth(.85,1.0,y)):gewichte(x,y,z);
  if(g==="kleid") return (x,y,z)=>Math.abs(x)<.45&&(y<1.0||y<1.09&&Math.abs(x)<.2)?gewichte(x,y,z,"rock"):gewichte(x,y,z);
  return (x,y,z)=>gewichte(x,y,z,g); }
function mix(a,b,t){ const m=new Map(),add=(l,k)=>{ let s=0; for(const q of l) s+=q[1]; for(const [i,w] of l) m.set(i,(m.get(i)||0)+w/s*k); }; add(a,1-t); add(b,t); return [...m].sort((p,q)=>q[1]-p[1]).slice(0,4); }
const kopfGew=(x,y,z)=>{ const t=smooth(1.49,1.56,y); return t>=1?[[2,1]]:t<=0?[[1,1]]:[[2,t],[1,1-t]]; };
const MODELLE={
  cowboy:{t:["kopf","auge","hand","hemd","hose","stiefel","weste","guertel","schnalle","holster","griff","tuch","haar"],hut:"cowboy"},
  held:{t:["kopf","auge","hand","hemd","hose","stiefel","weste","guertel","schnalle","holster","griff","tuch","haar","schnauz"],hut:"cowboy"},
  bandit:{t:["kopf","auge","hand","hemd","hose","stiefel","mantel","guertel","schnalle","holster","griff","tuch","haar","bart","schnauz"],hut:"cowboy",lang:1},
  sheriff:{t:["kopf","auge","hand","hemd","hose","stiefel","mantel","weste","guertel","schnalle","holster","griff","haar","schnauz"],hut:"cowboy",lang:1},
  arbeiter:{t:["kopf","auge","hand","hemd","hose","stiefel","guertel","schnalle","haar","bart","schnauz"],hut:"cowboy"},
  herr:{t:["kopf","auge","hand","hemd","hose","stiefel","mantel","weste","haar","schnauz"],hut:"melone"},
  zylinder:{t:["kopf","auge","hand","hemd","hose","stiefel","mantel","weste","haar","bart"],hut:"zylinder",lang:1},
  wirt:{t:["kopf","auge","hand","hemd","hose","stiefel","schuerze","haar","schnauz"]},
  dame:{t:["kopf","auge","hand","kleid","frisur"],f:1},
  dameHut:{t:["kopf","auge","hand","kleid","frisur"],f:1,hut:"stroh"},
  magd:{t:["kopf","auge","hand","kleid","frisur","schuerze"],f:1}
};
function modellBauen(name,fein){
  /* drei Feinheiten: ganz nah, mittel, fern und für Schatten */
  const D=MODELLE[name],o=[]; for(const grob of [fein,fein*1.6,fein*2.5]){ const F=new FigurNetz(); for(const t of D.t){ const fern=grob>fein*2,mittel=!fern&&grob>fein; if(fern&&["auge","schnalle","griff","schnauz","guertel"].includes(t)||mittel&&t==="schnalle") continue; const T=TEILE[t],k=t==="kopf"?(fern?4.6:mittel?2.7:Math.min(grob,1.35)):T.s<.008?Math.min(grob,fern?3.4:mittel?2:1.3):grob; F.dazu(teil(t,D,k),T.m,t==="kopf"?kopfGew:gewichtFuer(T.g)); }
    if(D.hut){ F.dazu(hutTeil(D.hut),6,()=>[[2,1]]); if(D.hut!=="zylinder") F.dazu(hutTeil("band"),15,()=>[[2,1]]); } o.push(F.hoch()); }
  return o;
}

/* ---------- Pferd ---------- */
const PJ={ rumpf:[0,1.2,0], hals:[0,1.36,.58], kopf:[0,1.9,1.06], schweif:[0,1.4,-.88] };
for(const [k,s] of [["L",1],["R",-1]]){ PJ["v"+k]=[.14*s,1.08,.48]; PJ["vk"+k]=[.135*s,.62,.5]; PJ["vf"+k]=[.135*s,.13,.485]; PJ["h"+k]=[.14*s,1.12,-.58]; PJ["hk"+k]=[.135*s,.6,-.79]; PJ["hf"+k]=[.135*s,.13,-.74]; }
const PK=[["rumpf",[0,1.2,.01]],["hals","kopf"],["kopf",[0,1.62,1.46]],["schweif",[0,.6,-1.0]],["vL","vkL"],["vkL","vfL"],["vfL",[.135,.03,.54]],["vR","vkR"],["vkR","vfR"],["vfR",[-.135,.03,.54]],["hL","hkL"],["hkL","hfL"],["hfL",[.135,.03,-.68]],["hR","hkR"],["hkR","hfR"],["hfR",[-.135,.03,-.68]]].map(([a,b])=>[PJ[a],typeof b==="string"?PJ[b]:b]);
function pferdKoerper(x,y,z){ const a=Math.abs(x);
  let d=ell(x,y,z,0,1.19,-.08,.285,.315,.74); d=smin(d,ell(x,y,z,0,1.17,.44,.2,.31,.31),.1); d=smin(d,ell(a,y,z,.075,1.3,-.6,.2,.255,.32),.1); d=smin(d,ell(x,y,z,0,1.45,.3,.07,.1,.24),.12); d=smin(d,ell(a,y,z,.15,1.18,.42,.09,.24,.17),.05);
  d=smin(d,ell(a,y,z,.09,1.1,.66,.1,.13,.1),.08);
  /* Hals und Kopf */
  let h=kap(x*1.35,y,z,0,1.32,.52,0,1.87,.99,.25,.14); h=smin(h,kap(x,y,z,0,1.52,.38,0,2.0,.93,.075,.05),.08); d=smin(d,h,.11);
  let k=kap(x,y,z,0,1.92,1.07,0,1.65,1.44,.098,.058); k=smin(k,ell(a,y,z,.034,1.81,1.1,.062,.115,.115),.045); k=smin(k,ell(x,y,z,0,1.632,1.455,.058,.066,.068),.04); k=smin(k,kap(x,y,z,0,1.96,1.12,0,1.71,1.45,.05,.04),.03); k=smin(k,kap(a,y,z,.05,1.93,1.12,.035,1.76,1.33,.03,.018),.03);
  k=smax(k,-kug(a,y,z,.05,1.65,1.505,.015),.012); k=smin(k,kug(a,y,z,.077,1.878,1.155,.026),.016); d=smin(d,k,.07);
  const ohr=smax(kap(a,y,z,.05,2.0,1.02,.066,2.15,1.04,.036,.007),-kap(a,y,z,.058,2.04,1.06,.07,2.13,1.068,.02,.005),.01); d=smin(d,ohr,.02);
  /* Beine */
  let v=smin(ell(a,y,z,.15,1.08,.47,.095,.26,.15),kap(a,y,z,.14,.98,.47,.135,.62,.5,.088,.052),.08); v=smin(v,ell(a,y,z,.135,.615,.505,.047,.065,.052),.03); v=smin(v,kap(a,y,z,.135,.58,.5,.135,.18,.488,.041,.034),.03); v=smin(v,ell(a,y,z,.135,.155,.488,.041,.045,.047),.025); v=smin(v,kap(a,y,z,.135,.14,.492,.135,.07,.53,.034,.042),.02);
  let e=smin(ell(a,y,z,.14,1.12,-.6,.125,.28,.22),kap(a,y,z,.15,.95,-.56,.135,.63,-.77,.118,.05),.1); e=smin(e,ell(a,y,z,.135,.61,-.795,.043,.07,.058),.03); e=smin(e,kap(a,y,z,.135,.57,-.785,.135,.18,-.745,.044,.036),.03); e=smin(e,ell(a,y,z,.135,.155,-.742,.042,.045,.048),.025); e=smin(e,kap(a,y,z,.135,.14,-.735,.135,.07,-.69,.034,.042),.02);
  d=smin(d,v,.07); d=smin(d,e,.08); return Math.max(d,.07-y); }
const PFERD={
  fell:{m:16,s:.021,lo:[-.32,.05,-1.05],hi:[.32,2.18,1.55],fn:pferdKoerper},
  huf:{m:17,s:.013,lo:[-.22,-.01,-.82],hi:[.22,.13,.64],fn:(x,y,z)=>{ const a=Math.abs(x); const h=q=>Math.max(kap(a,y,z,.135,.0,q+.055,.135,.1,q+.022,.062,.045),.002-y,y-.088); return Math.min(h(.488),h(-.742)); }},
  maehne:{m:18,s:.0135,lo:[-.18,1.24,.2],hi:[.2,2.16,1.3],fn:(x,y,z)=>{ let d=9; for(let i=0;i<12;i++){ const t=i/11,py=lerp(1.58,2.07,t),pz=lerp(.36,.98,t)-.03; d=smin(d,kap(x,y,z,.0,py,pz,.13-.03*t+.012*Math.sin(i*2),py-.27-.04*Math.sin(i*5),pz+.05+.02*Math.sin(i*3),.046,.018),.05); } d=smin(d,kap(x,y,z,0,2.04,1.06,.012,1.86,1.2,.03,.008),.03); return d+n3(x*70,y*12,z*70)*.03; }},
  schweif:{m:18,s:.0155,lo:[-.14,.4,-1.2],hi:[.14,1.45,-.78],fn:(x,y,z)=>{ let d=smin(kap(x,y,z,0,1.385,-.87,0,1.2,-.99,.034,.056),kap(x,y,z,0,1.2,-.99,0,.55,-.99,.06,.03),.05); return d+n3(x*60,y*8,z*60)*.03; }},
  auge:{m:19,s:.0085,lo:[-.12,1.84,1.12],hi:[.12,1.92,1.2],fn:(x,y,z)=>kug(Math.abs(x),y,z,.0835,1.878,1.16,.0225)},
  decke:{m:20,s:.0165,lo:[-.34,.95,-.36],hi:[.34,1.56,.36],fn:(x,y,z)=>{ const b=pferdKoerper(x,y,z); return Math.max(b-.022,Math.abs(z)-.31,1.05-y); }},
  sattel:{m:21,s:.0135,lo:[-.36,.6,-.32],hi:[.36,1.78,.34],fn:(x,y,z)=>{ const a=Math.abs(x),b=pferdKoerper(x,y,z); let d=Math.max(b-.047,Math.hypot((z+.0)/.24,(y-1.5)/.3)*.24-.24); 
      let sitz=ell(x,y,z,0,1.55,-.02,.13,.05,.22); sitz=smin(sitz,ell(x,y,z,0,1.6,-.215,.15,.085,.035),.05); sitz=smin(sitz,kap(x,y,z,0,1.55,.17,0,1.655,.2,.06,.018),.05); sitz=smin(sitz,ell(x,y,z,0,1.665,.205,.026,.014,.028),.012); d=smin(d,sitz,.04);
      const f=Math.max(b-.056,Math.abs(z-.03)-.1+(1.3-y)*.05,.88-y,y-1.5); d=Math.min(d,f); const g=Math.max(b-.024,Math.abs(z-.17)-.035); d=Math.min(d,g);
      const bu=Math.max(Math.abs(Math.hypot(z-.03,(y-.78)*.9)-.06)-.011,Math.abs(a-.315)-.03); return Math.min(d,bu,kap(a,y,z,.3,.9,.03,.315,.84,.03,.014,.012)); }},
  zaum:{m:21,s:.0095,lo:[-.12,1.6,.95],hi:[.12,2.05,1.5],fn:(x,y,z)=>{ const b=pferdKoerper(x,y,z); const sh=Math.abs(b-.004)-.0055; const u=(y-1.92)*-.61+(z-1.08)*.79,v=(y-1.92)*.79+(z-1.08)*.61; return Math.max(sh,Math.min(Math.abs(u-.26)-.013,Math.abs(u-.015-v*.35)-.012,Math.max(Math.abs(v+.045)-.01,-u,u-.27))); }}
};
function pferdBauen(fein,gesattelt){ const o=[]; for(const g of [fein,fein*1.6,fein*2.7]){ const F=new FigurNetz();
  for(const n in PFERD){ if(!gesattelt&&(n==="decke"||n==="sattel"||n==="zaum")) continue; const T=PFERD[n],s=T.s*(T.s<.014?Math.min(g,2.2):g),kk=n+g; const net=_teil["p"+kk]||(_teil["p"+kk]=formen(T.fn,T.lo.map(v=>v-s*2),T.hi.map(v=>v+s*2),s));
    F.dazu(net,T.m,(x,y,z)=>{ if(n==="schweif") return [[3,smooth(1.4,1.25,y)+.01],[0,smooth(1.25,1.4,y)]]; if(n==="decke"||n==="sattel") return [[0,1]]; if(n==="auge"||n==="zaum") return [[2,1]];
      if(n==="maehne"){ const t=smooth(1.02,1.1,z)*smooth(1.75,1.95,y),u=smooth(1.35,1.6,y+z*.3-.1); return [[2,t],[1,(1-t)*u],[0,(1-t)*(1-u)]].filter(q=>q[1]>0); }
      const w=[]; for(let i=0;i<16;i++){ if(i===3) continue; const [a,b]=PK[i]; let d=i?kap(x,y,z,...a,...b,0,0):Math.max(ell(x,y,z,0,1.25,-.05,.2,.2,.62),.01); if(i>3&&(i<7||(i>9&&i<13)?x<-.01:x>.01)) d+=.3; if(i>3&&y>1.05) d+=(y-1.05)*.9; if(i===1||i===2) d+=z<.5?.3:0; if(n==="huf"&&![6,9,12,15].includes(i)) d+=1; w.push([i,1/Math.pow(Math.max(d,0)+.02,5)]); } w.sort((p,q)=>q[1]-p[1]); return w.slice(0,4); }); }
  o.push(F.hoch()); } return o; }

/* ---------- Bewegung ---------- */
const R3={ x:a=>[1,0,0,0,Math.cos(a),Math.sin(a),0,-Math.sin(a),Math.cos(a)], y:a=>[Math.cos(a),0,-Math.sin(a),0,1,0,Math.sin(a),0,Math.cos(a)], z:a=>[Math.cos(a),Math.sin(a),0,-Math.sin(a),Math.cos(a),0,0,0,1],
  mul:(a,b)=>{ const o=new Array(9); for(let c=0;c<3;c++)for(let r=0;r<3;r++) o[c*3+r]=a[r]*b[c*3]+a[3+r]*b[c*3+1]+a[6+r]*b[c*3+2]; return o; }, v:(m,p)=>[m[0]*p[0]+m[3]*p[1]+m[6]*p[2],m[1]*p[0]+m[4]*p[1]+m[7]*p[2],m[2]*p[0]+m[5]*p[1]+m[8]*p[2]], t:m=>[m[0],m[3],m[6],m[1],m[4],m[7],m[2],m[5],m[8]] };
function basis(d,p){ d=V.norm(d); p=V.norm(V.sub(p,V.mul(d,V.dot(p,d)))); const s=V.cross(d,p); return [...d,...p,...s]; }
function setz(out,i,R,ruhe,neu){ const o=i*16; for(let c=0;c<3;c++){ out[o+c*4]=R[c*3]; out[o+c*4+1]=R[c*3+1]; out[o+c*4+2]=R[c*3+2]; out[o+c*4+3]=0; } const q=R3.v(R,ruhe); out[o+12]=neu[0]-q[0]; out[o+13]=neu[1]-q[1]; out[o+14]=neu[2]-q[2]; out[o+15]=1; }
function glied(out,i,a0,b0,p0,a,b,p){ setz(out,i,R3.mul(basis(V.sub(b,a),p),R3.t(basis(V.sub(b0,a0),p0))),a0,a); }
function knick(a,c,l1,l2,pole){ let d=V.sub(c,a),l=V.len(d); const m=(l1+l2)*.9985; if(l>m){ c=V.add(a,V.mul(d,m/l)); d=V.sub(c,a); l=m; } const x=(l1*l1-l2*l2+l*l)/(2*l),h=Math.sqrt(Math.max(l1*l1-x*x,0)); const n=V.mul(d,1/l); const p=V.norm(V.sub(pole,V.mul(n,V.dot(pole,n)))); return [V.add(V.add(a,V.mul(n,x)),V.mul(p,h)),c]; }
const LB=[V.len(V.sub(J.kL,J.oL)),V.len(V.sub(J.aL,J.kL))], LA=[V.len(V.sub(J.eL,J.sL)),V.len(V.sub(J.hL,J.eL)),V.len(V.sub(J.fL,J.hL))];

const NULLRE={y:0,p:0,r:0,k:0};
/* ---------- Boxen: Stellung, Schläge und Ausweichen ----------
   Linksausleger-Grundstellung: linke Schulter vorn, Kinn unten, Fäuste auf Wangenhöhe. Die Kraft kommt aus Hüfte und Schulter.
   s = {art:'gerade'|'haken'|'auf', arm:'L'|'R', t:0..1, qi:Zeitpunkt des Treffers} */
function boxPose(z){
  const t=z.t||0,s=z.schlag,o=z.offenHand?1:0; let C=-.5,H=-.58,neig=.15,tilt=0,hy=-.065+Math.sin(t*5.1)*.012+Math.sin(t*2.3)*.006,vor=0,ferse=0,mitR=0;
  const L={p:[.125,1.555,.35],e:[.42,-1,-.08],h:[.45,0,.85],w:1},R={p:[-.085,1.525,.2],e:[-.42,-1,-.1],h:[-.5,0,.8],w:1}; const m=(a,b,k)=>V.mix(a,b,k);
  L.p[0]+=Math.sin(t*3.1)*.012; L.p[1]+=Math.sin(t*4.3)*.014; R.p[1]+=Math.sin(t*4.3+1.3)*.01;
  const dk=z.deck?1:0; if(dk){ L.p=[.072,1.635,.225]; R.p=[-.074,1.625,.185]; L.e=[.2,-1,.12]; R.e=[-.2,-1,.12]; neig+=.12; hy-=.03; C=-.34; }
  if(z.muede){ L.p[1]-=.11*z.muede; R.p[1]-=.13*z.muede; L.p[2]-=.05*z.muede; neig+=.07*z.muede; hy-=.03*z.muede; }
  if(s){ const q=s.t,qi=s.qi,k=Math.min(q/qi,1),sd=s.arm==="L"?1:-1,G=s.arm==="L"?L:R,li=sd>0; const x=q<qi?Math.pow(k,2.3):1-smooth(qi+.07,1,q), a=q<qi?Math.sin(k*Math.PI)*(1-k)*1.25:0, ziel=s.h||1.62; /* x Streckung, a Ausholen */
    if(s.art==="gerade"){ const aus=[G.p[0]+sd*.03,G.p[1]-.035,G.p[2]-.13]; G.p=V.add(m(G.p,[sd*.015,ziel,.92],x),V.mul(V.sub(aus,G.p),a)); G.e=m(G.e,[sd*.8,-.75,0],Math.min(x*1.2,1)); G.h=m(G.h,[sd,.1,.02],x);
      if(li){ C+=-.42*x+.12*a; H+=-.16*x; neig+=.06*x; vor=.1*x; } else { C+=1.12*x-.2*a; H+=.95*x-.08*a; neig+=.12*x; vor=.12*x; ferse=x; hy-=.02*x; } }
    else if(s.art==="haken"){ const c=[sd*.44,1.5+(ziel-1.62),.3],e=[-sd*.1,ziel,.56],p0=G.p; const u=x; G.p=V.add(V.add(V.mul(p0,(1-u)*(1-u)),V.mul(c,2*u*(1-u))),V.mul(e,u*u)); if(a) G.p=V.add(G.p,[sd*.09*a,-.05*a,-.1*a]); G.e=m(G.e,[sd,.12,-.35],Math.min(1,(x+a)*1.3)); G.h=m(G.h,[0,-1,.15],Math.min(1,x*1.2)); G.w=1;
      if(li){ C+=.42*a-.62*x; H+=.3*a-.5*x; tilt=-.05*x; vor=.05*x; } else { C+=-.28*a+1.38*x; H+=-.15*a+1.1*x; ferse=x; vor=.09*x; } hy-=.05*a; neig+=.05*x; }
    else { const c=[sd*.17,1.12,.33],e=[sd*.0,ziel-.03,.5],p0=G.p,u=x; G.p=V.add(V.add(V.mul(p0,(1-u)*(1-u)),V.mul(c,2*u*(1-u))),V.mul(e,u*u)); G.p[1]-=.3*a; G.p[2]-=.04*a; G.e=m(G.e,[sd*.35,-1,-.45],Math.min(1,(x+a)*1.3)); G.h=m(G.h,[-sd*.85,0,-.25],Math.min(1,x*1.3)); hy+=-.17*a+.05*x; neig+=.12*a-.1*x; if(li){ C+=.25*a-.45*x; H+=.2*a-.35*x; } else { C+=-.2*a+1.05*x; H+=.95*x; ferse=x; } vor=.06*x; }
    if(!dk){ const A=li?R:L; A.p=m(A.p,[-sd*.075,1.6,li?.17:.24],Math.min(1,x*1.3)*.8); } }
  const w=z.weich||0; if(w){ tilt+=-w*.36; C+=w*.22; hy-=.1*Math.abs(w); neig+=.08*Math.abs(w); } if(z.tief){ hy-=.25*z.tief; neig+=.36*z.tief; }
  return {C,H,neig,tilt,hy,vor,ferse,L,R};
}
/* glättet Übergänge, damit Kombinationen fliessen */
function boxGlatt(z,n){ const m=z.bg,dt=m?clamp(z.t-m.t,0,.12):1; if(!m||dt<=0&&!m){ z.bg={...n,t:z.t}; return n; } const k=1-Math.exp(-dt*44),mi=(a,b)=>typeof a==="number"?lerp(a,b,k):a.map((q,i)=>lerp(q,b[i],k)); const o={t:z.t}; for(const q of ["C","H","neig","tilt","hy","vor","ferse"]) o[q]=mi(m[q],n[q]); for(const q of ["L","R"]) o[q]={p:mi(m[q].p,n[q].p),e:mi(m[q].e,n[q].e),h:mi(m[q].h,n[q].h)}; z.bg=o; return o; }

/* z: {ph, tempo 0..1.., lauf 0..1, ziel 0..1, neig (Blickhöhe), gewehr, art:'steh'|'sitz'|'reit'|'lehn'|'rede'|'arbeit'|'duck', t, dreh, kopf, stoss} */
const n1=x=>{ const i=Math.floor(x),f=x-i,h=k=>{ const s=Math.sin(k*127.1)*43758.5453; return s-Math.floor(s); }; return lerp(h(i),h(i+1),f*f*(3-2*f)); };
function posiereMensch(out,z){
  const ph=z.ph||0,g=clamp(z.gang||0,0,1),lf=z.lauf||0,t=z.t||0,zi=z.ziel||0,atem=Math.sin(t*(1.7+2.6*(z.muh||0))+(z.saat||0))*.5;
  const art=z.art||"steh",si=art==="sitz"||art==="karten"||art==="trink"||art==="klavier",bx=(z.box||0)>.01?z.box:0,b_=bx?boxGlatt(z,boxPose(z)):(z.bg=null),re=z.re||NULLRE,ft=z.fallt||0,tz=art==="tanz",tk=t*TAU/1.264,ts=Math.floor(tk/Math.PI)%2,tp=(tk/Math.PI)%1; const s1=Math.sin(ph),c2=Math.cos(ph*2);
  let hy=(-c2*(.018+.03*lf)-.012-.045*lf)*g-(1-g)*.008, hz=0, neig=(.045+.2*lf)*g, sway=s1*.10*g*(1+lf*.5), seit=Math.cos(ph)*.018*g, last=(1-g)*Math.sin(t*.23+(z.saat||0))*.018;
  if(tz){ hy=.02+Math.abs(Math.sin(tk*2))*.045; sway=Math.sin(tk)*.35; neig=-.04; } if(bx){ hy=lerp(hy,b_.hy,bx); sway*=1-bx; seit*=1-bx*.7; last*=1-bx; neig=lerp(neig,b_.neig,bx); hz+=b_.vor*bx; seit+=-b_.tilt*.12*bx; } neig+=re.k; if(ft){ hy-=.5*Math.sin(Math.min(ft,1)*Math.PI)+.03*ft; neig+=.35*Math.sin(Math.min(ft,1)*Math.PI); } if(si){ hy=-.44; neig=.06; hz=-.02; } if(art==="reit"){ hy=0; neig=.05+.22*lf; } if(art==="duck"){ hy=-.36; neig=.5; } if(art==="lehn") neig=-.07; const hk=art==="steh"&&!bx?z.hocke||0:0; if(hk){ hy-=.22*hk; neig+=.46*hk; } const fb=art==="steh"&&!bx&&!ft?z.fb:null; if(fb) hy+=Math.min(fb[0],fb[1],0); const swi=art==="schwimm"; if(swi){ neig=1.12; hy=.2+Math.sin(t*3)*.02; hz=-.25; }
  const RH=R3.mul(R3.y(sway*.7+(z.huefte||0)+(bx?b_.H*bx:0)),R3.mul(R3.x(neig*.35),R3.z(-seit*1.4-last*1.6))), hn=[J.hueft[0]+seit+last,J.hueft[1]+hy,hz]; setz(out,0,RH,J.hueft,hn);
  const XH=p=>V.add(hn,R3.v(RH,V.sub(p,J.hueft)));
  const tw=(z.dreh||0), RC=R3.mul(R3.y(-sway*.9+tw+(bx?b_.C*bx:0)+re.y*.3),R3.mul(R3.x(neig+(z.beuge||0)+atem*(.008+.034*(z.muh||0))-(z.stoss||0)*.25),R3.z(last*.9+(bx?b_.tilt*bx:0)+re.r*.3))), cn=XH(J.brust); setz(out,1,RC,J.brust,cn);
  const XC=p=>V.add(cn,R3.v(RC,V.sub(p,J.brust)));
  const gk=z.geste||0,gn=gk?gk*(n1(t*1.5)-.5):0,gs=gk?gk*(n1(t*.8+20)-.5):0; const RK=R3.mul(R3.mul(R3.y((z.kopf||0)*(1-bx)+tw+re.y+gs*.2),R3.z((bx?b_.tilt*.45*bx:0)+re.r+ft*.35+gs*.16)),R3.x((z.nick||0)+gn*.3+(swi?-.75:neig*.2)-hk*.28+re.p+bx*.13+(art==="rede"?Math.sin(t*2.6)*.05:0))), kn=V.add(XC(J.hals),[0,-.018,0]); setz(out,2,RK,J.hals,kn);
  /* Beine */
  for(const [k,s,i,v] of [["L",1,9,0],["R",-1,12,Math.PI]]){
    const h=XH(J["o"+k]); let a,p=[.12*s,0,1],fuss=0;
    if(tz){ if((k==="L"?0:1)===ts){ const w=Math.pow(Math.sin(tp*Math.PI),.9)*1.15; a=[h[0]+.02*s,h[1]-Math.cos(w)*.84,h[2]+Math.sin(w)*.84]; p=[0,1,.4]; fuss=-w*.7; } else a=[.09*s,.085+Math.abs(Math.sin(tk*2))*.05,0]; } else if(si){ a=[.13*s,.085,.44+(k==="L"?.05:-.02)]; p=[.1*s,.6,1]; }
    else if(art==="reit"){ a=[.33*s,.33+Math.sin(ph*2)*.01,.1]; p=[.75*s,.1,1]; fuss=-.25; }
    else if(swi){ const q=Math.sin(t*(g>.2?6.5:3)+(k==="L"?0:Math.PI)); a=[.11*s,h[1]-.12+q*.13,h[2]-.72]; p=[.1*s,-.4,1]; fuss=1.1; }
    else if(art==="duck"){ a=[.13*s,.085,k==="L"?.2:-.25]; if(k==="R") fuss=.7; }
    else { const w=(ph+v)%TAU, u=((w/TAU)%1+1)%1, du=lerp(.62,.36,lf), hub=lerp(.075,.26,lf), sl=(z.schritt||.7)*.5; let zz,yy;
      if(u<du){ const q=u/du; zz=lerp(sl*(1-.2*lf),-sl,q); yy=.085+Math.pow(q,5)*.075; fuss=lerp(-.28*(1-lf*.6),0,smooth(0,.18,q))+Math.pow(q,3)*.75; }
      else { const q=(u-du)/(1-du),e=q*q*(3-2*q); zz=lerp(-sl,sl*(1-.2*lf),e); yy=.085+.075*(1-q)+Math.sin(Math.min(q*1.25,1)*Math.PI)*hub; fuss=lerp(.75+lf*.4,-.28,smooth(0,.75,q)); }
      const st=[J["a"+k][0]+.012*s,.085,(k==="L"?.035:-.035)]; a=[lerp(st[0],.075*s+seit*.6,g),lerp(st[1],yy,g),lerp(st[2],zz-.02,g)]; fuss*=g;
      if(z.rueck) a[2]=lerp(st[2],-zz,g); }
    if(fb&&!ft) a[1]+=k==="L"?fb[0]:fb[1];
    let fy=art==="reit"?.3*s:.1*s*(1-g); if(bx>0){ const u=((ph/TAU+(k==="L"?0:.5))%1+1)%1,gg=clamp(z.gang||0,0,1),of=u<.5?1-4*u:-1+4*(u-.5),he=u>=.5?Math.sin((u-.5)*TAU)*.055*gg:0,mv=z.mv||[0,0],li=k==="L"; const b=[(li?.125:-.15)+mv[0]*of*.12*gg,(li?.087:.112+b_.ferse*.035)+he,(li?.2+b_.vor*.85:-.22)+mv[1]*of*.12*gg-.0]; a=V.mix(a,b,bx); fuss=lerp(fuss,li?-.02:.3+b_.ferse*.4,bx); fy=lerp(fy,li?-.12:-.8+b_.ferse*.75,bx); p=V.mix(p,[Math.sin(fy)*.9+.05*s,0,1],bx); }
    if(ft&&art!=="duck"){ a=[a[0]+.05*s*ft,a[1],a[2]+(k==="L"?.05:-.1)*ft]; }
    const [kn2,an]=knick(h,a,LB[0],LB[1],p); glied(out,i,J["o"+k],J["k"+k],[0,0,1],h,kn2,p); glied(out,i+1,J["k"+k],J["a"+k],[0,0,1],kn2,an,V.add(p,[0,.2,0]));
    setz(out,i+2,R3.mul(R3.y(fy),R3.x(fuss)),J["a"+k],an); }
  /* Arme: Winkel nach vorn, zur Seite, Ellbogen */
  for(const [k,s,i] of [["L",1,3],["R",-1,6]]){
    const sw=-s1*s*(k==="L"?1:1); let v=(.42+.45*lf)*sw*g+.03, o=.13+.05*lf*g, e=.16+(.18+1.25*lf)*g+Math.max(sw,0)*.25*g, ein=.05+.25*lf*g, hd=0;
    if(z.rock&&art==="steh"){ o=Math.max(o,.36); v+=.06; e=Math.max(e*.8,.26); ein=-.04; }
    if(art==="reit"){ v=.62; o=.12; e=.95; ein=.45; } if(si){ v=.45; o=.22; e=.95; ein=.35; }
    if(tz){ v=.3+Math.sin(tk*2+s)*.2; o=.62; e=.75; ein=.5; } if(art==="karten"){ v=.62; e=1.2; ein=.32; o=.2; if(k==="R"){ const m=Math.pow(Math.max(0,Math.sin(t*.9)),8); v+=.35*m; e-=.55*m; } } if(art==="klavier"){ v=.6; e=.98+Math.sin(t*9.9+s*1.6)*.08; ein=Math.sin(t*1.3+s)*.28; o=.12; }
    if(art==="trink"&&k==="R"){ const m=smooth(.55,.85,Math.sin(t*.6)); v=lerp(.55,1.0,m); e=lerp(1.0,1.95,m); ein=lerp(.3,.62,m); } if(z.prost&&k==="R"){ v=2.15; e=.4; ein=.1; o=.15; } if(z.tablett&&k==="L"){ v=.55; o=.42; e=1.95; ein=-.15; }
    if(art==="angel"){ v=k==="R"?.6:.72; e=k==="R"?1.0:.8; ein=.22; o=.08; } if(art==="rede"){ const m=Math.sin(t*2.1+s)*.5+.5; if(k==="R"||m>.55){ v=.3+.25*m; e=1.1+.35*Math.sin(t*3.1+s*2); o=.2; ein=.1; } }
    const ge=z.geste&&!bx&&!ft&&zi<.01&&(art==="steh"||art==="sitz")?z.geste*(1-g):0; if(ge>.01){ const q1=n1(t*.55+s*7),q2=n1(t*.9+s*3+40),ak=smooth(k==="R"?.18:.42,k==="R"?.44:.68,q1)*ge; v=lerp(v,.42+.3*q2,ak); e=lerp(e,1.15+.4*Math.sin(t*3.3+s)*q2,ak); ein=lerp(ein,.08+.3*q2,ak); o=lerp(o,.2+.14*q1,ak); hd=.25*Math.sin(t*3.9+s)*ak; } if(art==="lehn"){ v=.25; o=.22; e=1.75; ein=1.1; } if(art==="arbeit"){ const m=Math.sin(t*4.2); if(k==="R"){ v=1.5+m*.9; e=.7-m*.4; o=.15; } else { v=.7; e=.8; } } if(art==="putz"){ v=.55; e=1.25; ein=.3+Math.sin(t*4+(k==="R"?0:1.5))*.2; o=.12; }
    if(swi){ const q=t*(g>.2?3.4:1.8)+(k==="L"?0:Math.PI); v=1.9+Math.sin(q)*1.05; o=.25+.2*Math.cos(q); e=.5-.35*Math.sin(q); ein=.1; }
    if(art==="hoch"){ v=2.7; o=.35; e=.35; ein=0; } if(art==="duck"){ v=2.0; e=2.0; o=.4; ein=.5; }
    if(ft){ const q=Math.min(1,ft*1.5); v=lerp(v,k==="L"?.35:-.1,q); o=lerp(o,k==="L"?.95:.6,q); e=lerp(e,k==="L"?.7:.35,q); ein=lerp(ein,0,q); }
    let tv=v,to=o,te=e,tn=ein;
    if(zi>0){ const n=(z.neig||0); if(z.gewehr){ if(k==="R"){ tv=.95+n; to=.35; te=1.32; tn=.5; } else { tv=1.3+n; to=-.18; te=.42; tn=.15; } } else if(k==="R"){ tv=Math.PI/2+n-.03; to=-.12; te=.1; tn=0; hd=(z.stoss||0)*.7; } v=lerp(v,tv,zi); o=lerp(o,to,zi); e=lerp(e,te,zi); ein=lerp(ein,tn,zi); }
    const S=XC(J["s"+k]); const RR=zi>.01&&(k==="R"||z.gewehr)||art!=="steh"?R3.y((sway*-.9+tw)):RC;
    const ri=(a,o2)=>[Math.sin(o2)*s,-Math.cos(a)*Math.cos(o2),Math.sin(a)*Math.cos(o2)], po=a=>[.25*s,-Math.sin(a),-Math.cos(a)];
    let E=V.add(S,V.mul(R3.v(RR,ri(v,o)),LA[0])), H=V.add(E,V.mul(R3.v(RR,ri(v+e,-ein)),LA[1])), F=V.add(H,R3.v(RR,ri(v+e+hd-.05,-ein*.6))), pE=R3.v(RR,po(v)),pU=R3.v(RR,po(v+e)),pH=R3.v(RR,po(v+e+hd));
    if(bx>0&&!(zi>.01)){ /* Hand folgt dem Schlagweg, der Ellbogen ergibt sich */ const G=b_[k],kv=V.sub(kn,J.hals),of=z.schlag&&z.schlag.arm===k?1-Math.min(1,b_.vor*8):1; let T=V.add(G.p,[kv[0]*of,kv[1]*lerp(.35,1,of),kv[2]*of+(1-of)*b_.vor]); if(bx<1) T=V.mix(H,T,bx); const po2=V.mix(pE,G.e,bx); const [e2,h2]=knick(S,T,LA[0],LA[1],po2); E=e2; H=h2; const d=V.norm(V.sub(H,E)); F=V.add(H,d); pE=po2; pH=V.mix(pH,G.h,bx); pU=V.norm(V.add(V.mul(V.norm(po2),.55),V.mul(V.norm(pH),.45))); }
    glied(out,i,J["s"+k],J["e"+k],[0,0,-1],S,E,pE); glied(out,i+1,J["e"+k],J["h"+k],[0,0,-1],E,H,pU); glied(out,i+2,J["h"+k],J["f"+k],[0,0,-1],H,F,pH);
    if(k==="L") z.handL=H; if(k==="R"){ z.hand=H; z.handRi=V.norm(V.sub(F,H)); }
  }
  out.set(out.subarray(0,16),240);
}
const PL=[V.len(V.sub(PJ.vkL,PJ.vL)),V.len(V.sub(PJ.vfL,PJ.vkL)),V.len(V.sub(PJ.hkL,PJ.hL)),V.len(V.sub(PJ.hfL,PJ.hkL))];
/* Versatz der vier Beine: Galopp, Trab, Schritt. Ein Bein setzt auf, wenn (ph+V0) eine volle Runde erreicht. */
const BEINE={ gal:{vL:.0,vR:.9,hL:3.0,hR:3.8}, trab:{vL:0,vR:Math.PI,hL:Math.PI*1.06,hR:Math.PI*.06}, schritt:{vL:0,vR:Math.PI,hL:Math.PI*1.45,hR:Math.PI*.45} };
function hufAuf(a,b,gal,trab){ const B=gal>.5?BEINE.gal:trab?BEINE.trab:BEINE.schritt,o=[]; for(const n in B) if(Math.floor((a+B[n])/TAU)!==Math.floor((b+B[n])/TAU)) o.push(n); return o; }
function posierePferd(out,z,PJ_=PJ,PL_=PL,q_=1){ const ph=z.ph||0,g=clamp(z.gang||0,0,1),gal=z.lauf||0,t=z.t||0,tr=gal>.5?0:z.trab||0;
  const sp=z.sprung||0,su=z.sprungU||0; const wipp=Math.sin(ph+.6)*.07*gal*g*(1-sp), hy=(Math.sin(ph*(gal>.5?1:2))*(.012+.05*gal+.022*tr))*g*(1-sp)*q_; const RB=R3.mul(R3.x(wipp),R3.z(Math.sin(ph)*.012*g)),bn=[0,PJ_.rumpf[1]+hy,0]; setz(out,0,RB,PJ_.rumpf,bn); z.hub=hy; z.kipp=wipp;
  const XB=p=>V.add(bn,R3.v(RB,V.sub(p,PJ_.rumpf)));
  const fress=z.fress||0; const hr=R3.mul(R3.y((z.kopf||0)*.5),R3.x(wipp+Math.sin(ph*(gal>.5?1:2)+1)*.05*g+gal*.22+sp*(.16-.3*su)+fress*(PJ_.fress||1.35)+Math.sin(t*.5)*.02)),hn=XB(PJ_.hals); setz(out,1,hr,PJ_.hals,hn); const kn=V.add(hn,R3.v(hr,V.sub(PJ_.kopf,PJ_.hals))); setz(out,2,R3.mul(R3.y((z.kopf||0)),R3.x(-gal*.12+fress*.75+Math.sin(ph*2)*.03*g+Math.sin(t*.7)*.03)),PJ_.kopf,kn);
  setz(out,3,R3.mul(R3.x(.12+gal*g*.65+Math.sin(ph)*.06*g),R3.z(Math.sin(t*1.3)*.14*(1-gal))),PJ_.schweif,XB(PJ_.schweif));
  const V0=gal>.5?BEINE.gal:tr>.5?BEINE.trab:BEINE.schritt;
  for(const [n,i,vo] of [["vL",4,1],["vR",7,1],["hL",10,0],["hR",13,0]]){ const kk=n[0]+"k"+n[1],ff=n[0]+"f"+n[1]; const a=XB(PJ_[n]),r=PJ_[ff]; const u=(((ph+V0[n])/TAU)%1+1)%1,du=lerp(tr>.5?.5:.62,.34,gal),sl=(z.schritt||1)*.5,hub=lerp(.12+.06*tr,.3,gal)*q_; let zz,yy,fw;
    if(u<du){ const q=u/du; zz=lerp(sl,-sl,q); yy=r[1]; fw=q>.8?(q-.8)*3:0; } else { const q=(u-du)/(1-du),e=q*q*(3-2*q); zz=lerp(-sl,sl,e); yy=r[1]+Math.sin(q*Math.PI)*hub; fw=Math.sin(q*Math.PI)*1.1; }
    const c=[r[0]*(1-.25*g),lerp(r[1],yy,g),r[2]+zz*g*(vo?1:.92)+(gal*g*(vo?.08:.1)*q_)];
    if(sp>0){ /* Vorderbeine anziehen und zur Landung strecken, Hinterbeine schieben ab und folgen */ const vs=n[1]==="L"?.04:-.04; let y,q; if(vo){ const an=Math.sin(Math.min(1,su*1.35)*Math.PI*.5)*(1-smooth(.62,.95,su)); y=r[1]+.62*an+.08; q=r[2]+.1+.12*an+.34*smooth(.6,.95,su)+vs; fw=lerp(fw,1.5*an,sp); } else { const ab=1-smooth(.12,.45,su),an=smooth(.25,.6,su)*(1-smooth(.85,1,su)*.5); y=r[1]+.1+.5*an; q=r[2]-.55*ab-.12*an+vs; fw=lerp(fw,.9*ab+1.2*an,sp); } c[1]=lerp(c[1],y,sp); c[2]=lerp(c[2],q,sp); } const [k,f]=knick(a,c,PL_[vo?0:2],PL_[vo?1:3],vo?[0,0,1]:[0,.0,-1]);
    const po=vo?[0,0,1]:[0,0,-1]; glied(out,i,PJ_[n],PJ_[kk],po,a,k,po); glied(out,i+1,PJ_[kk],PJ_[ff],po,k,f,po); setz(out,i+2,R3.x(fw*Math.max(g,sp)),PJ_[ff],f); }
}

/* ---------- Shader ---------- */
const VS_FIG=GL_FRAME+`
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aB; layout(location=3) in vec4 aW; layout(location=4) in vec4 aM;
uniform mat4 uVP; uniform mat4 uMod; uniform mat4 uK[16]; uniform vec2 uFaust; uniform vec4 uGes; /* Mund offen, breit, Lid, Braue */ out vec3 vP; out vec3 vN; out vec3 vR; out vec3 vRN; out float vMf;
void main(){ mat4 k=uK[int(aB.x)]*aW.x+uK[int(aB.y)]*aW.y+uK[int(aB.z)]*aW.z+uK[int(aB.w)]*aW.w; vec3 q=aP,n=aN;
  if((aM.x<.5||abs(aM.x-7.)<.5)&&aP.y>1.53&&aP.y<1.76&&aP.z>.0&&abs(aP.x)<.1){ float ax=abs(aP.x),sx=sign(aP.x),vo=smoothstep(.0,.05,aP.z); float un=smoothstep(1.6264,1.6220,aP.y),w=un*smoothstep(.07,.018,ax)*smoothstep(1.53,1.578,aP.y)*vo*mix(1.,smoothstep(.0265,.009,ax),smoothstep(1.606,1.617,aP.y)*step(.055,aP.z));
    q.y-=uGes.x*.0135*w; q.z-=uGes.x*.0045*w; q.y+=uGes.x*.0018*(1.-un)*smoothstep(1.642,1.628,aP.y)*smoothstep(.03,.01,ax)*vo;
    float mu=smoothstep(.024,.006,abs(aP.y-1.6242))*smoothstep(.056,.022,ax)*smoothstep(.05,.075,aP.z),ec=smoothstep(.003,.02,ax); q.x+=sx*uGes.y*.0052*mu*ec; q.y+=max(uGes.y,0.)*.0042*mu*smoothstep(.01,.026,ax); q.z-=uGes.y*.0042*mu*(1.-.6*ec);
    q.y+=max(uGes.y,0.)*.003*smoothstep(.02,.004,length(vec2(ax-.042,aP.y-1.662)))*vo;
    float br=smoothstep(.017,.004,abs(aP.y-1.7125))*smoothstep(.03,.05,aP.z)*smoothstep(.064,.046,ax); q.y+=uGes.w>0.?uGes.w*.0052*br:uGes.w*.0062*br*smoothstep(.05,.010,ax); q.x+=min(uGes.w,0.)*sx*.0016*br; }
  float fa=aP.x>0.?uFaust.x:uFaust.y;
  if(aM.x<.5&&abs(aP.x)>.44&&aP.y<1.1&&fa>0.){ float sd=sign(aP.x); vec2 ax=vec2(0.64422,-0.76484),r=vec2(abs(aP.x)-0.51988,aP.y-1.00899),nn=vec2(aN.x*sd,aN.y); float u=dot(r,ax),v=dot(r,vec2(-ax.y,ax.x)),nu=dot(nn,ax),nv=dot(nn,vec2(-ax.y,ax.x));
    if(q.z>.0405&&u<.105){ float t=smoothstep(.02,.09,u)*fa; q.z-=.02*t; v-=.02*t; u-=.012*t; }
    else if(u>.086){ float s=(u-.086)*fa,R=.0205,w=min(s/R,4.1),r2=R+v; float c=cos(w),e=sin(w); u=.086+(u-.086)*(1.-fa)+e*r2; v=-R+c*r2; vec2 m=vec2(c*nu+e*nv,-e*nu+c*nv); nu=m.x; nv=m.y; q.z*=1.-.06*fa; }
    vec2 z=ax*u+vec2(-ax.y,ax.x)*v,m=ax*nu+vec2(-ax.y,ax.x)*nv; q=vec3(sd*(z.x+0.51988),z.y+1.00899,q.z); n=vec3(m.x*sd,m.y,n.z); }
  vec4 p=uMod*(k*vec4(q,1.)); vP=p.xyz; vN=mat3(uMod)*(mat3(k)*n); vR=aP; vRN=aN; vMf=aM.x; gl_Position=uVP*p; }`;
const FS_FIG=GL_FRAME+GL_LICHT+`
in vec3 vP; in vec3 vN; in vec3 vR; in vec3 vRN; in float vMf; out vec4 o; uniform vec3 uPal[24]; uniform vec4 uArt; uniform float uEgo; uniform vec4 uGes; uniform vec2 uBlick; /* Innenraum, Stoppeln, Muster, Alter */ uniform sampler2DArray uAlb; uniform sampler2DArray uNrm;
float ns(vec3 p,float s){ return mix(texture(uAlb,vec3(p.xy*s,0.)).a,texture(uAlb,vec3(p.zy*s+.3,0.)).a,smoothstep(.3,.7,abs(vRN.x))); }
void main(){
  if(uEgo>.5&&vR.y>1.44) discard; /* eigener Kopf in der Ego-Sicht */
  int vM=int(vMf+.5); vec3 N=normalize(vN); vec3 r=vR; float a=abs(r.x); vec3 c=uPal[vM]; c*=c; c=mix(vec3(dot(c,vec3(.35,.5,.15))),c,vM==0?.92:.74)*(vM==0?.86:.84); float ro=.85,sp=.035,wr=.12,ao=1.; vec3 q=abs(vRN); vec2 uv=q.x>q.z&&q.x>q.y?r.zy:(q.y>q.z?r.xz:r.xy); float g=ns(r,1.3),f=ns(r,5.);
  if(vM==0){ ro=.52; wr=.32; sp=.04; c*=.9+.25*(f-.5)+.2*(g-.5);
    if(r.y>1.5){ float m=length(vec2(r.x*.95,(r.y-1.624)*2.35))/.0235; float lip=(1.-smoothstep(.75,1.1,m))*step(.07,r.z); c=mix(c,c*vec3(.86,.5,.46),lip*(uArt.w<0.?.95:.55)); if(uArt.w<0.) c=mix(c,c*vec3(1.05,.62,.6),lip*.5);
      float ds=r.y-1.6242-r.x*r.x*3.,sl=1.-smoothstep(.0006,.0022,abs(ds)); c*=1.-.6*sl*step(a,.023)*step(.07,r.z);
      float mo=smoothstep(.05,.3,uGes.x)*smoothstep(.0027,.0019,abs(ds))*smoothstep(.0245,.021,a)*step(.07,r.z); if(mo>0.){ vec3 mi=mix(vec3(.045,.012,.01),vec3(.17,.05,.045),smoothstep(-.0008,-.0022,ds)*.7); float za=smoothstep(.0004,.0008,ds)*smoothstep(.0021,.0017,ds)*smoothstep(.0175,.0145,a); za*=.82+.18*smoothstep(.0,.0012,abs(fract(a/.0056)-.5)*.0056); mi=mix(mi,vec3(.62,.56,.45)*smoothstep(.02,.004,a*.7),za*smoothstep(.12,.4,uGes.x)); c=mix(c,mi,mo); ro=mix(ro,.28,mo); wr*=1.-mo; }
      float ba=smoothstep(.038,.008,length(vec2(a-.045,r.y-1.662)))+smoothstep(.02,.004,length(vec2(r.x,r.y-1.664)))*.8; c*=mix(vec3(1.),vec3(1.12,.82,.76),clamp(ba,0.,1.)*.75*step(0.,r.z));
      float by=1.7125+.006*smoothstep(.01,.034,a)-.010*smoothstep(.034,.052,a); float br=smoothstep(.0055,.002,abs(r.y-by))*smoothstep(.010,.016,a)*smoothstep(.054,.044,a)*step(.03,r.z); c=mix(c,uPal[7]*uPal[7]*.8,br*(uArt.w<0.?.65:.9)*(.7+.6*f));
      vec2 e=vec2(a-.0315,r.y-1.6915); float el=length(e*vec2(.72,1.25)); c*=1.-.42*smoothstep(.0175,.010,el)*step(.05,r.z);
      float wi=smoothstep(.0016,.0002,abs(r.y-1.6936+e.x*e.x*14.))*step(abs(e.x),.0135)*step(.07,r.z); c*=1.-.75*wi;
      float bt=uArt.y*smoothstep(1.668,1.64,r.y+max(.05-a,0.)*.25)*smoothstep(-.02,.02,r.z)*smoothstep(1.545,1.575,r.y)*(1.-lip); c=mix(c,c*.42+uPal[7]*uPal[7]*.12,bt*(.55+.6*f));
      if(uArt.w>0.){ float fa=0.; fa+=smoothstep(.0011,.0,abs(r.y-1.735-.002*sin(a*90.)))*step(a,.042); fa+=smoothstep(.0011,0.,abs(r.y-1.7475-.002*cos(a*80.)))*step(a,.036); fa+=smoothstep(.0016,0.,abs(a-.0245-(1.655-r.y)*.36))*smoothstep(1.618,1.626,r.y)*smoothstep(1.66,1.65,r.y); c*=1.-fa*.42*uArt.w*step(.03,r.z); }
      /* Zornesfalte, Lachfalte */ c*=1.-.45*max(-uGes.w,0.)*smoothstep(.0018,.0003,abs(a-.0055))*smoothstep(1.700,1.706,r.y)*smoothstep(1.727,1.718,r.y)*step(.05,r.z); c*=1.-.3*max(uGes.w,0.)*smoothstep(.0013,.0,abs(r.y-1.738-.0015*sin(a*90.)))*step(a,.04)*step(.03,r.z);
      c*=1.-.35*smoothstep(1.565,1.53,r.y); }
    /* Hand: Spalten zwischen den Fingern, Knöchel, Nägel */
    else if(a>.44&&r.y<1.1){ float kw=uArt.w<0.?.86:1.; vec2 ax=vec2(.64422,-.76484),h=vec2(a-.51988,r.y-1.00899); float u=dot(h,ax),v=dot(h,vec2(-ax.y,ax.x)),z=r.z/kw; float fi=clamp(floor((z+.04125)/.0205),0.,3.),dz=abs(z+.031-fi*.0205),ln=fi<.5?.07:fi<1.5?.082:fi<2.5?.079:.06; if(z<.041){ c*=1.-.62*smoothstep(.0066,.0101,dz)*smoothstep(.086,.1,u); float ob=smoothstep(-.1,.35,dot(vec2(vRN.x*sign(r.x),vRN.y),vec2(-ax.y,ax.x))+.35*dot(vec2(vRN.x*sign(r.x),vRN.y),ax)); c*=1.-ob*.22*smoothstep(.0022,.0004,abs(u-.092-ln*.46)); c*=1.-ob*.16*smoothstep(.002,.0004,abs(u-.092-ln*.42)); c=mix(c,c*vec3(1.1,.8,.74),ob*.35*smoothstep(.012,.003,abs(u-.09))*smoothstep(.009,.003,dz)); float na=ob*smoothstep(.0062,.0048,dz)*smoothstep(ln*.66,ln*.71,u-.092)*smoothstep(ln*1.02,ln*.95,u-.092); c=mix(c,c*vec3(1.12,1.02,.98)+.035,na); ro=mix(ro,.3,na); c*=1.-.3*ob*smoothstep(.0062,.0050,dz)*smoothstep(.0016,.0003,abs(u-.092-ln*.68)); } float se=smoothstep(.45,.7,ns(r,2.2))*smoothstep(.0,.03,.075-u); c*=1.-.08*se; }
    { vec3 pn=texture(uNrm,vec3(uv*7.,0.)).xyz; vec2 pk=pn.xy*2.-1.; N=normalize(N+vec3(pk.x,pk.y,pk.x)*.055); }  }
  else if(vM==13){ float sx=r.x<0.?-1.:1.; vec2 e0=vec2(r.x-sx*.0315,r.y-1.6912),e=e0-vec2(uBlick.x*.0046,uBlick.y*.0032); float l=length(e); c=vec3(.42,.37,.33); c=mix(c,uPal[13]*uPal[13]*(.25+.6*smoothstep(.002,.0055,l)),smoothstep(.0074,.0066,l)); c*=smoothstep(.0026,.0034,l); c+=.5*smoothstep(.0014,.0009,length(e-vec2(.002,.0024))); c*=smoothstep(.0,.006,.0055-e0.y+.001); c*=1.-.3*smoothstep(.008,.0125,abs(e0.x)); ro=.12; sp=.05; wr=.1; float lo=mix(.0062,-.0062,clamp(uGes.z,0.,1.05))-e0.x*e0.x*mix(14.,-8.,clamp(uGes.z,0.,1.)); if(e0.y>lo){ vec3 ha=uPal[0]*uPal[0]; c=mix(vec3(dot(ha,vec3(.35,.5,.15))),ha,.92)*vec3(.64,.55,.51)*(1.-.75*smoothstep(.0016,.0002,e0.y-lo)); ro=.55; sp=.035; wr=.3; } }
  else if(vM==19){ c=vec3(.012,.008,.006); ro=.1; }
  else if(vM==7||vM==18){ float s=texture(uAlb,vec3(vec2(vM==7?(r.y*3.+atan(r.x,r.z)*.0):r.y*.35,(r.x*3.+r.z*2.)*6.),3.)).a; float s2=texture(uAlb,vec3(vec2(vM==7?r.y*5.:r.y*.6,(r.x*3.+r.z*2.+sin(r.y*60.)*.008)*17.),3.)).a; c*=.28+.85*s+.75*s2*s2; ro=.5; sp=.06; N=normalize(N+((s-.5)*.6+(s2-.5)*.5)*vec3(1.,.1,-1.)); }
  else if(vM==3||vM==8||vM==21){ c*=.65+.8*g*mix(.8,1.2,f); ro=.42+.3*f; sp=.045; if(vM==3){ float st=smoothstep(.12,.0,r.y); c=mix(c,vec3(.32,.21,.12),st*.55*(g+.2)); ro=mix(ro,.95,st*.6); if(r.y<.022) c*=.35; } }
  else if(vM==9){ ro=.28; sp=.55; c*=.8+.4*f; }
  else if(vM==14){ c*=.6+.8*texture(uAlb,vec3(uv*4.,3.)).a; ro=.35; }
  else if(vM==16){ float fl=ns(r,.42); c*=.66+.5*g; c*=.86+.28*texture(uAlb,vec3(uv*vec2(5.,1.6),3.)).a; c=mix(c,c*.32,smoothstep(.72,.3,r.y)*uArt.z); ro=.5; sp=.04; if(uArt.w>.5){ float k=smoothstep(.485,.515,fl+.06*sin(r.z*5.+1.)); c=mix(c,vec3(.72,.66,.57),k); } if(uArt.y>.5){ c=mix(c,vec3(.75,.7,.62),smoothstep(.03,.015,abs(r.x)+.02*(f-.5))*smoothstep(1.62,1.7,r.y)*step(1.08,r.z)); c=mix(c,vec3(.72,.66,.58),smoothstep(.34,.3,r.y+.05*(f-.5))*step(r.x,0.)); } c=mix(c,c*vec3(.55,.45,.42),smoothstep(.09,.04,distance(r,vec3(0.,1.64,1.45)))); }
  else if(vM==22){ /* Tierfell: Rücken, Bauch, Muster, Wolle */ float bu=smoothstep(.15,-.75,vRN.y); c=uPal[22]*uPal[22]; vec3 ba=uPal[23]*uPal[23]; c=mix(c,ba,bu*.85); float s=texture(uAlb,vec3(uv*vec2(7.,2.2),3.)).a; c*=(.62+.38*g+.4*s)*.6; c=mix(c,c*.55,smoothstep(.35,.95,vRN.y)*.35); if(uArt.w>.5){ float k=smoothstep(.49,.515,ns(r,.36)+.05*sin(r.z*6.)); c=mix(c,vec3(.5,.46,.39),k); } if(uArt.y>.5){ float w=ns(r,7.); c*=.75+.5*w; N=normalize(N+(w-.5)*.9*vec3(1.,.4,1.)); } else N=normalize(N+(s-.5)*.35*vec3(1.,.3,1.)); ro=.78; sp=.03; wr=.2; }
  else if(vM==17){ c*=.7+.6*f; ro=.5; }
  else { /* Stoffe */ vec3 n=texture(uNrm,vec3(uv*(vM==6?1.2:2.2),vM==6?0.:13.)).xyz; vec2 k=(n.xy*2.-1.)*(vM==6?.12:.26); N=normalize(N+vec3(k.x,k.y,k.x)*.8); c*=.72+.5*g; c*=.92+.2*(f-.5); ro=vM==4||vM==5?.8:.92; sp=.03;
    float si=pow(1.-max(dot(N,normalize(uCam.xyz-vP)),0.),3.); c*=1.+si*.5;
    if(vM==1){ float w=mod(floor(uArt.z+.5),4.); if(w==1.){ float s=smoothstep(.35,.5,abs(fract(uv.x*38.)-.5)); c=mix(c,c*.42,s*.75); } if(w==2.){ vec2 s=smoothstep(.2,.3,abs(fract(uv*17.)-.5)); c*=mix(1.,.45,s.x)*mix(1.,.5,s.y); } if(r.z>0.){ float kn=length(vec2(r.x,fract(r.y*11.)/11.-.045)); c=mix(c,vec3(.6,.55,.46),smoothstep(.0062,.005,kn)*step(.05,r.z)); c*=1.-.4*smoothstep(.0014,.0004,abs(a-.017))*step(.05,r.z)*step(a,.03); } }
    if(vM==4){ if(r.z>0.){ float kn=length(vec2(r.x-.019,fract(r.y*15.)/15.-.03)); float kk=smoothstep(.0068,.0056,kn)*step(r.y,1.29)*step(1.02,r.y); c=mix(c,vec3(.55,.42,.2),kk); ro=mix(ro,.3,kk); sp=mix(sp,.4,kk); } float w=step(3.5,uArt.z); c*=1.-w*.4*step(.42,fract(uv.x*45.)); 
      float ta=smoothstep(.003,.001,abs(r.y-1.1-.0*a))*step(.07,a)*step(a,.12)*step(.04,r.z); c*=1.-.55*ta; }
    if(vM==5&&r.z>0.){ float na=smoothstep(.004,.0015,abs(a-.04-max(r.y-1.2,0.)*.3-max(1.1-r.y,0.)*.0625)); c*=1.-.3*na; float ta=smoothstep(.0035,.001,abs(r.y-.95))*step(.12,a)*step(a,.2); c*=1.-.5*ta; }
    if(vM==2||vM==5||vM==10){ c=mix(c,vec3(.33,.22,.13),smoothstep(.42,.05,r.y)*.5*(g+.25)); }
    if(vM==10&&uArt.z>.5){ vec2 s=fract(uv*vec2(26.)+vec2(0.,step(.5,fract(uv.x*13.))*.5))-.5; c=mix(c,vec3(.72,.66,.55),smoothstep(.17,.11,length(s))*.75); if(r.z>0.) c=mix(c,vec3(.6,.55,.45),smoothstep(.006,.005,length(vec2(r.x,fract(r.y*20.)/20.-.025)))*step(1.12,r.y)); }
    if(vM==11) c*=.95;
  }
  if(vM>0&&vM<13&&vM!=7&&vM!=6) ao*=mix(1.,.72,smoothstep(.75,.2,r.y)*step(r.y,.75)*.6);
  if(vM<13){ ao*=mix(.68,1.,smoothstep(.0,.13,abs(a-.16)+step(1.42,r.y)+step(r.y,.95))); }
  { float nw=uArt.x>.5?0.:naesse(vP,vec3(0.,1.,0.)); if(nw>.01){ bool ha=vM==0||vM==13||vM==19; c*=mix(1.,ha?.94:.58,nw); ro=mix(ro,ha?.3:max(.22,ro*.5),nw); sp=mix(sp,max(sp,.045),nw); } }
  vec3 l=beleuchte(c,N,vP,ro,ao*mix(1.,.42,uArt.x),sp,wr);
  if(vM==0){ float t=pow(clamp(1.-abs(dot(N,normalize(uCam.xyz-vP))),0.,1.),2.); l+=c*vec3(.5,.14,.07)*uSunC.rgb*t*.1; }
  o=vec4(dunst(l,vP),1.);
}`;
const FS_LEER=`void main(){}`;

"use strict";
/* Dusty Gulch – Grafikkern (WebGL2, ohne fremde Bibliothek)
   Mathe, Shader, Materialien (werden beim Start berechnet), Schatten, Himmel, Nachbearbeitung. */

/* ---------- Mathe ---------- */
const clamp = (x,a,b)=>x<a?a:x>b?b:x, lerp = (a,b,t)=>a+(b-a)*t;
const smooth = (a,b,x)=>{ x = clamp((x-a)/(b-a),0,1); return x*x*(3-2*x); };
const TAU = Math.PI*2;
const winkelDiff = (a,b)=>{ let d=(b-a)%TAU; if(d>Math.PI)d-=TAU; if(d<-Math.PI)d+=TAU; return d; };
const V = {
  add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],
  mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s], dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
  cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
  len:a=>Math.hypot(a[0],a[1],a[2]), norm:a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l];},
  mix:(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)]
};
const M4 = {
  id:()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]),
  mul(a,b,o=new Float32Array(16)){
    for(let c=0;c<4;c++){ const x=b[c*4],y=b[c*4+1],z=b[c*4+2],w=b[c*4+3];
      for(let r=0;r<4;r++) o[c*4+r]=a[r]*x+a[4+r]*y+a[8+r]*z+a[12+r]*w; } return o; },
  persp(f,asp,n,fa){ const t=1/Math.tan(f/2); return new Float32Array([t/asp,0,0,0,0,t,0,0,0,0,(fa+n)/(n-fa),-1,0,0,2*fa*n/(n-fa),0]); },
  ortho(r,t,n,f){ return new Float32Array([1/r,0,0,0,0,1/t,0,0,0,0,-2/(f-n),0,0,0,-(f+n)/(f-n),1]); },
  look(e,c,u){ const z=V.norm(V.sub(e,c)),x=V.norm(V.cross(u,z)),y=V.cross(z,x);
    return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-V.dot(x,e),-V.dot(y,e),-V.dot(z,e),1]); },
  trs(p,ry=0,s=1){ const c=Math.cos(ry)*s,n=Math.sin(ry)*s; return new Float32Array([c,0,-n,0,0,s,0,0,n,0,c,0,p[0],p[1],p[2],1]); },
  rotX(a){ const c=Math.cos(a),s=Math.sin(a); return new Float32Array([1,0,0,0,0,c,s,0,0,-s,c,0,0,0,0,1]); },
  rotZ(a){ const c=Math.cos(a),s=Math.sin(a); return new Float32Array([c,s,0,0,-s,c,0,0,0,0,1,0,0,0,0,1]); },
  pt(m,p){ return [m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]]; },
  dir(m,p){ return [m[0]*p[0]+m[4]*p[1]+m[8]*p[2],m[1]*p[0]+m[5]*p[1]+m[9]*p[2],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]]; },
  inv(m){ const o=new Float32Array(16),a=m; const
    b00=a[0]*a[5]-a[1]*a[4],b01=a[0]*a[6]-a[2]*a[4],b02=a[0]*a[7]-a[3]*a[4],b03=a[1]*a[6]-a[2]*a[5],b04=a[1]*a[7]-a[3]*a[5],b05=a[2]*a[7]-a[3]*a[6],
    b06=a[8]*a[13]-a[9]*a[12],b07=a[8]*a[14]-a[10]*a[12],b08=a[8]*a[15]-a[11]*a[12],b09=a[9]*a[14]-a[10]*a[13],b10=a[9]*a[15]-a[11]*a[13],b11=a[10]*a[15]-a[11]*a[14];
    const d=1/(b00*b11-b01*b10+b02*b09+b03*b08-b04*b07+b05*b06);
    o[0]=(a[5]*b11-a[6]*b10+a[7]*b09)*d;o[1]=(a[2]*b10-a[1]*b11-a[3]*b09)*d;o[2]=(a[13]*b05-a[14]*b04+a[15]*b03)*d;o[3]=(a[10]*b04-a[9]*b05-a[11]*b03)*d;
    o[4]=(a[6]*b08-a[4]*b11-a[7]*b07)*d;o[5]=(a[0]*b11-a[2]*b08+a[3]*b07)*d;o[6]=(a[14]*b02-a[12]*b05-a[15]*b01)*d;o[7]=(a[8]*b05-a[10]*b02+a[11]*b01)*d;
    o[8]=(a[4]*b10-a[5]*b08+a[7]*b06)*d;o[9]=(a[1]*b08-a[0]*b10-a[3]*b06)*d;o[10]=(a[12]*b04-a[13]*b02+a[15]*b00)*d;o[11]=(a[9]*b02-a[8]*b04-a[11]*b00)*d;
    o[12]=(a[5]*b07-a[4]*b09-a[6]*b06)*d;o[13]=(a[0]*b09-a[1]*b07+a[2]*b06)*d;o[14]=(a[13]*b01-a[12]*b03-a[14]*b00)*d;o[15]=(a[8]*b03-a[9]*b01+a[10]*b00)*d; return o; }
};
/* Zufall mit festem Startwert, damit die Welt immer gleich aussieht */
let _saat = 7;
const rnd = (a=1,b)=>{ _saat=(_saat*16807)%2147483647; const r=(_saat-1)/2147483646; return b===undefined?r*a:a+r*(b-a); };
const waehle = l=>l[Math.floor(rnd(l.length))%l.length];
const h2 = (x,y)=>{ let n=Math.imul(x|0,374761393)+Math.imul(y|0,668265263); n=Math.imul(n^(n>>>13),1274126177); return ((n^(n>>>16))>>>0)/4294967295; };
function vn(x,y){ const i=Math.floor(x),j=Math.floor(y); let f=x-i,g=y-j; f=f*f*(3-2*f); g=g*g*(3-2*g);
  return lerp(lerp(h2(i,j),h2(i+1,j),f),lerp(h2(i,j+1),h2(i+1,j+1),f),g); }
const fbm = (x,y,o=4)=>{ let s=0,a=.5; for(let i=0;i<o;i++){ s+=a*vn(x,y); x=x*2.03+17.1; y=y*2.03+9.2; a*=.5; } return s; };

/* ---------- Material-Ebenen ---------- */
const L = { glatt:0, fassade:1, bretter:2, balken:3, schindel:4, blech:5, putz:6, ziegel:7, erde:8, sand:9, gras:10, fels:11, eisen:12, stoff:13, halm:14, laub:15, glas:16, schild:17, licht:18 };
const KACHEL = [1.5,1.6,1.2,1,1.8,1.6,2.4,1.5,3,3,3,5,1,.5,1,1,1,1,1];

/* ---------- GLSL-Bausteine ---------- */
const GL_FRAME = `
layout(std140) uniform Frame{
  mat4 uSM0; mat4 uSM1;
  vec4 uCam;   /* xyz, Zeit */
  vec4 uSun;   /* Richtung zum Licht, Nacht 0..1 */
  vec4 uSunC;  /* Lichtfarbe, Dunst */
  vec4 uZen; vec4 uHor; vec4 uAmb; vec4 uGnd;
  vec4 uGlow;  /* Farbe um die Sonne, Anzahl Lampen */
  vec4 uSunD;  /* echte Sonnenrichtung */
  vec4 uPL[10]; vec4 uPLC[10];
  vec4 uWet;   /* Nässe, Regen, Wolken, Wind */
  vec4 uWe2;   /* Blitz, Richtung, Saat, Mondphase */
  vec4 uDK;    /* Dachkarte: Höhe oben, Tiefe; Spuren: Grösse, an */
  mat4 uDM;    /* Blick von oben */
};
vec3 atm(vec3 d){
  float h=max(d.y,0.); vec3 c=mix(uHor.rgb,uZen.rgb,1.-exp(-h*3.6));
  float s=max(dot(d,uSunD.xyz),0.);
  return c+uGlow.rgb*(pow(s,6.)*.35*exp(-h*2.)+pow(s,90.)*.8);
}`;
const GL_LICHT = `
uniform highp sampler2DShadow uSh0; uniform highp sampler2DShadow uSh1; uniform highp sampler2D uDach;
/* Liegt der Punkt im Freien? 0 = unter Dach */
float offen(vec3 P){ vec3 c=(uDM*vec4(P,1.)).xyz*.5+.5; if(max(abs(c.x-.5),abs(c.y-.5))>.49) return 1.; float s=0.,t=1.5/float(textureSize(uDach,0).x); for(int i=0;i<4;i++) s+=smoothstep(.0048,.0022,c.z-texture(uDach,c.xy+(vec2(i&1,i>>1)*2.-1.)*t).r); return s*.25; }
float naesse(vec3 P,vec3 N){ return uWet.x>.01?uWet.x*offen(P+N*.3):0.; }
float schatten(vec3 P,vec3 N){
  vec3 q=P+N*.035; vec4 a=uSM0*vec4(q,1.); vec3 c=a.xyz*.5+.5;
  vec2 e=abs(c.xy-.5); float s=0.;
  if(max(e.x,e.y)<.485&&c.z<1.){
    float t=1./float(textureSize(uSh0,0).x);
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++) s+=texture(uSh0,vec3(c.xy+vec2(i,j)*t*1.1,c.z-.0006));
    return s/9.;
  }
  q=P+N*.16; a=uSM1*vec4(q,1.); c=a.xyz*.5+.5; e=abs(c.xy-.5);
  if(max(e.x,e.y)<.49&&c.z<1.){
    float t=1./float(textureSize(uSh1,0).x);
    for(int i=0;i<2;i++)for(int j=0;j<2;j++) s+=texture(uSh1,vec3(c.xy+(vec2(i,j)-.5)*t*1.2,c.z-.001));
    return mix(s/4.,1.,smoothstep(.42,.49,max(e.x,e.y)));
  }
  return 1.;
}
vec3 beleuchte(vec3 alb,vec3 N,vec3 P,float ro,float ao,float sp,float wrap){
  vec3 Vd=normalize(uCam.xyz-P), Ld=uSun.xyz, H=normalize(Vd+Ld);
  float nl=dot(N,Ld), df=clamp((nl+wrap)/(1.+wrap),0.,1.);
  float sh=nl>-wrap?schatten(P,N):0.;
  float a=ro*ro, nh=max(dot(N,H),0.), dn=nh*nh*(a*a-1.)+1.;
  float D=min(a*a/(3.1416*dn*dn),12.), F=sp+(1.-sp)*pow(1.-max(dot(H,Vd),0.),5.);
  vec3 c=uSunC.rgb*sh*(alb*df+vec3(D*F*.25)*max(nl,0.));
  vec3 am=mix(uGnd.rgb,uAmb.rgb,N.y*.5+.5);
  /* etwas gerichtetes Himmelslicht, sonst wirken Schattenseiten flach */
  am*=.82+.18*dot(N,normalize(vec3(-uSun.x,.6,-uSun.z)));
  c+=alb*am*ao;
  float fr=pow(1.-max(dot(N,Vd),0.),4.)*(1.-ro);
  c+=atm(reflect(-Vd,N))*fr*.35*ao;
  int n=int(uGlow.w);
  for(int i=0;i<n;i++){ vec3 l=uPL[i].xyz-P; float d2=dot(l,l), r=uPL[i].w;
    float f=clamp(1.-d2/(r*r),0.,1.); if(f>0.){ l*=inversesqrt(d2+.0001);
      float k=clamp((dot(N,l)+wrap+.15)/(1.15+wrap),0.,1.); c+=(alb*k+pow(max(dot(N,normalize(l+Vd)),0.),24.)*sp*2.)*uPLC[i].rgb*f*f/(1.+d2*.35); } }
  return c;
}
vec3 dunst(vec3 c,vec3 P){
  vec3 d=P-uCam.xyz; float l=length(d); d/=l;
  float f=1.-exp(-pow(l*uSunC.w,1.35)); f*=mix(1.,.55,clamp(P.y/160.,0.,1.));
  return mix(c,atm(vec3(d.x,max(d.y,.02),d.z)),clamp(f,0.,1.));
}`;

/* ---------- Grafik-Objekt ---------- */
const GX = {
  gl:null, progs:{}, breite:0, hoehe:0, skala:1, gut:true,
  init(cv, gut){
    const gl = this.gl = cv.getContext("webgl2",{antialias:false,alpha:false,powerPreference:"high-performance"});
    if(!gl) return false;
    this.cv=cv; this.gut=gut;
    { /* Welche Grafikkarte rechnet? stark = eigene Karte, mittel = eingebauter Chip, keine = Browser rechnet ohne Grafikkarte */
      let n=""; try{ const e=gl.getExtension("WEBGL_debug_renderer_info"); n=String(gl.getParameter(e?e.UNMASKED_RENDERER_WEBGL:gl.RENDERER)||""); }catch(e){}
      const m=n.match(/^ANGLE \([^,]*,\s*(.+?)(?:\s*\(0x[0-9a-f]+\))?(?:\s+Direct3D.*|,.*)?\)$/i); this.karte=(m?m[1]:n).replace(/^ANGLE Metal Renderer:\s*/i,"").replace(/\((R|TM)\)/gi,"").replace(/\s+/g," ").trim()||"unbekannt";
      this.klasse=/swiftshader|llvmpipe|softpipe|basic render|software/i.test(n)?"keine":/nvidia|geforce|quadro|\brtx\b|\bgtx\b|radeon (rx|pro)|\barc\b.*\b[ab]\d{3}|apple m\d/i.test(n)?"stark":"mittel";
      this.rein=gut?(this.klasse==="stark"?16:8):2; }
    this.hdr = !!(gl.getExtension("EXT_color_buffer_float")||gl.getExtension("EXT_color_buffer_half_float"));
    this.aniso = gl.getExtension("EXT_texture_filter_anisotropic");
    this.ubo=gl.createBuffer(); this.uboD=new Float32Array(32+9*4+80+28);
    gl.bindBuffer(gl.UNIFORM_BUFFER,this.ubo); gl.bufferData(gl.UNIFORM_BUFFER,this.uboD.byteLength,gl.DYNAMIC_DRAW);
    gl.bindBufferBase(gl.UNIFORM_BUFFER,0,this.ubo);
    this.leerVAO=gl.createVertexArray();
    { const s=gut?(this.klasse==="stark"?4096:2048):1024; this.schattenInit(s,s); }
    return true;
  },
  prog(name,vs,fs,defs=""){
    const gl=this.gl, p=gl.createProgram();
    for(const [t,s] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const o=gl.createShader(t);
      gl.shaderSource(o,"#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DArray;\n"+defs+s);
      gl.compileShader(o);
      if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)&&!gl.isContextLost()) throw new Error(name+": "+gl.getShaderInfoLog(o));
      gl.attachShader(p,o);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)&&!gl.isContextLost()) throw new Error(name+": "+gl.getProgramInfoLog(p));
    const b=gl.getUniformBlockIndex(p,"Frame"); if(b!==gl.INVALID_INDEX) gl.uniformBlockBinding(p,b,0);
    const u={}, n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);
    for(let i=0;i<n;i++){ const a=gl.getActiveUniform(p,i), k=a.name.replace("[0]",""); const l=gl.getUniformLocation(p,a.name); if(l) u[k]=l; }
    gl.useProgram(p);
    const E={uAlb:0,uNrm:1,uSign:2,uSh0:3,uSh1:4,uMask:5,uTex:6,uTiefe:7,uAO:8,uBloom:9,uDach:10,uSpur:11,uStrahl:12};
    for(const k in E) if(u[k]) gl.uniform1i(u[k],E[k]);
    return this.progs[name]={p,u};
  },
  nutze(n){ const q=this.progs[n]; this.gl.useProgram(q.p); return q.u; },
  schattenInit(a,b){
    const gl=this.gl; this.sm=[a,b].map((s,i)=>{
      const t=gl.createTexture(); gl.activeTexture(gl.TEXTURE3+i); gl.bindTexture(gl.TEXTURE_2D,t);
      gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,s,s);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
      for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
      for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
      const f=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t,0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      return {t,f,s};
    });
  },
  tex(w,h,fmt,unit,lin=true){
    const gl=this.gl,t=gl.createTexture(); gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texStorage2D(gl.TEXTURE_2D,1,fmt,w,h);
    const f=lin?gl.LINEAR:gl.NEAREST;
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,f); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,f);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    return t;
  },
  fbo(w,h,fmt,unit){ const gl=this.gl,t=this.tex(w,h,fmt,unit),f=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0); return {t,f,w,h}; },
  msaa:4, aus:[0,0],
  /* w,h: so fein wird gerechnet; aw,ah: Pixel des Bildschirms */
  groesse(w,h,aw=w,ah=h){
    const gl=this.gl; w=Math.max(2,Math.round(w)); h=Math.max(2,Math.round(h)); aw=Math.max(2,Math.round(aw)); ah=Math.max(2,Math.round(ah));
    if(aw!==this.aus[0]||ah!==this.aus[1]){ this.aus=[aw,ah]; this.cv.width=aw; this.cv.height=ah; }
    if(w===this.breite&&h===this.hoehe&&this.msaa===this._ms) return; this._ms=this.msaa; this.breite=w; this.hoehe=h;
    if(this.z){ for(const o of this.z.weg) o(); }
    const fmt=this.hdr?gl.RGBA16F:gl.RGBA8, weg=[];
    const F=(w,h,f,u)=>{ const o=this.fbo(w,h,f,u); weg.push(()=>{gl.deleteTexture(o.t);gl.deleteFramebuffer(o.f);}); return o; };
    const farbe=F(w,h,fmt,6);
    const td=this.tex(w,h,gl.DEPTH_COMPONENT24,7,false); weg.push(()=>gl.deleteTexture(td));
    gl.bindFramebuffer(gl.FRAMEBUFFER,farbe.f); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,td,0);
    const smp=gl.getInternalformatParameter(gl.RENDERBUFFER,fmt,gl.SAMPLES)||[]; const n=Math.min(this.msaa,smp[0]||0);
    let ms=null;
    if(n>1){ const f=gl.createFramebuffer(),c=gl.createRenderbuffer(),d=gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,f);
      gl.bindRenderbuffer(gl.RENDERBUFFER,c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER,n,fmt,w,h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,c);
      gl.bindRenderbuffer(gl.RENDERBUFFER,d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER,n,gl.DEPTH_COMPONENT24,w,h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE) ms=f;
      weg.push(()=>{gl.deleteFramebuffer(f);gl.deleteRenderbuffer(c);gl.deleteRenderbuffer(d);}); }
    const hw=Math.max(1,w>>1),hh=Math.max(1,h>>1),qw=Math.max(1,w>>2),qh=Math.max(1,h>>2);
    this.z={weg,farbe,td,ms,ldr:F(w,h,gl.RGBA8,6),ao:F(hw,hh,gl.RGBA8,8),b1:F(qw,qh,fmt,9),b2:F(qw,qh,fmt,9)};
  },
  voll(){ const gl=this.gl; gl.bindVertexArray(this.leerVAO); gl.drawArrays(gl.TRIANGLES,0,3); }
};

/* ---------- Materialien auf der Grafikkarte berechnen ---------- */
const VS_VOLL = `out vec2 vUV; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); vUV=p; gl_Position=vec4(p*2.-1.,1.,1.); }`;
const FS_MAT = `
in vec2 vUV; out vec4 o; uniform int uL;
float h1(vec2 p){ p=fract(p*vec2(.1031,.1030)+.137); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.13); }
float n2(vec2 p,vec2 r){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h1(mod(i,r)),h1(mod(i+vec2(1,0),r)),f.x),mix(h1(mod(i+vec2(0,1),r)),h1(mod(i+1.,r)),f.x),f.y); }
float fb(vec2 u,vec2 r){ float s=0.,a=.5; for(int i=0;i<6;i++){ s+=a*n2(u*r,r); r*=2.; u+=.0; a*=.5; } return s; }
float maser(vec2 u,float id){ vec2 w=vec2(u.x,u.y); float b=fb(w,vec2(2.,24.)); float k=fb(w+vec2(0.,0.),vec2(4.,96.));
  float r=sin((b*22.+u.y*40.)+id*9.)*.5+.5; return clamp(k*.75+r*.28+b*.1,0.,1.); }
vec2 zelle(vec2 p,float r){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),q=mod(i+g,r);
  vec2 d=g+vec2(h1(q),h1(q+57.))-f; float l=dot(d,d); if(l<a){b=a;a=l;}else if(l<b)b=l; } return sqrt(vec2(a,b)); }
void main(){
  vec2 u=vUV; vec3 c=vec3(.8); float h=.5; float g=fb(u,vec2(5.));
  if(uL==0){ h=fb(u,vec2(24.)); c=vec3(.9+.1*(h-.5))*(.93+.14*(g-.5)); }
  else if(uL==1){ /* überlappende Holzverkleidung, Farbe blättert ab */
    float n=8., y=u.y*n, id=floor(y), f=fract(y); float s=h1(vec2(id,3.));
    float m=maser(vec2(u.x,u.y),id); float fuge=smoothstep(.0,.006,abs(fract(u.x+s)-.5)*1.);
    h=(1.-f)*.55+.25+m*.07; h*=mix(.75,1.,fuge); h*=smoothstep(0.,.05,f)*.4+.6;
    float ab=fb(u+vec2(0.),vec2(9.,30.))+.22*(1.-f)-.1*g; float bl=smoothstep(.735,.79,ab+.09*(m-.5));
    vec3 farbe=vec3(.9,.89,.86)*(.86+.12*s)*(.92+.12*m)*(1.-.2*smoothstep(.45,.75,fb(u,vec2(30.,4.))));
    vec3 holz=mix(vec3(.36,.30,.24),vec3(.56,.49,.41),m);
    c=mix(farbe,holz,bl); h-=bl*.05; c*=mix(.72,1.,smoothstep(0.,.13,f)); c*=mix(.76,1.,fuge);
  }
  else if(uL==2){ /* rohe Bretter */
    float n=6., y=u.y*n, id=floor(y), f=fract(y), s=h1(vec2(id,11.)); float m=maser(vec2(u.x,u.y),id*3.1);
    float sp=smoothstep(0.,.035,f)*smoothstep(1.,.965,f); float st=smoothstep(0.,.004,abs(fract(u.x+s*.93)-.5));
    float na=0.; for(int i=0;i<2;i++){ vec2 d=vec2((fract(u.x+s*.93+float(i)*.03-.015)-.5)*n,abs(f-.5)-.27); na=max(na,smoothstep(.045,.025,length(d))); }
    vec2 kp=vec2((fract(u.x+s*3.7)-.5)*7.,(f-.5-(s-.5)*.4)*1.6); float ast=smoothstep(.2,.05,length(kp))*step(.4,s);
    c=mix(vec3(.33,.25,.18),vec3(.66,.55,.43),m)*(.72+.42*s); c=mix(c,vec3(dot(c,vec3(.33)))*vec3(1.05,1.,.93),.35*h1(vec2(id,5.)));
    c=mix(c,vec3(.2,.13,.09),ast*.8); c*=mix(.22,1.,sp*st); c=mix(c,vec3(.13,.1,.08),na*.8);
    h=(.55+m*.16+s*.12-ast*.08)*mix(.2,1.,sp*st)-na*.1;
  }
  else if(uL==3){ float m=maser(u,2.); float r=smoothstep(.02,.0,abs(fb(u,vec2(1.,14.))-.52)); c=mix(vec3(.36,.28,.21),vec3(.65,.54,.43),m)*(.85+.3*(g-.3)); c*=1.-r*.55; h=.5+m*.25-r*.3; }
  else if(uL==4){ /* Holzschindeln */
    float n=9., y=u.y*n, r=floor(y), f=fract(y); float x=u.x*9.+mod(r,2.)*.5+h1(vec2(r,1.))*.0; float id=floor(x), fx=fract(x); float s=h1(vec2(mod(id,9.),r));
    float m=maser(u.yx,s*7.); float e=smoothstep(0.,.05,fx)*smoothstep(1.,.95,fx); float un=.06+.14*s; float k=smoothstep(un-.03,un+.03,f);
    c=mix(vec3(.30,.25,.21),vec3(.55,.49,.43),m)*(.6+.6*s); c*=mix(.35,1.,e)*mix(.45,1.,k); h=(.3+(1.-f)*.5+s*.15+m*.08)*mix(.35,1.,e)*mix(.55,1.,k);
  }
  else if(uL==5){ float w=sin(u.x*TAUX*12.); h=.5+w*.35; float ro=smoothstep(.42,.68,fb(u,vec2(6.,3.))+.06*w); c=mix(vec3(.58,.58,.57),mix(vec3(.4,.2,.1),vec3(.56,.33,.17),fb(u,vec2(40.))),ro); c*=.85+.15*w; }
  else if(uL==6){ float r=zelle(u*6.+fb(u,vec2(6.))*.6,6.).y-zelle(u*6.+fb(u,vec2(6.))*.6,6.).x; float ri=smoothstep(.03,.0,r)*smoothstep(.5,.62,g); h=.6+.3*fb(u,vec2(12.))-ri*.3; c=vec3(.84,.74,.61)*(.75+.4*fb(u,vec2(8.)))*(1.-.4*ri); }
  else if(uL==7){ float n=16., y=u.y*n, r=floor(y), f=fract(y), x=u.x*7.+mod(r,2.)*.5, id=mod(floor(x),7.), fx=fract(x), s=h1(vec2(id,r));
    float e=smoothstep(.0,.07,min(f,1.-f))*smoothstep(0.,.03,min(fx,1.-fx)); float k=fb(u,vec2(50.)); e*=smoothstep(.12,.3,k+e*.4);
    c=mix(vec3(.62,.57,.5)*(.7+.5*k),mix(vec3(.48,.2,.13),vec3(.64,.33,.22),s)*(.65+.6*k),e); c*=.85+.3*(g-.4); h=e*.55+k*.25; }
  else if(uL==8){ float st=0.; vec2 z=zelle(u*26.,26.); float q=h1(floor(u*26.)); st=smoothstep(.3,.12,z.x)*smoothstep(.5,.75,fb(u,vec2(11.))); float f=fb(u,vec2(14.)); h=.35+.4*f+st*.35;
    c=mix(vec3(.50,.37,.25),vec3(.68,.54,.38),f*.9+.1*g)*(.9+.2*fb(u,vec2(70.))); c=mix(c,vec3(.58,.5,.42)*(.7+.5*q),st*.7); }
  else if(uL==9){ float f=fb(u,vec2(9.)); vec2 z=zelle(u*20.,20.); float st=smoothstep(.22,.1,z.x)*smoothstep(.45,.6,g); h=.4+.35*f+.05*sin((u.y+f*.12)*TAUX*9.)+st*.4; c=mix(vec3(.72,.54,.36),vec3(.87,.69,.49),f)*(.92+.16*fb(u,vec2(90.))); c=mix(c,vec3(.56,.44,.35),st*.8); }
  else if(uL==10){ float f=fb(u,vec2(50.,34.)); float k=fb(u,vec2(9.)); h=f*.8+.1*k; c=mix(vec3(.40,.34,.19),vec3(.76,.65,.39),f)*(.75+.5*k); }
  else if(uL==11){ float f=fb(u+.1*fb(u,vec2(3.)),vec2(4.)); vec2 z=zelle(u*7.+f*1.4,7.); float r=smoothstep(0.,.12,z.y-z.x); h=.25+.5*f+.2*r+.12*fb(u,vec2(30.)); c=mix(vec3(.50,.31,.21),vec3(.76,.52,.36),f*.8+.3*fb(u,vec2(4.,20.))-.05)*mix(.62,1.,r)*(.85+.3*fb(u,vec2(44.))); }
  else if(uL==12){ float f=fb(u,vec2(20.)); float r=smoothstep(.5,.75,g); c=mix(vec3(.33,.33,.35)*(.8+.4*f),vec3(.36,.22,.14)*(.7+.6*f),r); h=.5+.2*f+r*.1; }
  else if(uL==13){ vec2 w=u*48.; float a=sin(w.x*TAUX)*.5+.5,b=sin(w.y*TAUX)*.5+.5,k=mod(floor(w.x)+floor(w.y),2.); h=mix(a,b,k)*.5+.3*fb(u,vec2(6.)); c=vec3(.84+.12*mix(a,b,k))*(.88+.2*fb(u,vec2(4.))); }
  o=vec4(pow(clamp(c,0.,1.),vec3(2.2)),clamp(h,0.,1.));
}`;
const FS_NRM = `
in vec2 vUV; out vec4 o; uniform int uL; uniform sampler2DArray uAlb;
float H(ivec2 p){ return texelFetch(uAlb,ivec3(p&(GR-1),uL),0).a; }
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy); float k[16]=float[16](1.2,3.4,4.4,3.,5.,5.,2.2,3.5,3.2,2.4,3.2,6.,1.6,2.,0.,0.);
  float ro[16]=float[16](.75,.72,.85,.8,.88,.5,.95,.88,.95,.95,.95,.9,.5,.92,.9,.9);
  float a=H(p+ivec2(1,0))-H(p-ivec2(1,0)),b=H(p+ivec2(0,1))-H(p-ivec2(0,1)); float fk=float(GR)/512.; fk=mix(1.,fk,.75); vec3 n=normalize(vec3(-a*k[uL]*fk,-b*k[uL]*fk,1.));
  float m=0.; for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++) m+=H(p+ivec2(i,j)*(GR*5/512)); float hv=clamp(1.+(H(p)-m/9.)*1.6,.45,1.);
  if(uL>13){n=vec3(0,0,1);hv=1.;}
  o=vec4(n.xy*.5+.5,hv,ro[uL]);
}`;

function materialienBauen(){
  const gl=GX.gl, S=Math.min(GX.gut&&GX.klasse!=="keine"?1024:512,gl.getParameter(gl.MAX_TEXTURE_SIZE)), N=16;
  const mk=(fmt,unit)=>{ const t=gl.createTexture(); gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(gl.TEXTURE_2D_ARRAY,t);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY,Math.log2(S)+1,fmt,S,S,N);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    if(GX.aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY,GX.aniso.TEXTURE_MAX_ANISOTROPY_EXT,GX.rein); return t; };
  const alb=mk(gl.SRGB8_ALPHA8,0), nrm=mk(gl.RGBA8,1);
  GX.prog("mat",VS_VOLL,FS_MAT,"#define TAUX 6.28318530718\n"); GX.prog("nrm",VS_VOLL,FS_NRM,`#define GR ${S}\n`);
  const f=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.viewport(0,0,S,S); gl.disable(gl.DEPTH_TEST);
  let u=GX.nutze("mat");
  for(let i=0;i<14;i++){ gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,alb,0,i); gl.uniform1i(u.uL,i); GX.voll(); }
  /* Gras und Laub: gezeichnet, mit Durchsicht */
  gl.activeTexture(gl.TEXTURE0);
  for(const [i,fn,grund] of [[14,halmBild,[165,148,106]],[15,laubBild,[120,132,92]]]){
    const c=document.createElement("canvas"); c.width=c.height=S; const x=c.getContext("2d",{willReadFrequently:true}); x.scale(S/512,S/512); fn(x,512);
    const d=x.getImageData(0,0,S,S).data, o=new Uint8Array(S*S*4);
    for(let y=0;y<S;y++) for(let q=0;q<S;q++){ const a=((S-1-y)*S+q)*4,b=(y*S+q)*4,al=d[a+3]; for(let k=0;k<3;k++) o[b+k]=al>40?d[a+k]:grund[k]; o[b+3]=al; }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i,S,S,1,gl.RGBA,gl.UNSIGNED_BYTE,o);
  }
  u=GX.nutze("nrm"); gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  for(let i=0;i<16;i++){ gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,nrm,0,i); gl.uniform1i(u.uL,i); GX.voll(); }
  gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.deleteFramebuffer(f);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.activeTexture(gl.TEXTURE1); gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
}
function halmBild(x,S){
  for(let i=0;i<130;i++){ const a=rnd(S*.3,S*.7), t=a+rnd(-S*.34,S*.34), h=rnd(S*.35,S*.97), k=rnd(.7,1.25);
    x.strokeStyle=`rgb(${172*k|0},${155*k|0},${110*k|0})`; x.lineWidth=rnd(4,8); x.lineCap="round";
    x.beginPath(); x.moveTo(a,S); x.quadraticCurveTo(lerp(a,t,.25),S-h*.6,t,S-h); x.stroke(); }
}
/* Vier Laubbilder in einem: unten links Strauch, die drei anderen lockere Blattbüschel für Baumkronen */
function laubBild(x,S){
  const H=S/2; x.lineCap="round";
  const blatt=(px,py,w,l,k,g)=>{ x.save(); x.translate(px,py); x.rotate(w); x.fillStyle=`rgb(${g[0]*k|0},${g[1]*k|0},${g[2]*k|0})`; x.beginPath(); x.moveTo(0,-l); x.quadraticCurveTo(l*.46,-l*.1,0,l); x.quadraticCurveTo(-l*.46,-l*.1,0,-l); x.fill(); x.strokeStyle=`rgba(255,255,225,.13)`; x.lineWidth=.6; x.beginPath(); x.moveTo(0,-l*.8); x.lineTo(0,l); x.stroke(); x.restore(); };
  const feld=(X,Y,fn)=>{ x.save(); x.beginPath(); x.rect(X+3,Y+3,H-6,H-6); x.clip(); x.translate(X,Y); fn(); x.restore(); };
  feld(0,H,()=>{ /* Salbeistrauch: viele Ruten von unten, Blätter dem Trieb entlang */
    for(let i=0;i<34;i++){ const w=(i/33-.5)*2.5+rnd(-.12,.12),l=H*(.74+rnd(.2))*(1-.16*Math.abs(w)); let px=H/2+w*9,py=H-2; const n=15; x.strokeStyle=`rgb(${rnd(86,112)|0},${rnd(72,88)|0},56)`;
      for(let j=0;j<n;j++){ const q=j/n,a=w*(.62+.5*q),nx=px+Math.sin(a)*l/n,ny=py-Math.cos(a)*l/n; x.lineWidth=2.6*(1-q)+.5; x.beginPath(); x.moveTo(px,py); x.lineTo(nx,ny); x.stroke(); px=nx; py=ny; if(j>3) for(const s of [-1,1]) if(rnd()<.8) blatt(px+s*3,py,a+s*rnd(.5,1.1),rnd(5,8.5),(.62+.5*q)*rnd(.85,1.15),[134,143,112]); } } });
  for(const [X,Y] of [[H,H],[0,0],[H,0]]) feld(X,Y,()=>{ /* Büschel: Zweige aus der Mitte, nach aussen lockerer */
    for(let i=0;i<13;i++){ const w=i/13*TAU+rnd(-.2,.2),l=H*rnd(.3,.45); const n=11; let px=H/2+rnd(-14,14),py=H/2+rnd(-14,14),a=w; for(let j=0;j<n;j++){ const q=j/n; a+=rnd(-.16,.16); const nx=px+Math.sin(a)*l/n,ny=py-Math.cos(a)*l/n; x.strokeStyle="rgb(92,76,56)"; x.lineWidth=2.4*(1-q)+.5; x.beginPath(); x.moveTo(px,py); x.lineTo(nx,ny); x.stroke(); px=nx; py=ny;
        for(let k=0;k<4;k++) blatt(px+rnd(-9,9),py+rnd(-9,9),a+rnd(-1.4,1.4),rnd(5.5,9.5),(.55+.55*q)*rnd(.8,1.2),[122,134,86]); } } });
}

/* ---------- Statische Geometrie ---------- */
const VS_STAT = GL_FRAME+`
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aT; layout(location=3) in vec4 aM; layout(location=4) in vec4 aC;
#ifdef INST
layout(location=5) in vec4 aI; layout(location=6) in vec4 aJ;
#endif
uniform mat4 uVP; uniform mat4 uMod;
out vec3 vP; out vec3 vN; out vec2 vT; out vec4 vM; out vec4 vC;
void main(){
  vec3 p=aP,n=aN; vC=aC;
#ifdef INST
  float c=cos(aJ.x),s=sin(aJ.x); p=vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x)*aI.w; n=vec3(c*n.x+s*n.z,n.y,c*n.z-s*n.x);
  if(aM.w>.5){ float bo=uWet.w; float w=sin(uCam.w*1.7+aI.x*.35+aI.z*.2)+.5*sin(uCam.w*(3.+2.*bo)+aI.x); p.xz+=(w*(.4+1.6*bo)+vec2(1.6,.4)*bo*bo)*.045*min(aP.y*aP.y,2.+aP.y)*aI.w; }
  p+=aI.xyz; vC.rgb*=aJ.yzw;
#else
  vec4 q=uMod*vec4(p,1.); p=q.xyz; n=mat3(uMod)*n;
#endif
  vP=p; vN=n; vT=aT; vM=vec4(aM.x*255.,aM.y,aM.z,aM.w); gl_Position=uVP*vec4(p,1.);
}`;
const FS_TIEFE = `
/* bewusst ohne "flat": Windows/Direct3D müsste das für jedes Dreieck nachbilden, das ist auf eingebauten Grafikchips sehr langsam */
in vec2 vT; in vec4 vM; uniform sampler2DArray uAlb;
void main(){ int l=int(vM.x+.5); if(l==14||l==15){ if(texture(uAlb,vec3(vT,float(l))).a<.45) discard; } }`;
const FS_STAT = GL_FRAME+GL_LICHT+`
in vec3 vP; in vec3 vN; in vec2 vT; in vec4 vM; in vec4 vC; out vec4 o;
uniform sampler2DArray uAlb; uniform sampler2DArray uNrm; uniform sampler2D uSign; uniform float uKante;
void main(){
  int l=int(vM.x+.5); float fl=float(min(l,15));
  vec4 a=texture(uAlb,vec3(vT,fl)), nm=texture(uNrm,vec3(vT,fl)); vec4 si=texture(uSign,vT);
  float gross=texture(uAlb,vec3(vP.xz*.021+vP.y*.037,0.)).a;
  vec3 dx=dFdx(vP),dy=dFdy(vP); vec2 tx=dFdx(vT),ty=dFdy(vT);
  vec3 N=normalize(vN); float deck=1.;
  vec3 Vd=normalize(uCam.xyz-vP);
  if(l==14||l==15){ /* Blätter bleiben auch in der Ferne dicht, Ränder werden mit Kantenglättung weich */
    vec2 g=vec2(textureSize(uAlb,0).xy); float lod=max(0.,.5*log2(max(dot(tx*g,tx*g),dot(ty*g,ty*g)))-1.); float k=a.a*(1.+lod*.3); float w=max(fwidth(k),.02);
    deck=clamp((k-.42)/w+.5,0.,1.); if(uKante>.5?deck<.06:deck<.5) discard; }
  if(l==16){ /* Fensterglas: innen Vorhang, aussen Spiegelung */
    vec2 q=fract(vT); float vor=smoothstep(.36,.3,min(q.x,1.-q.x)+.05*sin(q.y*9.+floor(vT.x)*3.)*(1.-q.y)); vor=max(vor,smoothstep(.86,.9,q.y));
    vec3 st=vec3(.62,.55,.43)*(.75+.25*sin(q.x*70.)); vec3 inn=mix(vec3(.022,.018,.015),st*.16,vor);
    float an=step(.4,vM.y)*uSun.w; inn+=an*mix(vec3(1.9,.98,.36),st*vec3(1.9,1.05,.42),vor)*(.75+.25*q.y);
    vec3 R=reflect(-Vd,normalize(N+.02*vec3(sin(vP.y*7.),sin(vP.x*5.+vP.z*4.),0.)));
    float fr=.06+.94*pow(1.-max(dot(N,Vd),0.),4.); vec3 sp=atm(vec3(R.x,abs(R.y),R.z)); if(R.y<.05) sp=mix(uGnd.rgb*1.2,sp,.4);
    float sh=schatten(vP,N); vec3 H=normalize(Vd+uSun.xyz);
    o=vec4(dunst(inn+sp*fr*.9+uSunC.rgb*sh*pow(max(dot(N,H),0.),500.)*8.,vP),1.); return; }
  if(l==18){ o=vec4(dunst(vC.rgb*vC.rgb*vM.y*mix(6.,9.,uSun.w),vP),1.); return; }
  vec3 alb; float ro=nm.a, ao=vC.a;
  if(l==17){ alb=si.rgb; ro=.7; alb*=mix(.75,1.05,gross); }
  else {
    vec3 ton=vC.rgb*vC.rgb; ton=mix(vec3(dot(ton,vec3(.35,.5,.15))),ton,.7); alb=a.rgb*ton*1.15; vec2 nx=nm.xy*2.-1.;
    vec3 p1=cross(dy,N),p2=cross(N,dx); vec3 T=p1*tx.x+p2*ty.x,B=p1*tx.y+p2*ty.y; float im=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));
    if(l<14) N=normalize(N*sqrt(max(1.-dot(nx,nx),.04))+(T*nx.x+B*nx.y)*im);
    ao*=nm.b; alb*=.8+.42*gross;
  }
  if(l==11){ float b=vP.y*.16+gross*2.2; float s=sin(b*3.1)+.6*sin(b*7.7+1.); alb*=mix(vec3(1.08,.93,.84),vec3(.86,.74,.68),smoothstep(-.5,.7,s)); }
  /* Strassenstaub an den Wänden */
  if(vM.w>.5&&l<14){ float st=(1.-smoothstep(.1,1.7,vP.y+(gross-.5)*1.6))*.5+max(N.y,0.)*.16; alb=mix(alb,vec3(.40,.25,.135),clamp(st,0.,.6)); }
  ro=clamp(ro+vM.z-.5,.12,1.); float nw=naesse(vP,N); if(nw>.01){ alb*=mix(1.,l==14||l==15?.8:.6,nw); ro=mix(ro,max(.16,ro*.42),nw*(.5+.5*max(N.y,0.))); }
  if(l==14) alb*=vec3(.47,.43,.36)*(.6+.55*vC.a); if(l==15) alb=mix(vec3(dot(alb,vec3(.3,.6,.1))),alb,.8)*vec3(.74,.66,.62);
  vec3 c=beleuchte(alb,N,vP,ro,ao,l==12||l==5?.35:.035,l==14||l==15?.4:0.);
  if(l==14||l==15) c+=alb*vec3(1.05,1.1,.6)*uSunC.rgb*(.05+pow(max(dot(-Vd,uSun.xyz),0.),3.)*.3)*schatten(vP,N);
  c+=alb*vM.y*6.;
  o=vec4(dunst(c,vP),uKante>.5?deck:1.);
}`;

/* Boden und Wasser */
const VS_BODEN = GL_FRAME+`
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; uniform mat4 uVP; out vec3 vP; out vec3 vN;
void main(){ vP=aP; vN=aN; gl_Position=uVP*vec4(aP,1.); }`;
const FS_BODEN = GL_FRAME+GL_LICHT+`
in vec3 vP; in vec3 vN; out vec4 o; uniform sampler2DArray uAlb; uniform sampler2DArray uNrm; uniform sampler2D uMask; uniform sampler2D uSpur; uniform float uWelt; uniform float uWasser;
float hh(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
vec2 ringe(vec2 p){ vec2 s=vec2(0.); for(int k=0;k<2;k++){ vec2 q=p*(k==0?2.6:3.7)+float(k)*7.3,i=floor(q); float h=hh(i),t=uCam.w*1.3+h*9.,f=fract(t); vec2 m=vec2(hh(i+floor(t)),hh(i+floor(t)+5.))*.5+.25; vec2 d=fract(q)-m; float l=length(d),r=f*.42; s+=d/(l+.001)*sin((l-r)*46.)*smoothstep(.09,.0,abs(l-r))*(1.-f); } return s; }
void main(){
  vec3 N=normalize(vN),Vd=normalize(uCam.xyz-vP); vec2 p=vP.xz; float g1=texture(uAlb,vec3(p*.017,0.)).a, g2=texture(uAlb,vec3(p*.09,0.)).a;
  if(uWasser>.5){
    vec2 q=p*.12; float t=uCam.w*.05; vec2 a=texture(uNrm,vec3(q+vec2(t*.4,t*1.6),9.)).xy+texture(uNrm,vec3(q*1.9+vec2(-t*.5,t*2.3),9.)).xy-1.;
    a*=.7+1.1*uWet.w; if(uWet.y>.02) a+=ringe(p)*uWet.y*.8; N=normalize(vec3(a.x*.55,1.,a.y*.55)); vec3 R=reflect(-Vd,N); R.y=abs(R.y); float f=.03+.97*pow(1.-max(dot(N,Vd),0.),5.); float sh=schatten(vP,vec3(0,1,0));
    vec3 c=vec3(.055,.06,.035)*(uAmb.rgb+uSunC.rgb*sh*.5); c=mix(c,atm(R),f); vec3 H=normalize(Vd+uSun.xyz); c+=uSunC.rgb*sh*pow(max(dot(N,H),0.),260.)*5.;
    o=vec4(dunst(c,vP),.72+.28*f); return; }
  vec4 m=texture(uMask,p/uWelt+.5); float inn=step(max(abs(p.x),abs(p.y)),uWelt*.5-2.); m*=inn;
  vec2 u=p/3.; vec2 ur=mat2(.8,.6,-.6,.8)*p/7.3;
  vec4 S=texture(uAlb,vec3(u,9.)),E=texture(uAlb,vec3(u*1.02,8.)),G=texture(uAlb,vec3(u,10.)),F=texture(uAlb,vec3(p/6.+vP.y*.13,11.));
  S.rgb=mix(S.rgb,texture(uAlb,vec3(ur,9.)).rgb,.45); E.rgb=mix(E.rgb,texture(uAlb,vec3(ur,8.)).rgb,.45);
  float wE=clamp(m.r*1.6+(E.a-S.a)*.9+(g2-.5)*.5-.2,0.,1.), wG=clamp(m.g*1.5+(G.a-S.a)*1.1+(g1-.5)*1.6+(g2-.5)*.7-.35,0.,1.)*(1.-wE);
  float st=1.-N.y; float wF=smoothstep(.12,.32,st+(F.a-.5)*.15);
  float w=1.-wE-wG; vec3 alb=S.rgb*w*vec3(.66,.63,.62)+E.rgb*wE*vec3(.92,.88,.84)+G.rgb*wG; alb=mix(alb,F.rgb,wF);
  vec4 n=texture(uNrm,vec3(u,9.))*w+texture(uNrm,vec3(u*1.02,8.))*wE+texture(uNrm,vec3(u,10.))*wG; n=mix(n,texture(uNrm,vec3(p/6.+vP.y*.13,11.)),wF);
  vec2 nx=n.xy*2.-1.;
  /* Karrenspuren auf den Strassen */
  float sp=m.b,rz=0.; alb*=1.-sp*.16*smoothstep(.3,.6,g2+.1);
  if(abs(p.y)<8.&&p.x>-90.&&p.x<98.){ float wz=p.y+.55*sin(p.x*.07)+.25*sin(p.x*.23)+(g2-.5)*.35; rz=0.; for(int i=0;i<4;i++){ float q=float(i)*2.1-3.4+(i==2?.5:0.); rz+=smoothstep(.17,.05,abs(wz-q)); }
    float hf=smoothstep(.55,.72,texture(uAlb,vec3(p*.31,9.)).a)*smoothstep(5.,2.,abs(wz)); alb*=1.-.3*rz*(.45+g1)-.22*hf; nx.y+=rz*.5*(g2-.3); }
  /* frische Abdrücke von Stiefeln, Hufen und Rädern */
  if(uDK.w>.5){ vec2 e=abs(p-uCam.xz); if(max(e.x,e.y)<uDK.z*.44){ vec2 su=p/uDK.z; float t=1.4/float(textureSize(uSpur,0).x); float a=texture(uSpur,su).r,b=texture(uSpur,su+vec2(t,0.)).r,q=texture(uSpur,su+vec2(0.,t)).r; nx+=vec2(b-a,q-a)*2.6; alb*=1.-a*.42; rz=max(rz,a*.8); } }
  vec3 Ng=N; N=normalize(N+vec3(nx.x,0.,nx.y)*.85); alb*=.72+.5*g1+.1*(g2-.5);
  float nass=smoothstep(.1,-1.1,vP.y+.35); alb*=mix(.84,.45,nass);
  /* Schnee auf den hohen Bergen */ float sn=smoothstep(44.,62.,vP.y+(g1-.5)*26.)*smoothstep(.55,.8,N.y+(g2-.5)*.3); alb=mix(alb,vec3(.78,.82,.88),sn);
  /* Regen: dunkle Erde, Schlamm auf den Wegen, Pfützen in den Senken */
  float ro=mix(.95,.45,nass),pf=0.; float nw=naesse(vP,vec3(0.,1.,0.))*(1.-sn);
  if(nw>.01){ float weg=clamp(m.r,0.,1.); alb*=mix(1.,.5-.08*weg,nw); alb=mix(alb,alb*vec3(1.05,.92,.8),nw*weg); ro=mix(ro,.5-.16*weg,nw); float tf=(1.-g2)*.75+(1.-g1)*.35+rz*.28+(1.-S.a)*.18+weg*.1; pf=smoothstep(1.08-.32*nw,1.2-.32*nw,tf)*smoothstep(.965,.992,Ng.y)*smoothstep(.25,.7,nw); }
  vec3 c=beleuchte(alb,N,vP,ro,n.b*m.a+(1.-inn),.03,0.);
  if(pf>.01){ vec2 w=(texture(uNrm,vec3(p*.35+vec2(uCam.w*.02,uCam.w*.035),9.)).xy-.5)*.05*(.4+uWet.w); if(uWet.y>.02&&distance(vP,uCam.xyz)<34.) w+=ringe(p)*.16*uWet.y; vec3 W=normalize(vec3(w.x,1.,w.y)),R=reflect(-Vd,W); R.y=abs(R.y); float f=.04+.96*pow(1.-max(dot(W,Vd),0.),5.); vec3 H=normalize(Vd+uSun.xyz); vec3 b=c*.55*(1.-f)+atm(R)*f+uSunC.rgb*schatten(vP,vec3(0.,1.,0.))*pow(max(dot(W,H),0.),420.)*7.; int nl=int(uGlow.w); for(int i=0;i<nl;i++){ vec3 l=uPL[i].xyz-vP; float d2=dot(l,l),r=uPL[i].w; float q=clamp(1.-d2/(r*r*2.),0.,1.); b+=uPLC[i].rgb*q*q*pow(max(dot(W,normalize(normalize(l)+Vd)),0.),180.)*1.6; } c=mix(c,b,pf*.94); }
  o=vec4(dunst(c,vP),1.);
}`;

/* Himmel */
const FS_HIMMEL = GL_FRAME+`
in vec2 vUV; out vec4 o; uniform mat4 uInv;
float h(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
void main(){
  vec4 q=uInv*vec4(vUV*2.-1.,1.,1.); vec3 d=normalize(q.xyz/q.w-uCam.xyz); vec3 c=atm(d);
  float s=dot(d,uSunD.xyz); c+=uGlow.rgb*smoothstep(.99985,.99993,s)*50.*step(-.02,d.y)*(1.-uSun.w);
  if(uSun.w>.01&&d.y>0.){ vec3 g=floor(d*210.); float r=fract(sin(dot(g,vec3(12.9,78.2,37.7)))*43758.5); c+=uSun.w*(1.-uWet.z*.9)*smoothstep(.9972,1.,r)*vec3(.8,.85,1.)*1.1*smoothstep(0.,.25,d.y)*(.7+.3*sin(uCam.w*3.+r*900.));
    float m=dot(d,uSun.xyz); vec2 mk=(d.xz-uSun.xz)*60.; vec3 rx=normalize(cross(vec3(0.,1.,0.),uSun.xyz)),ry=cross(uSun.xyz,rx); vec2 mu=vec2(dot(d,rx),dot(d,ry))/.0255; float cp=cos(uWe2.w),li=smoothstep(-.12,.12,mu.x*sign(sin(uWe2.w)+.001)+cp*sqrt(max(1.-mu.y*mu.y,0.))*-1.+(cp<-.98?1.:0.)); c+=uSun.w*smoothstep(.99962,.99972,m)*vec3(1.5,1.45,1.3)*(.7+.4*fb(mk+4.))*mix(.035,1.,li)*(1.-uWet.z*.85); c+=uSun.w*pow(max(m,0.),60.)*vec3(.03,.035,.05); }
  if(d.y>.01){ vec2 p=d.xz/(d.y+.09)*1.05+uCam.w*(.002+.006*uWet.w); float w=fb(p+.35*fb(p*2.3)); float k=smoothstep(mix(.6,.1,uWet.z),mix(.9,.42,uWet.z),w)*smoothstep(.02,.17,d.y);
    float dk=smoothstep(.5,.85,fb(p+uSun.xz*.18+.35*fb(p*2.3))); vec3 hell=uSunC.rgb*.26+uAmb.rgb*.75; vec3 dun=uAmb.rgb*.62+uHor.rgb*.18; vec3 wc=mix(hell,dun,dk*.85)+uGlow.rgb*pow(max(s,0.),10.)*.35; c=mix(c,wc,k*.82);
    float z=smoothstep(.55,.95,fb(p*vec2(.35,1.7)+9.)); c=mix(c,hell*.95,z*.22*smoothstep(.05,.4,d.y)); }
  /* Blitz am Himmel */ if(uWe2.x>.05&&d.y>0.){ float az=atan(d.x,d.z)-uWe2.y; az=mod(az+3.14159,6.28318)-3.14159; float q=d.y*16.+uWe2.z*7.; float of=(n(vec2(q,1.))-.5)*.16+(n(vec2(q*4.,3.))-.5)*.05+(n(vec2(q*13.,5.))-.5)*.016; float sv=step(d.y,.52); c+=vec3(.75,.85,1.25)*uWe2.x*sv*(.0011/(abs(az-of)+.0009)); float of2=of+max(.3-d.y,0.)*.45+(n(vec2(q*5.,9.))-.5)*.05; c+=vec3(.75,.85,1.25)*uWe2.x*step(d.y,.3)*(.0004/(abs(az-of2)+.0008)); c+=vec3(.3,.36,.55)*uWe2.x*exp(-abs(az)*2.2)*.55; }
  if(d.y<0.) c=mix(c,uHor.rgb*.75,smoothstep(0.,-.1,d.y));
  o=vec4(c,1.);
}`;

/* Partikel: Staub, Rauch, Mündungsfeuer */
const VS_PART = GL_FRAME+`
layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; uniform mat4 uVP; uniform vec3 uRe; uniform vec3 uOb; out vec2 vQ; out vec4 vC; out vec3 vP;
void main(){ vec2 q=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.; vQ=q; vC=aB; vP=aA.xyz+(uRe*q.x+uOb*q.y)*aA.w; gl_Position=uVP*vec4(vP,1.); }`;
const FS_PART = GL_FRAME+`
in vec2 vQ; in vec4 vC; in vec3 vP; out vec4 o; uniform sampler2DArray uAlb;
void main(){ float r=dot(vQ,vQ); float n=texture(uAlb,vec3(vQ*.22+vP.xz*.05,0.)).a; float a=vC.a; vec3 c;
  if(a>1.){ a=smoothstep(1.,0.,r)*(a-1.); c=vC.rgb*14.*a; o=vec4(c,0.); return; }
  a*=smoothstep(1.,.15,r+(n-.5)*.9); c=vC.rgb*(uAmb.rgb*1.1+uSunC.rgb*.32); o=vec4(c*a,a); }`;

/* Nachbearbeitung */
const FS_AO = `
in vec2 vUV; out vec4 o; uniform sampler2D uTiefe; uniform mat4 uPI; uniform vec2 uPS;
vec3 pos(vec2 u){ float d=texture(uTiefe,u).r; vec4 q=uPI*vec4(vec3(u,d)*2.-1.,1.); return q.xyz/q.w; }
void main(){
  vec3 p=pos(vUV); if(p.z<-140.){ o=vec4(1.); return; }
  vec2 t=1./vec2(textureSize(uTiefe,0)); vec3 px=pos(vUV+vec2(t.x,0.))-p,qx=p-pos(vUV-vec2(t.x,0.)),py=pos(vUV+vec2(0.,t.y))-p,qy=p-pos(vUV-vec2(0.,t.y));
  vec3 n=normalize(cross(abs(px.z)<abs(qx.z)?px:qx,abs(py.z)<abs(qy.z)?py:qy));
  float r=.75, a=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))*6.283, s=0.; vec2 k=uPS*r/max(-p.z,.4);
  k=min(k,vec2(.16));
  for(int i=0;i<12;i++){ float f=(float(i)+.5)/12.; float w=a+float(i)*2.4; vec3 q=pos(vUV+vec2(cos(w),sin(w))*k*f)-p; float l=dot(q,q); s+=max(dot(q,n)*inversesqrt(l+1e-4)-.08,0.)*smoothstep(1.3*r*r,.2*r*r,l); }
  float v=1.-s/12.*2.1; o=vec4(vec3(clamp(v,.12,1.)),1.);
}`;
const FS_HELL = `in vec2 vUV; out vec4 o; uniform sampler2D uTex; void main(){ vec2 t=1./vec2(textureSize(uTex,0)); vec3 c=vec3(0.); for(int i=0;i<4;i++) c+=min(texture(uTex,vUV+(vec2(i&1,i>>1)*2.-1.)*t).rgb,vec3(30.)); c*=.25; float l=max(c.r,max(c.g,c.b)); o=vec4(c*smoothstep(.95,2.6,l),1.); }`;
const FS_WEICH = `in vec2 vUV; out vec4 o; uniform sampler2D uTex; uniform vec2 uD; void main(){ vec3 c=vec3(0.); float s=0.; for(int i=-7;i<=7;i++){ float w=exp(-float(i*i)/18.); c+=texture(uTex,vUV+uD*float(i)).rgb*w; s+=w; } o=vec4(c/s,1.); }`;
const FS_BILD = `
in vec2 vUV; out vec4 o; uniform sampler2D uTex; uniform sampler2D uAO; uniform sampler2D uBloom; uniform sampler2D uStrahl; uniform float uMitStr; uniform float uExp; uniform float uMitAO; uniform vec4 uRot;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){
  vec3 c=texture(uTex,vUV).rgb; if(uMitAO>.5){ vec2 t=1./vec2(textureSize(uAO,0)); float a=0.; for(int i=0;i<4;i++)for(int j=0;j<4;j++) a+=texture(uAO,vUV+(vec2(i,j)-1.5)*t).r; c*=a/16.; }
  c+=texture(uBloom,vUV).rgb*.34; if(uMitStr>.5) c+=texture(uStrahl,vUV).rgb; c*=uExp; c=aces(c*.78); c=pow(c,vec3(1./2.2));
  float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.02); c=mix(c,c*c*(3.-2.*c),.22); c*=mix(vec3(.97,.985,1.03),vec3(1.025,1.,.965),l);
  vec2 q=vUV-.5; c*=1.-dot(q,q)*.42; c=mix(c,uRot.rgb,uRot.a*smoothstep(.08,.5,dot(q,q)));
  c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)-.5)/255.; o=vec4(c,1.);
}`;

/* Letzter Schritt in echter Bildschirmauflösung: glätten (nur ohne MSAA), kubisch vergrössern, nachschärfen */
const FS_SCHARF = `
in vec2 vUV; out vec4 o; uniform sampler2D uTex; uniform float uGlatt; uniform float uSch;
vec3 T(vec2 u){ return texture(uTex,u).rgb; }
float lu(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
void main(){
  vec2 g=vec2(textureSize(uTex,0)),t=1./g; vec3 c;
  vec3 n=T(vUV+vec2(0.,t.y)),s=T(vUV-vec2(0.,t.y)),e=T(vUV+vec2(t.x,0.)),w=T(vUV-vec2(t.x,0.)),m=T(vUV);
  vec3 mn=min(m,min(min(n,s),min(e,w))),mx=max(m,max(max(n,s),max(e,w)));
  if(uGlatt>.5){
    float a=lu(T(vUV+vec2(-.5,-.5)*t)),b=lu(T(vUV+vec2(.5,-.5)*t)),d=lu(T(vUV+vec2(-.5,.5)*t)),f=lu(T(vUV+vec2(.5,.5)*t)),l=lu(m); float lo=min(l,min(min(a,b),min(d,f))),hi=max(l,max(max(a,b),max(d,f)));
    c=m; if(hi-lo>max(.04,hi*.1)){ vec2 r=vec2(-((a+b)-(d+f)),(a+d)-(b+f)); float q=max((a+b+d+f)*.03,.0078); r=clamp(r/(min(abs(r.x),abs(r.y))+q),-6.,6.)*t;
      vec3 A=.5*(T(vUV+r*(1./3.-.5))+T(vUV+r*(2./3.-.5))),B=A*.5+.25*(T(vUV-r*.5)+T(vUV+r*.5)); float z=lu(B); c=z<lo||z>hi?A:B; }
  } else { /* Catmull-Rom, auf die Nachbarn begrenzt, damit keine hellen Säume entstehen */
    vec2 p=vUV*g,k=floor(p-.5)+.5,f=p-k; vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2,q=(k+w2/w12)*t,q0=(k-1.)*t,q3=(k+2.)*t;
    vec4 z=vec4(T(vec2(q.x,q0.y)),1.)*w12.x*w0.y+vec4(T(vec2(q0.x,q.y)),1.)*w0.x*w12.y+vec4(T(q),1.)*w12.x*w12.y+vec4(T(vec2(q3.x,q.y)),1.)*w3.x*w12.y+vec4(T(vec2(q.x,q3.y)),1.)*w12.x*w3.y; c=clamp(z.rgb/z.a,mn,mx); }
  vec3 k=sqrt(clamp(min(mn,1.-mx)/max(mx,vec3(.004)),0.,1.)); float v=-uSch*min(k.r,min(k.g,k.b)); c=(c+v*(n+s+e+w))/(1.+4.*v);
  o=vec4(clamp(c,0.,1.),1.);
}`;

/* ---------- Baukasten für statische Netze ---------- */
class Netz {
  constructor(){ this.d=[]; this.i=[]; this.n=0; }
  v(p,n,u,v,m,c){ const d=this.d; d.push(p[0],p[1],p[2],n[0],n[1],n[2],u,v,m[0],m[1],m[2],m[3],c[0],c[1],c[2],c[3]); return this.n++; }
  hoch(){ /* in die Grafikkarte laden */
    const gl=GX.gl,n=this.n,b=new ArrayBuffer(n*32),f=new Float32Array(b),i8=new Int8Array(b),u8=new Uint8Array(b),d=this.d; let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];
    for(let k=0;k<n;k++){ const s=k*16,o=k*8; for(let j=0;j<3;j++){ const q=d[s+j]; f[o+j]=q; if(q<mn[j])mn[j]=q; if(q>mx[j])mx[j]=q; i8[k*32+12+j]=clamp(Math.round(d[s+3+j]*127),-127,127); }
      f[o+4]=d[s+6]; f[o+5]=d[s+7]; for(let j=0;j<4;j++){ u8[k*32+24+j]=j?clamp(d[s+8+j]*255,0,255):d[s+8]; u8[k*32+28+j]=clamp(d[s+12+j]*255,0,255); } }
    this.mn=mn; this.mx=mx; this.anz=this.i.length; this.vao=gl.createVertexArray(); gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,b,gl.STATIC_DRAW);
    const A=(l,s,t,no,o)=>{ gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l,s,t,no,32,o); };
    A(0,3,gl.FLOAT,false,0);A(1,3,gl.BYTE,true,12);A(2,2,gl.FLOAT,false,16);A(3,4,gl.UNSIGNED_BYTE,true,24);A(4,4,gl.UNSIGNED_BYTE,true,28);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(this.i),gl.STATIC_DRAW); gl.bindVertexArray(null);
    this.d=null; this.i=null; return this;
  }
}
const WEISS=[1,1,1];
class Bau {
  constructor(){ this.netze=new Map(); this.m=M4.id(); this.st=[]; this.cols=[]; this.boeden=[]; this.netz=new Netz(); }
  feld(x,z){ const k=Math.floor(x/48)+","+Math.floor(z/48); if(!this.netze.has(k)) this.netze.set(k,new Netz()); this.netz=this.netze.get(k); return this; }
  push(p,ry=0,s=1){ this.st.push(this.m); this.m=M4.mul(this.m,M4.trs(p,ry,s)); return this; }
  pushM(m){ this.st.push(this.m); this.m=M4.mul(this.m,m); return this; }
  pop(){ this.m=this.st.pop(); return this; }
  kol(x0,y0,z0,x1,y1,z1){ const a=M4.pt(this.m,[x0,y0,z0]),b=M4.pt(this.m,[x1,y1,z1]); this.cols.push([Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.min(a[2],b[2]),Math.max(a[0],b[0]),Math.max(a[1],b[1]),Math.max(a[2],b[2])]); return this; }
  boden(x0,z0,x1,z1,y,y2){ const a=M4.pt(this.m,[x0,y,z0]),b=M4.pt(this.m,[x1,y,z1]); this.boeden.push([Math.min(a[0],b[0]),Math.min(a[2],b[2]),Math.max(a[0],b[0]),Math.max(a[2],b[2]),a[1]]); return this; }
  /* Viereck a,b,c,d gegen den Uhrzeigersinn, uv je Ecke */
  vier(a,b,c,d,uv,o,n){
    const P=[a,b,c,d].map(p=>M4.pt(this.m,p)); n=n?V.norm(M4.dir(this.m,n)):V.norm(V.cross(V.sub(P[1],P[0]),V.sub(P[3],P[0])));
    const m=[o.l||0,o.e||0,o.ro===undefined?.5:o.ro,o.st===0?0:1], c0=o.c||WEISS, ao=o.ao===undefined?1:o.ao, q=Array.isArray(ao)?ao:[ao,ao,ao,ao];
    const I=P.map((p,i)=>this.netz.v(p,n,uv[i][0],uv[i][1],m,[c0[0],c0[1],c0[2],q[i]])); this.netz.i.push(I[0],I[1],I[2],I[0],I[2],I[3]); return this;
  }
  /* Quader: x,z Mitte, y Unterkante */
  box(x,y,z,w,h,d,o={}){
    const X0=x-w/2,X1=x+w/2,Y0=y,Y1=y+h,Z0=z-d/2,Z1=z+d/2,s=o.s||KACHEL[o.l||0],ou=rnd(9),ov=o.fest?0:(o.l===L.fassade||o.l===L.ziegel?Math.floor(rnd(8))/8:Math.floor(rnd(6))/6);
    const dreh=o.r!==undefined?o.r:(o.l===L.balken&&h>w&&h>d); const a=o.ao===undefined?[1,1]:Array.isArray(o.ao)?o.ao:[o.ao,o.ao];
    const F=(p,uw,vh,seite,oo=o)=>{ const u=uw/s,v=vh/s; const t=(a,b)=>dreh&&seite<2?[ov+b+ou,ov+a]:[a+ou,b+ov]; const uv=[t(0,0),t(u,0),t(u,v),t(0,v)];
      const A=seite===0?[a[0],a[0],a[1],a[1]]:seite===2?a[1]:a[0]; this.vier(p[0],p[1],p[2],p[3],uv,{...oo,ao:A}); };
    const no=o.ohne||"";
    if(!no.includes("v")) F([[X0,Y0,Z1],[X1,Y0,Z1],[X1,Y1,Z1],[X0,Y1,Z1]],w,h,0,o.vorn||o);
    if(!no.includes("h")) F([[X1,Y0,Z0],[X0,Y0,Z0],[X0,Y1,Z0],[X1,Y1,Z0]],w,h,0,o.hint||o);
    if(!no.includes("r")) F([[X1,Y0,Z1],[X1,Y0,Z0],[X1,Y1,Z0],[X1,Y1,Z1]],d,h,0,o.rechts||o);
    if(!no.includes("l")) F([[X0,Y0,Z0],[X0,Y0,Z1],[X0,Y1,Z1],[X0,Y1,Z0]],d,h,0,o.links||o);
    const quer=o.quer!==undefined?o.quer:d>w;
    if(!no.includes("o")) quer?F([[X1,Y1,Z1],[X1,Y1,Z0],[X0,Y1,Z0],[X0,Y1,Z1]],d,w,2):F([[X0,Y1,Z1],[X1,Y1,Z1],[X1,Y1,Z0],[X0,Y1,Z0]],w,d,2);
    if(!no.includes("u")) quer?F([[X0,Y0,Z1],[X0,Y0,Z0],[X1,Y0,Z0],[X1,Y0,Z1]],d,w,3):F([[X0,Y0,Z0],[X1,Y0,Z0],[X1,Y0,Z1],[X0,Y0,Z1]],w,d,3);
    if(o.k) this.kol(X0,Y0,Z0,X1,Y1,Z1);
    return this;
  }
  /* Rohr/Kegel zwischen zwei Punkten */
  rohr(a,b,r0,r1=r0,n=10,o={}){
    const d=V.norm(V.sub(b,a)),q=Math.abs(d[1])>.9?[1,0,0]:[0,1,0],x=V.norm(V.cross(q,d)),y=V.cross(d,x),l=V.len(V.sub(b,a)),s=o.s||KACHEL[o.l||0];
    const m=[o.l||0,o.e||0,o.ro===undefined?.5:o.ro,o.st===0?0:1],c=o.c||WEISS,ao=o.ao===undefined?1:o.ao,N=this.netz; let vor=[];
    for(let i=0;i<=n;i++){ const w=i/n*TAU,cs=Math.cos(w),sn=Math.sin(w),e=V.add(V.mul(x,cs),V.mul(y,sn)); const nn=V.norm(M4.dir(this.m,V.norm(V.add(e,V.mul(d,(r0-r1)/l)))));
      const um=i/n*Math.max(r0,r1)*TAU/s; const uv=o.l===L.balken?[[0,um],[l/s,um]]:[[um,0],[um,l/s]];
      const p=N.v(M4.pt(this.m,V.add(a,V.mul(e,r0))),nn,...uv[0],m,[...c,ao]),k=N.v(M4.pt(this.m,V.add(b,V.mul(e,r1))),nn,...uv[1],m,[...c,ao]);
      if(i) N.i.push(vor[0],p,k,vor[0],k,vor[1]); vor=[p,k]; }
    if(o.deckel!==0) for(const [p,r,g] of [[a,r0,-1],[b,r1,1]]){ if(r<.004) continue; const nn=V.norm(M4.dir(this.m,V.mul(d,g))); const z=N.v(M4.pt(this.m,p),nn,.5,.5,m,[...c,ao]); let vv;
      for(let i=0;i<=n;i++){ const w=i/n*TAU,e=V.add(V.mul(x,Math.cos(w)*r),V.mul(y,Math.sin(w)*r)); const k=N.v(M4.pt(this.m,V.add(p,e)),nn,.5+Math.cos(w)*r/s,.5+Math.sin(w)*r/s,m,[...c,ao]); if(i) g>0?N.i.push(z,vv,k):N.i.push(z,k,vv); vv=k; } }
    return this;
  }
  /* Drehkörper: Profil [[r,y],...] um die Hochachse */
  dreh(x,y,z,prof,n=12,o={}){ const s=o.s||KACHEL[o.l||0],m=[o.l||0,o.e||0,o.ro===undefined?.5:o.ro,o.st===0?0:1],c=o.c||WEISS,ao=o.ao===undefined?1:o.ao,N=this.netz; let vo=0;
    for(let j=0;j<prof.length-1;j++){ const [r0,y0]=prof[j],[r1,y1]=prof[j+1],l=Math.hypot(r1-r0,y1-y0)||1e-6,nr=(y1-y0)/l,ny=(r0-r1)/l; let vor;
      for(let i=0;i<=n;i++){ const w=i/n*TAU,cs=Math.cos(w),sn=Math.sin(w),nn=V.norm(M4.dir(this.m,[cs*nr,ny,sn*nr])),u=i/n*Math.round(Math.max(r0,r1,.1)*TAU/s+.5);
        const p=N.v(M4.pt(this.m,[x+cs*r0,y+y0,z+sn*r0]),nn,o.l===L.balken||o.l===L.bretter?vo:u,o.l===L.balken||o.l===L.bretter?u:vo,m,[...c,ao]),k=N.v(M4.pt(this.m,[x+cs*r1,y+y1,z+sn*r1]),nn,o.l===L.balken||o.l===L.bretter?vo+l/s:u,o.l===L.balken||o.l===L.bretter?u:vo+l/s,m,[...c,ao]);
        if(i) N.i.push(vor[0],vor[1],k,vor[0],k,p); vor=[p,k]; } vo+=l/s; }
    return this; }
  /* Balken zwischen zwei Punkten (Rechteckprofil) */
  latte(a,b,w,h,o={}){ const d=V.sub(b,a),l=V.len(d),z=V.mul(d,1/l),q=Math.abs(z[1])>.95?[1,0,0]:[0,1,0],x=V.norm(V.cross(q,z)),y=V.cross(z,x);
    this.pushM(new Float32Array([z[0],z[1],z[2],0,y[0],y[1],y[2],0,-x[0],-x[1],-x[2],0,a[0],a[1],a[2],1])); this.box(l/2,-h/2,0,l,h,w,{l:L.balken,...o}); return this.pop(); }
}

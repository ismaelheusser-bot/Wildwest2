"""Schritte und Hufe neu: weicher Aufsatz, Körper im Mitteltonbereich, Staub statt Kies. Vollständig gerechnet."""
import base64,os,re,shutil,numpy as np
from klang_kern import *
rng=np.random.default_rng(1871)
D=[]
def f_(n,*a,**k): fertig(n,*a,**k); D.append(n)
def rosa(t): # weiches Rauschen, nach oben leiser
    x=rng.normal(size=N(t)); F=np.fft.rfft(x); f=np.maximum(np.fft.rfftfreq(len(x),1/SR),40); return np.fft.irfft(F/np.sqrt(f)*12,len(x))
def huelle(t,an,ab): u=T(t); return (1-np.exp(-u/an))*np.exp(-u/ab)
def koerper(t,f0,ab,an=.004,fall=.35): # dumpfer Stoss, Ton sinkt leicht ab
    u=T(t); f=f0*(1+fall*np.exp(-u/.018)); return np.sin(2*np.pi*np.cumsum(f)/SR)*huelle(t,an,ab)
def staub(t,lo,hi,an,ab): return bp(rosa(t),lo,hi)*huelle(t,an,ab)
def stoss(z,t,k,g):
    for f0,ab,a in k: add(z,koerper(.16,f0*rng.uniform(.93,1.07),ab*rng.uniform(.85,1.15),rng.uniform(.003,.006)),t,a*g)
for i in range(8): # Stiefel auf fester Erde: Absatz, dann Sohle
    z=np.zeros(N(.34)); g=rng.uniform(.8,1); r=rng.uniform(.062,.092)
    stoss(z,.004,[(118,.026,.5),(205,.024,.75),(330,.015,.36)],g); add(z,staub(.14,260,1500,.004,.026),.004,1.1*g)
    stoss(z,r,[(150,.022,.34),(270,.016,.26)],g); add(z,staub(.2,300,1900,.018,.048),r-.012,.85*rng.uniform(.7,1.2)); add(z,staub(.2,1500,3600,.02,.03),r,.05)
    f_(f'sand{i+1}',lp(z,3800),.62,'64k',.06)
for i in range(6): # Gras: weich, wenig Zischen
    z=np.zeros(N(.36)); stoss(z,.01,[(105,.032,.62),(190,.022,.42)],1); w=np.interp(T(.3),[0,.05,.13,.3],[0,1,.55,0])
    add(z,bp(rosa(.3),700,3200)*w*(1+.5*lp(rng.normal(size=N(.3)),38)*6),.012,.34); add(z,bp(rosa(.3),250,900)*w,.02,.3); f_(f'gras{i+1}',lp(z,4200),.5,'64k',.07)
for i in range(8): # Huf auf Erde: dumpfes „Tupp“, ein wenig Hohlklang, Erde
    h=i%2; z=np.zeros(N(.4)); q=.9 if h else 1.06
    stoss(z,.004,[(96*q,.034,.42),(172*q,.036,.95),(285*q,.027,.95),(440*q,.017,.55)],1); add(z,koerper(.1,rng.uniform(560,690)*q,.012,.0022,.12),.005,.34)
    add(z,staub(.2,240,1300,.003,.032),.004,1.5); add(z,staub(.28,350,2100,.012,.055),.022,.5); add(z,staub(.2,1600,3800,.012,.03),.02,.035); f_(f'huf{i+1}',lp(z,3600),.72,'64k',.08)
for i in range(6): # Huf auf Brettern: hohl, mit Holzmitte
    q=rng.uniform(.92,1.08); z=np.zeros(N(.42)); stoss(z,.003,[(118*q,.050,.45),(214*q,.048,.85),(352*q,.032,.7),(571*q,.018,.42),(905*q,.009,.16)],1); add(z,staub(.12,300,1800,.002,.014),.003,.8); f_(f'hufholz{i+1}',lp(z,4200),.72,'64k',.09)
for i in range(6): # Stiefel auf Brettern
    q=rng.uniform(.92,1.09); z=np.zeros(N(.36)); r=rng.uniform(.06,.085); stoss(z,.003,[(128*q,.045,.6),(236*q,.034,.75),(402*q,.020,.45),(660*q,.010,.18)],1); add(z,staub(.1,350,1900,.002,.012),.003,.24); stoss(z,r,[(190*q,.026,.28),(330*q,.016,.22)],1); add(z,staub(.14,400,2000,.012,.03),r,.12); f_(f'holz{i+1}',lp(z,4000),.6,'64k',.07)
W='/home/claude/wildwest2/stadt/'
gr=open(W+'klang-geraeusche.js').read(); na=open(W+'klang-natur.js').read()
for q in ('sand','huf','hufholz','holz','gras'):
    pat=re.compile(r'KLANGDATEN\.'+q+r'\d+="[^"]*";\n?'); gr=pat.sub('',gr); na=pat.sub('',na)
js=''
for n in D: q=OUT+'/'+n+'.mp3'; js+=f'KLANGDATEN.{n}="{base64.b64encode(open(q,"rb").read()).decode()}";\n'; shutil.move(q,'mp3/'+n+'.mp3')
assert gr.count('if(window.TON) TON.holen();')==1
gr=gr.replace('if(window.TON) TON.holen();',js+'if(window.TON) TON.holen();'); open(W+'klang-geraeusche.js','w').write(gr); open(W+'klang-natur.js','w').write(na); print(len(D),len(js))

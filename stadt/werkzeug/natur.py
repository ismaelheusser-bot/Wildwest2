from klang_kern import *
import base64,shutil
D=[]
def f_(n,*a,**k): fertig(n,*a,**k); D.append(n)
def schleife(x,ue):
    """nahtlos: Ende in den Anfang blenden"""
    k=N(ue); a=x[:k]*np.sqrt(np.linspace(0,1,k))+x[-k:]*np.sqrt(np.linspace(1,0,k)); return np.concatenate([a,x[k:-k]])
def wand(t,n,lo,hi,seed): # langsame Zufallskurve
    g=np.random.default_rng(seed); return np.interp(T(t),np.linspace(0,t,n),g.uniform(lo,hi,n))
WEIT=hall(3.2,1100,((.12,.4,1200),(.31,.35,900),(.55,.3,700),(.9,.2,500)),1,21)
# Regen auf Erde
t=9.; z=hp(noise(t),1400)*.16+bp(noise(t),500,3200)*.12; z+=koerner(t,5200,lambda:ran(0,t),1200,8500,.0022)*.5; z+=koerner(t,700,lambda:ran(0,t),500,2600,.006)*.4; f_('regen',schleife(z*wand(t,14,.85,1.1,1),1.),.55,'64k',0)
# Regen auf Blech- und Schindeldach, von innen
t=8.; z=lp(noise(t),700)*.35+koerner(t,2600,lambda:ran(0,t),350,1900,.005)*.9; 
for _ in range(240): p=ran(0,t-.2); add(z,modal(.09,[(ran(300,900),.018,.4),(ran(1100,1900),.01,.2)]),p,rng.exponential(.12))
f_('regendach',schleife(z,1.),.55,'56k',0)
# Donner
for i in range(2):
    t=6.; z=np.zeros(N(t)); add(z,hp(noise(.12),900)*exp(.12,.02),0,2.4)
    for _ in range(26): add(z,lp(noise(.5),ran(500,2600))*exp(.5,ran(.03,.12)),abs(rng.normal(0,.35)),rng.exponential(.8))
    add(z,lp(noise(t),120)*exp(t,1.3,.05)*wand(t,24,.3,1.4,i+4),.05,9); f_(f'donner_nah{i+1}',saettige(raum(z,WEIT,.9)/5,1.8),.97,'80k',.8)
for i in range(3):
    t=8.; e=wand(t,30,.15,1.3,i+10)*np.interp(T(t),[0,.6+i*.3,3,t],[0,1,.55,0]); z=lp(noise(t),150+40*i)*e*6+lp(noise(t),60)*e*7+bp(noise(t),150,420)*e**2*.8; f_(f'donner{i+1}',raum(z,WEIT,.7),.9,'56k',1.2)
# Bach
t=9.; z=bp(noise(t),350,1800)*.12*wand(t,30,.7,1.3,3)
for _ in range(1500):
    f=ran(380,1500); d=ran(.02,.07); u=T(d*2.5); add(z,np.sin(2*np.pi*(f*u+f*ran(.5,2.2)*u*u))*np.exp(-u/d)*np.minimum(1,u/.004),ran(0,t-.3),rng.exponential(.09))
f_('bach',schleife(z,1.),.5,'64k',0)
# Hund: glottisähnlicher Impuls durch Formanten
def stimme(t,f0,form,rauh=.12):
    u=T(t); f=np.interp(u,np.linspace(0,t,len(f0)),f0)*(1+rauh*lp(noise(t),60)); ph=np.cumsum(f)/SR; q=ph%1; g=np.where(q<.6,np.sin(np.pi*q/.6)**2,0); g=np.diff(g,prepend=0)*12; g+=noise(t)*rauh*.5; z=np.zeros(N(t))
    for fr,b,a in form: bb,aa=s.iirpeak(min(fr,SR*.45),fr/b,fs=SR); z+=s.lfilter(bb,aa,g)*a
    return z
for i in range(3):
    z=np.zeros(N(1.9)); p=.02
    for k in range([2,1,3][i]):
        t=ran(.13,.19); b=[260,330,215][i]; x=stimme(t,[b*.9,b*1.7,b*1.35,b*.7],[(650,160,1),(1250,220,.8),(2500,420,.35)],.2)*np.interp(T(t),[0,.012,t*.6,t],[0,1,.7,0]); add(z,x,p); p+=ran(.28,.45)
    f_(f'hund{i+1}',raum(z,STADT,.35),.85,'64k',.3)
# Kojote und Wolf
for i in range(2):
    z=np.zeros(N(5.2))
    for k in range(5): t=ran(.09,.14); add(z,stimme(t,[700,1150,900],[(1100,260,1),(2300,420,.5)],.08)*np.hanning(N(t)),.05+k*.2,.5)
    for k in range(2+i): t=ran(1.1,1.7); b=ran(760,980); x=stimme(t,[b*.7,b*1.25,b*1.3,b*1.12,b*1.18,b*.75],[(1000,240,1),(2050,420,.4)],.03)*np.interp(T(t),[0,.12,t*.7,t],[0,1,.7,0]); add(z,x,1.05+k*ran(.5,1.1),ran(.5,1))
    f_(f'kojote{i+1}',raum(z,WEIT,.8),.8,'64k',.8)
for i in range(2):
    t=4.2; b=[330,290][i]; x=stimme(t,[b*.75,b*1.2,b*1.32,b*1.3,b*1.27,b*1.05,b*.7],[(520,120,1),(1050,220,.5),(1900,400,.12)],.02)*np.interp(T(t),[0,.5,t*.65,t],[0,1,.85,0]); f_(f'wolf{i+1}',raum(np.concatenate([x,np.zeros(N(1.5))]),WEIT,.9),.8,'64k',1.)
# Schmiedehammer auf Amboss
for i in range(4):
    k=ran(.96,1.05); z=modal(1.5,[(1480*k,.32,1),(2310*k,.22,.7),(3920*k,.14,.6),(5630*k,.08,.4),(740*k,.05,.4)]); add(z,hp(noise(.02),1800)*exp(.02,.003),0,.9); add(z,modal(.12,[(190,.03,.7)]),0); 
    if i%2: add(z,modal(.7,[(1500*k,.14,.35),(2350*k,.1,.25)]),.21)
    f_(f'hammer{i+1}',raum(z,STADT,.3),.85,'64k',.25)
# Leder knarrt: ruckende Reibung
for i in range(4):
    t=ran(.28,.5); z=np.zeros(N(t)+N(.1)); p=0.
    while p<t: add(z,modal(.035,[(ran(380,520),.007,1),(ran(900,1300),.004,.6),(ran(1900,2500),.002,.3)]),p,np.sin(np.pi*p/t)*ran(.5,1)); p+=ran(.006,.017)*(1+p/t)
    f_(f'leder{i+1}',lp(z,3800),.7,'48k',.04)
# Sporen
for i in range(3):
    z=np.zeros(N(.5))
    for _ in range(3+i): k=ran(.9,1.1); add(z,modal(.3,[(4100*k,.06,1),(6300*k,.045,.7),(8900*k,.03,.4)]),ran(0,.09),rng.exponential(.5)+.15)
    f_(f'sporn{i+1}',z,.6,'56k',.1)
# Schritte in Gras, auf Kies/Stein, im Schlamm
for i in range(4):
    z=koerner(.26,190,lambda:.02+abs(rng.normal(.06,.05)),1400,7800,.004)*np.interp(T(.26),[0,.03,.12,.26],[.2,1,.6,0]); add(z,lp(noise(.08),260)*exp(.08,.02),.01,.9); f_(f'gras{i+1}',z,.75,'48k',.05)
    z=np.zeros(N(.34)); add(z,lp(noise(.12),320)*exp(.12,.03),0,2.2)
    for _ in range(14): f=ran(260,900); d=ran(.008,.022); u=T(d*3); add(z,np.sin(2*np.pi*(f*u-f*3*u*u))*np.exp(-u/d),ran(.03,.2),rng.exponential(.35))
    add(z,bp(noise(.2),500,2600)*np.interp(T(.2),[0,.08,.2],[0,1,0]),.06,.45); f_(f'matsch{i+1}',z,.8,'48k',.05)
# Windrad, Tür, Hahn, Adler, Schaf
for i in range(2):
    t=1.5; z=np.zeros(N(t)); p=0
    while p<1.1: add(z,modal(.09,[(620+90*np.sin(p*4+i),.02,1),(1310,.012,.6),(2700,.007,.3)]),p,.4+.6*np.sin(np.pi*p/1.1)); p+=ran(.009,.016)
    f_(f'windrad{i+1}',raum(z,STADT,.4),.6,'48k',.2)
for i in range(2):
    t=.9; z=np.zeros(N(t+.3)); p=0
    while p<t: add(z,modal(.06,[(270+260*p,.012,1),(690+300*p,.008,.6),(1500,.005,.3)]),p,np.sin(np.pi*p/t)); p+=ran(.009,.02)
    if i: add(z,modal(.25,[(120,.05,1.2),(260,.03,.9),(610,.015,.5)]),t+.02,2.4)
    f_(f'tuer{i+1}',raum(z,RAUM,.4),.7,'56k',.1)
z=np.zeros(N(2.6)); p=0
for t,a,b in ((.16,620,700),(.13,760,800),(.2,820,900),(.95,980,620)): add(z,stimme(t,[a,b*1.05,b,b*.85],[(1300,260,1),(2700,480,.7)],.05)*np.interp(T(t),[0,.03,t*.8,t],[0,1,.8,0]),p); p+=t+.05
f_('hahn',raum(z,STADT,.4),.8,'64k',.3)
for i in range(2):
    z=np.zeros(N(2.4)); 
    for k in range(1+i*2): t=ran(.5,.9); b=ran(2100,2700); u=T(t); f=np.interp(u,[0,.1,t],[b*.8,b*1.12,b*.72]); add(z,(np.sin(2*np.pi*np.cumsum(f)/SR)+.4*np.sin(4*np.pi*np.cumsum(f)/SR))*np.interp(u,[0,.04,t*.6,t],[0,1,.6,0])*(1+.25*noise(t)),k*.62)
    f_(f'adler{i+1}',raum(z,WEIT,.7),.7,'56k',.4)
for i in range(2): t=ran(.7,1.); b=[330,410][i]; x=stimme(t,[b,b*1.12,b*1.05,b*.95],[(720,180,1),(1450,260,.6),(2600,420,.3)],.06)*np.interp(T(t),[0,.06,t*.8,t],[0,1,.8,0])*(1+.55*np.sin(2*np.pi*8.5*T(t))); f_(f'schaf{i+1}',raum(x,STADT,.3,.4),.75,'56k',.2)
# Knurren (Bär, Puma), Schwimmzug, Schaufeln, Pfanne, Schmatzen beim Fressen
for i in range(2): t=1.5; x=stimme(t,[62+20*i,88+20*i,74,55],[(330,120,1),(760,200,.7),(1700,400,.35)],.35)*np.interp(T(t),[0,.2,1.,t],[0,1,.7,0]); f_(f'knurren{i+1}',x,.85,'56k',.2)
z=np.zeros(N(1.)); add(z,bp(noise(.7),300,2200)*np.interp(T(.7),[0,.12,.3,.7],[0,1,.4,0]),0,.6)
for _ in range(60): f=ran(300,1100); d=ran(.01,.04); u=T(d*3); add(z,np.sin(2*np.pi*(f*u+f*2*u*u))*np.exp(-u/d),ran(.05,.7),rng.exponential(.25))
f_('schwimm',z,.7,'48k',.2)
z=np.zeros(N(1.1)); add(z,koerner(.5,420,lambda:ran(.05,.42),900,6000,.004),0,1.2); add(z,lp(noise(.2),300)*exp(.2,.04),.02,1.3); add(z,koerner(.5,260,lambda:abs(rng.normal(.1,.07)),500,4000,.005),.6,.9); f_('schaufel',z,.8,'56k',.1)
z=np.zeros(N(1.)); 
for k in range(5): add(z,koerner(.14,90,lambda:ran(0,.12),700,3000,.006)*np.hanning(N(.14)),.05+k*.19)
f_('fressen',lp(z,2600),.7,'48k',.1)
js=''; tot=0
for n in D: q=OUT+'/'+n+'.mp3'; b=base64.b64encode(open(q,'rb').read()).decode(); tot+=len(b); js+=f'KLANGDATEN.{n}="{b}";\n'; shutil.move(q,'mp3/'+n+'.mp3')
open('/home/claude/wildwest2/stadt/klang-natur.js','w').write('window.KLANGDATEN=window.KLANGDATEN||{};\n'+js+'if(window.TON) TON.holen();\n'); os.rmdir(OUT); print(len(D),tot)

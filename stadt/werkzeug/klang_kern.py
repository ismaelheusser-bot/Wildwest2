"""Rechnet die Klänge für Dusty Gulch: Aufnahmen + physikalische Modelle + Raumhall. Ausgabe: mp3"""
import numpy as np,scipy.signal as s,scipy.io.wavfile as w,subprocess,os,struct,sys
sys.path.insert(0,'/home/claude/shots')
from sfx import R as SF,smpl,sh
SR=44100; rng=np.random.default_rng(7); OUT='/home/claude/wildwest2/stadt/klang'; os.makedirs(OUT,exist_ok=True)
N=lambda t:int(t*SR); T=lambda t:np.arange(N(t))/SR; ran=lambda a,b:rng.uniform(a,b); noise=lambda t:rng.standard_normal(N(t))
def bp(x,lo,hi,o=2): return s.sosfilt(s.butter(o,[lo,min(hi,SR*.49)],'band',fs=SR,output='sos'),x,axis=0)
def lp(x,f,o=2): return s.sosfilt(s.butter(o,f,'low',fs=SR,output='sos'),x,axis=0)
def hp(x,f,o=2): return s.sosfilt(s.butter(o,f,'high',fs=SR,output='sos'),x,axis=0)
def add(z,x,t,g=1):
    i=N(t); n=min(len(x),len(z)-i)
    if n>0: z[i:i+n]+=x[:n]*g
    return z
def exp(t,d,a=.0006): u=T(t); return np.exp(-u/d)*np.minimum(1,u/a)
def lade(n):
    r,x=w.read(n+'.wav'); return x.astype(float)/32768
def tempo(x,k): return s.resample_poly(x,int(1000),int(1000*k))
def modal(t,moden,anschlag=.0004):
    z=np.zeros(N(t)); u=T(t)
    for f,d,g in moden: z+=g*np.exp(-u/d)*np.sin(2*np.pi*f*u+ran(0,6))
    return z*np.minimum(1,u/anschlag)
def koerner(t,n,huelle,lo,hi,laenge=.004):
    """viele kleine Körnchen: Sand, Kies, Splitter"""
    z=np.zeros(N(t)+N(.02))
    for _ in range(n):
        p=huelle(); l=laenge*ran(.4,2); g=rng.standard_normal(N(l)+8)*np.exp(-np.arange(N(l)+8)/SR/(l*.3)); add(z,g*rng.exponential(.5),max(0,min(t,p)))
    return bp(z,lo,hi)[:N(t)]
def hall(t,dunkel=3500,frueh=(),dicht=1,seed=1):
    g=np.random.default_rng(seed); u=T(t); z=g.standard_normal(N(t))*np.exp(-u/(t/6.2))*dicht*.05; z=lp(z,dunkel); z[:N(.012)]*=.2
    for d,a,f in frueh: r=np.zeros(N(.004)); r[0]=1; z=add(z,lp(r,f)*6,d,a*.35)
    return z
STADT=hall(1.7,2600,[(.047,.5,3000),(.081,.42,2600),(.128,.36,2200),(.19,.26,1800),(.31,.2,1400),(.47,.13,1100)],.55,3); RAUM=hall(.55,4200,[(.009,.6,6000),(.014,.5,5500),(.021,.42,5000),(.033,.3,4500)],1.1,5); KIRCHE=hall(2.6,3000,[(.03,.4,3000)],.8,9)
def raum(x,ir,nass,mehr=0): y=np.concatenate([x,np.zeros(N(mehr))]); n=s.fftconvolve(y,ir)[:len(y)]; return y+n*nass
def fertig(name,x,ziel=.9,br='80k',fade=.02,stereo=False):
    x=np.asarray(x,float); m=abs(x).max()+1e-9; x=x/m*ziel
    if fade: k=N(fade); f=np.linspace(1,0,k)**1.5; x[-k:]*=f if x.ndim==1 else f[:,None]
    w.write('/tmp/k.wav',SR,(x*32767).astype('<i2')); subprocess.run(['ffmpeg','-v','error','-y','-i','/tmp/k.wav','-b:a',br,'-ac','2' if stereo else '1',f'{OUT}/{name}.mp3'],check=True)
def saettige(x,k): return np.tanh(x*k)/np.tanh(k)

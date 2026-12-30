from klang_kern import *
import base64,glob,shutil
STADT=hall(2.6,1500,((.11,.5,1500),(.19,.4,1200),(.33,.3,900),(.52,.22,700)),1,5)
E=lade('explos'); E=E if E.ndim==1 else E.mean(1)
for i in range(2):
    t=2.6; u=T(t); z=np.zeros(N(t))
    f=np.interp(u,[0,.05,.25,1.2],[150,72,42,30])*(1-.06*i); z+=np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-u/.42)*1.5
    add(z,hp(noise(.05),700)*exp(.05,.006),0,1.6); add(z,lp(noise(1.6),900+150*i)*exp(1.6,.2,.002),0,3.0); add(z,lp(noise(2.4),260)*exp(2.4,.55,.02),.02,5.5)
    add(z,lp(tempo(E,.8+.1*i),2600)/abs(E).max(),0,.8)
    k=koerner(2.3,160,lambda:.25+rng.gamma(2.2,.32),700,6500,.006); add(z,k/abs(k).max(),.05,.32)
    for _ in range(9): x=lp(noise(.09),ran(500,1400))*exp(.09,.014); add(z,x,.45+rng.gamma(2,.3),ran(.25,.7))
    z=saettige(raum(z,STADT,.55,.9)/3.2,1.7); fertig(f'knall{i+1}',z,.97,'96k',.5)
# Lunte: zischendes Dauergeräusch
t=3.4; z=hp(noise(t),2600)*.5*(1+.5*np.interp(T(t),np.linspace(0,t,60),rng.uniform(-1,1,60))); k=koerner(t,420,lambda:ran(0,t),2500,11000,.002); z=z*.35+k/abs(k).max(); fertig('lunte1',z*np.interp(T(t),[0,.08,t-.1,t],[0,1,1,.4]),.5,'56k',.05)
out='/home/claude/wildwest2/stadt/'; js=open(out+'klang-geraeusche.js').read(); add_=''
for n in ('knall1','knall2','lunte1'):
    q=OUT+'/'+n+'.mp3'; b=base64.b64encode(open(q,'rb').read()).decode(); assert 'KLANGDATEN.'+n+'=' not in js; add_+=f'KLANGDATEN.{n}="{b}";\n'; shutil.move(q,'mp3/'+n+'.mp3'); print(n,len(b))
js=js.replace('if(window.TON) TON.holen();',add_+'if(window.TON) TON.holen();'); open(out+'klang-geraeusche.js','w').write(js)
try: os.rmdir(OUT)
except OSError: pass

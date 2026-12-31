from klang_kern import *
import base64,shutil
D=[]
def f_(n,*a,**k): fertig(n,*a,**k); D.append(n)
t=2.2; z=np.zeros(N(t)); p=0
while p<2.0: add(z,hp(noise(.012),3500)*exp(.012,.003),p,.5+.5*np.sin(np.pi*p/2)); p+=ran(.013,.019)
f_('rassel',z,.6,'56k',.2)
for i in range(2):
    z=np.zeros(N(2.))
    for k in range(9):
        p=ran(0,.3); r=ran(.045,.065)
        while p<1.7: add(z,bp(noise(.05),300,2400)*np.hanning(N(.05)),p,np.exp(-p*1.4)*ran(.4,1)); p+=r*ran(.9,1.15)
    f_(f'fluegel{i+1}',z,.6,'56k',.4)
js=''
for n in D: q=OUT+'/'+n+'.mp3'; js+=f'KLANGDATEN.{n}="{base64.b64encode(open(q,"rb").read()).decode()}";\n'; shutil.move(q,'mp3/'+n+'.mp3')
f='/home/claude/wildwest2/stadt/klang-natur.js'; q=open(f).read().replace('if(window.TON) TON.holen();',js+'if(window.TON) TON.holen();'); open(f,'w').write(q); os.rmdir(OUT)

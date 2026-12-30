"""Rechnet alle Figuren- und Tiernetze einmal im Browser und legt sie gepackt in modelle-hoch.js und modelle-tief.js ab."""
import sys,asyncio,base64,gzip,json,struct,numpy as np
from playwright.async_api import async_playwright
Z='/home/claude/wildwest2/stadt/modelle.js'
async def main():
    K={}; daten=bytearray()
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        for g in sys.argv[1:] or ("hoch","tief"):
            c=await b.new_context(viewport={"width":300,"height":200}); pg=await c.new_page(); pg.on("pageerror",lambda e:print("ERR",str(e)[:300]))
            await pg.add_init_script("try{localStorage.setItem('dg.grafik','"+g+"')}catch(e){};addEventListener('DOMContentLoaded',()=>{})")
            await pg.route("**/figuren.js",lambda r:r.fulfill(body=open('/home/claude/wildwest2/stadt/figuren.js').read().replace("sammeln:null","sammeln:{}"),content_type="text/javascript"))
            await pg.goto("file:///home/claude/wildwest2/stadt/index.html"); await pg.wait_for_selector("body.bereit",timeout=200000)
            namen=await pg.evaluate("Object.keys(VORRAT.sammeln)")
            for n in namen:
                l=await pg.evaluate("""n=>VORRAT.sammeln[n].map(([b,I,v])=>{const s=a=>{const u=new Uint8Array(a);let r='';for(let i=0;i<u.length;i+=32768)r+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(r)};return [s(b),s(new Uint32Array(I).buffer),v]})""",n)
                out=[]
                for bb,ii,v in l:
                    raw=np.frombuffer(base64.b64decode(bb),np.uint8).reshape(v,28); pos=raw[:,:12].copy().view('<f4').reshape(v,3); I=np.frombuffer(base64.b64decode(ii),'<u4')
                    lo=pos.min(0); hi=pos.max(0); q=np.round((pos-lo)/np.maximum(hi-lo,1e-9)*8191).astype(np.int64)
                    zz=lambda a:((a<<1)^(a>>63)).astype(np.int64)
                    N=raw[:,12:15].astype(np.int8).astype(float); N/=np.maximum(np.abs(N).sum(1,keepdims=True),1e-9); ox,oy,oz=N.T; f=oz<0; ox2=np.where(f,(1-np.abs(oy))*np.where(ox>=0,1,-1),ox); oy2=np.where(f,(1-np.abs(ox))*np.where(oy>=0,1,-1),oy)
                    n1=np.round((ox2*.5+.5)*127).astype(np.uint8); n2=np.round((oy2*.5+.5)*127).astype(np.uint8)
                    w=np.round(raw[:,21:24]/255*63).astype(np.uint8); T=I.reshape(-1,6).astype(np.int64)
                    Q1=(T[:,0]==T[:,3])&(T[:,2]==T[:,4]); Q2=(T[:,0]==T[:,3])&(T[:,1]==T[:,5]); assert (Q1|Q2).all(),n
                    V=np.where(Q1[:,None],T[:,[0,1,2,5]],T[:,[0,4,1,2]])
                    st=[]; 
                    for k in range(3): d=zz(np.diff(q[:,k],prepend=0)); st+= [(d&255).astype(np.uint8),(d>>8).astype(np.uint8)]
                    st+=[n1,n2,(raw[:,16]|(raw[:,17]<<4)),(raw[:,18]|(raw[:,19]<<4)),w[:,0],w[:,1],w[:,2],raw[:,24]]
                    ix=[zz(np.diff(V[:,0],prepend=0))]+[zz(V[:,k]-V[:,0]) for k in (1,2,3)]; il=[]
                    for d in ix: il+=[(d&255).astype(np.uint8),((d>>8)&255).astype(np.uint8),(d>>16).astype(np.uint8)]
                    ab=len(daten); br=0
                    for a in st+il: daten+=a.tobytes()
                    out.append([ab,v,len(I),br,[round(float(x),5) for x in lo],[round(float(x),5) for x in hi]])
                K[n]=out
            await c.close()
        await b.close()
    k=json.dumps(K,separators=(',',':')).encode(); kopf=struct.pack('<I',len(k))+k; kopf+=b'\0'*((8-len(kopf)%8)%8); z=gzip.compress(kopf+bytes(daten),9,mtime=0)
    open(Z.replace('.js','-'+sys.argv[1]+'.js'),'w').write('/* Fertig gerechnete Netze für Menschen, Pferde und Tiere (erzeugt mit packe.py aus figuren.js und tiere.js) */\nwindow.MODELLPAKET="'+base64.b64encode(z).decode()+'";\n'); print(len(K),'Modelle, roh',len(daten),'gepackt',len(z))
asyncio.run(main())

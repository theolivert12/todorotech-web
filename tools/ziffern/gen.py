import numpy as np, glob, random, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter
SEG=[f for f in glob.glob('fonts/ttf/DSEG*') if 'GG' not in f]
MECH=[f for f in glob.glob('fonts/ttf/*') if 'DSEG' not in f]+[f for f in glob.glob('/usr/share/fonts/truetype/**/*.ttf',recursive=True) if any(k in f for k in('DejaVuSans-Bold','DejaVuSans.ttf','LiberationSans-','FreeSans','Carlito-')) and 'Italic' not in f and 'Oblique' not in f]
W,H=20,32; _c={}
def font(f,s):
    if (f,s) not in _c: _c[(f,s)]=ImageFont.truetype(f,s)
    return _c[(f,s)]
def put(im,ch,cx,cy,h,f,tone,sx=1.):
    fo=font(f,60); b=fo.getbbox('8'); hh=b[3]-b[1]; g=Image.new('L',(80,100),0); ImageDraw.Draw(g).text((40,50),ch,font=fo,fill=255,anchor='mm')
    bb=fo.getbbox('0',anchor='mm'); cyo=(bb[1]+bb[3])/2; k=h/hh; nw,nh=max(4,int(80*k*sx)),max(4,int(100*k)); g=g.resize((nw,nh),Image.BILINEAR)
    im.paste(Image.new('L',(nw,nh),int(max(0,min(255,tone)))),(int(cx-nw/2),int(cy-nh/2-cyo*k)),g)
def sample(r):
    d=r.randrange(10); S=2; w,h=W*S*2,H*S*2   # doppelt groß, dann verkleinern
    seg=r.random()<.38; bg=r.uniform(20,235); con=r.uniform(28,60) if r.random()<.3 else r.uniform(60,200)
    fg=bg-con if (bg-con>0 and (bg+con>255 or r.random()<(.88 if seg else .4))) else bg+con; fg=max(0,min(255,fg))
    im=Image.new('L',(w,h),int(bg)); D=ImageDraw.Draw(im); dh=h*r.uniform(.5,.86); cx=w/2+r.gauss(0,w*.06); cy=h/2+r.gauss(0,h*.045)
    if seg:
        f=r.choice(SEG); sx=r.uniform(.75,1.15)
        if r.random()<.45: put(im,'8',cx,cy,dh,f,bg+(fg-bg)*r.uniform(.03,.3),sx)
        if r.random()<.5:
            p=w*r.uniform(.72,1.05)
            for s in(-1,1):
                if r.random()<.7: put(im,str(r.randrange(10)),cx+s*p,cy,dh,f,fg,sx)
        put(im,str(d),cx,cy,dh,f,fg,sx)
        if r.random()<.25: x=cx+w*r.uniform(.32,.45); y=cy+dh/2; q=w*r.uniform(.03,.07); D.ellipse((x-q,y-q,x+q,y+q),fill=int(fg))
    else:
        f=r.choice(MECH); sx=r.uniform(.8,1.2); pitch=h*r.uniform(.85,1.25); off=r.gauss(0,.05) if r.random()<.72 else r.uniform(-.38,.38)
        for k in(-1,0,1): put(im,str((d+k)%10),cx,cy+(k+off)*pitch,dh,f,fg,sx)
        if r.random()<.6:  # Fensterrahmen
            t=int(max(0,min(255,r.choice([bg-90,bg+110,r.uniform(0,255)])))); a,b=w*r.uniform(0,.13),h*r.uniform(0,.1); c,e=w*r.uniform(0,.13),h*r.uniform(0,.1)
            for q in((0,0,a,h),(w-c,0,w,h),(0,0,w,b),(0,h-e,w,h)): 
                if r.random()<.8: D.rectangle(q,fill=t)
        if r.random()<.25: x=w*r.uniform(0,1); D.line((x,0,x+r.uniform(-4,4),h),fill=int(r.uniform(0,255)),width=r.randint(1,4))
        if r.random()<.2:
            x=w*r.uniform(.88,1); 
            for i in range(6): D.line((x,h*i/6,w,h*i/6),fill=int(fg),width=2)
    a=np.asarray(im,dtype=np.float32)
    if not seg and r.random()<.5: a=a*(1-r.uniform(.1,.6)*np.abs(np.linspace(-1,1,h))[:,None]**2)  # Walzenwölbung
    im=Image.fromarray(a.clip(0,255).astype('uint8')); t=math.tan(r.gauss(0,.05)); s=1/r.uniform(.92,1.1); th=r.gauss(0,.045)
    im=im.transform((w,h),Image.AFFINE,(s,s*(t+th),w/2-s*w/2-s*(t+th)*h/2,-s*th,s,h/2-s*h/2+s*th*w/2),Image.BILINEAR,fillcolor=int(bg))
    im=im.filter(ImageFilter.GaussianBlur(abs(r.gauss(0,2.1)))).resize((W,H),Image.BOX); a=np.asarray(im,dtype=np.float32)
    y,x=np.mgrid[0:H,0:W]; a=a+r.gauss(0,22)*(x/W-.5)+r.gauss(0,22)*(y/H-.5)
    if r.random()<.2: a=a+r.uniform(30,150)*np.exp(-(((x-r.uniform(0,W))/r.uniform(2,7))**2+((y-r.uniform(0,H))/r.uniform(2,9))**2))
    a=a+np.random.normal(0,abs(r.gauss(0,7)),a.shape); return a.clip(0,255).astype('uint8'),d
def batch(a):
    seed,n=a; r=random.Random(seed); np.random.seed(seed); o=[sample(r) for _ in range(n)]
    return np.stack([x for x,_ in o]),np.array([y for _,y in o])
if __name__=='__main__':
    from multiprocessing import Pool; import time; t=time.time()
    with Pool(4) as p: R=p.map(batch,[(i,2500) for i in range(72)])
    np.savez('train.npz',x=np.concatenate([a for a,_ in R]),y=np.concatenate([b for _,b in R])); print(time.time()-t)
    x=R[0][0]; Image.fromarray(np.concatenate([np.concatenate(list(x[i*30:i*30+30]),1) for i in range(8)],0)).resize((1200,512)).save('/tmp/g.png')

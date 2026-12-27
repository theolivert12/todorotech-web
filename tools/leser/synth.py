import cv2,numpy as np,sys,random,math
N=256
SEG={0:"abcdef",1:"bc",2:"abged",3:"abgcd",4:"fgbc",5:"afgcd",6:"afgedc",7:"abc",8:"abcdefg",9:"abcdfg"}
def dig(im,d,x,y,w,h,t,gap,sl,col,r,st,ghost=None):
    """zeichnet eine Ziffer; x,y links oben; sl=Schraege; gibt Box zurueck"""
    s=SEG[d]
    if d==7 and st["seven"]: s="abcf"
    if d==6 and st["six"]: s="fgedc"
    if d==9 and st["nine"]: s="abcfg"
    g=gap;m=h/2;b=st["bev"]*t
    P={
     "a":[(g,0),(w-g,0),(w-g-b,t),(g+b,t)],
     "d":[(g+b,h-t),(w-g-b,h-t),(w-g,h),(g,h)],
     "g":[(g+b*.6,m-t/2),(w-g-b*.6,m-t/2),(w-g,m),(w-g-b*.6,m+t/2),(g+b*.6,m+t/2),(g,m)],
     "f":[(0,g),(t,g+b),(t,m-g-t*.35),(0,m-g*.6)],
     "e":[(0,m+g*.6),(t,m+g+t*.35),(t,h-g-b),(0,h-g)],
     "b":[(w,g),(w,m-g*.6),(w-t,m-g-t*.35),(w-t,g+b)],
     "c":[(w,m+g*.6),(w,h-g),(w-t,h-g-b),(w-t,m+g+t*.35)]}
    for k,p in P.items():
        c=col if k in s else ghost
        if c is None: continue
        q=np.array([[(x+px+(h-py)*sl)*16,(y+py)*16] for px,py in p],np.int32)
        cv2.fillPoly(im,[q],c,cv2.LINE_AA,4)
    x0=x+(w-t if d==1 else 0)
    return (x0,y,x+w,y+h,sl,h)
def text(im,s,x,y,sc,col,th=1): cv2.putText(im,s,(int(x),int(y)),random.choice([0,2,3,4]),sc,col,th,cv2.LINE_AA)
def vals(r):
    if r.random()<.55:
        s=r.choice([r.randint(85,199),r.randint(90,170),r.randint(100,149),r.randint(180,239)]);d=r.randint(38,min(129,s-12));p=r.choice([r.randint(42,110),r.randint(40,160)])
    else:
        s=int(r.choice(["1","1","2",""])+str(r.randint(0 if 0 else 10,99))) ; d=r.choice([r.randint(20,99),r.randint(20,99),r.randint(100,139)]);p=r.choice([r.randint(20,99),r.randint(20,99),r.randint(100,199)])
        if r.random()<.35 and s>99: s=s//100*100+r.randint(0,99)
    return [str(s),str(d),str(p)]
def make(seed):
    r=random.Random(seed);random.seed(seed);nr=np.random.default_rng(seed)
    W=H=420
    inv=r.random()<.2
    bgc=r.randint(95,250);con=r.randint(35,bgc-5 if bgc-5>35 else 36);fg=max(0,bgc-con)
    if inv: bgc,fg=r.randint(0,110),r.randint(130,255);fg=max(fg,bgc+50) if bgc+50<256 else 255
    out=np.full((H,W),r.randint(10,250),np.uint8)
    # Umgebung: Gehaeuse, Tisch
    for _ in range(r.randint(0,7)):
        a=(r.randint(-40,W),r.randint(-40,H));cv2.rectangle(out,a,(a[0]+r.randint(10,260),a[1]+r.randint(10,260)),r.randint(0,255),-1)
    if r.random()<.5: cv2.circle(out,(r.randint(0,W),r.randint(0,H)),r.randint(15,60),r.randint(0,255),-1)
    for _ in range(r.randint(0,5)): text(out,r.choice(["START","STOP","MEM","SET","omron","Blood Pressure","SYS","DIA","beurer","M1","M2"]),r.randint(0,360),r.randint(12,415),r.uniform(.35,1),r.randint(0,255),r.randint(1,2))
    land=r.random()<.12
    dw=r.randint(210,330);dh=int(dw*(r.uniform(.5,.75) if land else r.uniform(.85,1.6)));dh=min(dh,392)
    X=r.randint(12,W-dw-12);Y=r.randint(12,max(12,H-dh-12))
    if r.random()<.8: cv2.rectangle(out,(X-r.randint(3,14),Y-r.randint(3,14)),(X+dw+r.randint(3,14),Y+dh+r.randint(3,14)),r.randint(0,255),-1)
    cv2.rectangle(out,(X,Y),(X+dw,Y+dh),bgc,-1)
    if r.random()<.06: return finish(out,[],r,nr)
    st=dict(seven=r.random()<.5,six=r.random()<.04,nine=r.random()<.06,bev=r.choice([0,.5,1,1]))
    ghost=None
    if r.random()<.25: ghost=int(bgc+(fg-bgc)*r.uniform(.03,.16))
    sl=r.choice([0,0,r.uniform(.03,.2)])
    tr=r.uniform(.11,.24);gp=r.choice([0.01,r.uniform(.02,.07)]);asp=r.uniform(.42,.66);sp=r.uniform(.14,.36)
    V=vals(r);B=[]
    font=r.random()<.06
    def num(s,role,xr,y,h,al="r",ww=None):
        w=h*asp;st_=w*(1+sp)
        if font:
            f=r.choice([0,2,3]);sc=h/22;th=max(1,int(h/11));xx=xr
            for i in range(len(s)-1,-1,-1):
                (tw,thh),_=cv2.getTextSize(s[i],f,sc,th);xx-=tw+2;cv2.putText(out,s[i],(int(xx),int(y+h)),f,sc,fg,th,cv2.LINE_AA)
                if role is not None:B.append((role,int(s[i]),xx+2,y+h-thh,xx+tw-2,y+h,0,h))
            return
        n=len(s);xx=xr-h*sl
        for i in range(n-1,-1,-1):
            xx-=w;b=dig(out,int(s[i]),xx,y,w,h,h*tr*.62,h*gp*.6,sl,fg,r,st,ghost)
            if role is not None:B.append((role,int(s[i]))+b)
            xx-=st_-w
    lab=r.random()<.75;m=dh*r.uniform(.02,.07)
    if land:
        k=r.random()
        if k<.5: # sys dia nebeneinander, Puls darunter/daneben
            h=dh*r.uniform(.4,.6);h=min(h,dw*.42/(2.75*asp*(1+sp)))
            y=Y+dh*r.uniform(.12,.25);num(V[0],0,X+dw*.5-4,y,h);num(V[1],1,X+dw*.97,y,h)
            h2=min(h*r.uniform(.45,.75),Y+dh-(y+h)-dh*.1)
            if h2>14:num(V[2],2,X+dw*r.uniform(.5,.95),y+h+dh*.06,h2)
        else:
            h=dh*r.uniform(.36,.43);h=min(h,dw*.55/(2.9*asp*(1+sp)));y=Y+m
            num(V[0],0,X+dw*.6,y,h);num(V[1],1,X+dw*.6,y+h*1.15,h);h2=h*r.uniform(.5,.9)
            num(V[2],2,X+dw*.98,y+r.choice([h*.2,h*1.15+(h-h2)]),h2)
    else:
        top=dh*r.choice([.03,.05,.12,.18]);g=dh*r.uniform(.025,.07);pr=r.choice([1,r.uniform(.5,1),r.uniform(.55,.8)]);dr=r.choice([1,1,r.uniform(.75,1)])
        bot=dh*r.choice([.03,.05,.14])
        h=(dh-top-bot-2*g)/(1+dr+pr);h=min(h,dw*r.uniform(.72,.97)/(2.95*asp*(1+sp)+sl))
        xr=X+dw*(r.uniform(.82,.985));y=Y+top
        xr=max(xr,X+4+h*(2.95*asp*(1+sp)+sl));xr=min(xr,X+dw-2)
        num(V[0],0,xr,y,h);y+=h+g;num(V[1],1,xr,y,h*dr);y+=h*dr+g
        num(V[2],2,xr-r.choice([0,0,r.uniform(0,.35)*h]),y,h*pr)
        if top>dh*.1: # Uhrzeit/Datum klein
            hh=top*r.uniform(.4,.65);t=r.choice(["%d%02d"%(r.randint(1,23),r.randint(0,59)),"%d%02d"%(r.randint(1,12),r.randint(1,31))])
            o=(asp,sp);num(t,None,X+dw*r.uniform(.4,.95),Y+top*.15,hh)
            if r.random()<.5:num(str(r.randint(1,99)),None,X+dw*.3,Y+top*.15,hh)
        if bot>dh*.1: num("%d%02d"%(r.randint(1,23),r.randint(0,59)),None,X+dw*r.uniform(.45,.9),Y+dh-bot*.8,bot*r.uniform(.4,.6))
        lx=X+3
        if lab:
            for i,s in enumerate(r.choice([["SYS","DIA","PUL"],["SYS.","DIA.","PULSE"],["mmHg","mmHg","/min"]])):
                text(out,s,r.choice([lx,xr+1]),Y+top+(i*.9+.35)*h,r.uniform(.28,.5),fg if r.random()<.7 else r.randint(0,255))
        if r.random()<.35: # Ampelbalken
            for i in range(6):
                if r.random()<.6: cv2.rectangle(out,(int(X+2),int(Y+dh*(.15+i*.12))),(int(X+9),int(Y+dh*(.15+i*.12)+dh*.08)),fg,-1)
        if r.random()<.4: # Herz
            cx,cy,a=int(X+dw*r.uniform(.06,.2)),int(Y+dh*r.uniform(.7,.92)),r.randint(4,9)
            cv2.circle(out,(cx-a//2,cy),a//2+1,fg,-1,cv2.LINE_AA);cv2.circle(out,(cx+a//2,cy),a//2+1,fg,-1,cv2.LINE_AA);cv2.fillPoly(out,[np.array([[cx-a,cy+1],[cx+a,cy+1],[cx,cy+a+2]])],fg,cv2.LINE_AA)
    return finish(out,B,r,nr)
def finish(im,B,r,nr):
    """Perspektive, Licht, Unschaerfe -> 256x256"""
    H=W=420;z=r.choice([1,r.uniform(.8,1.25),r.uniform(.55,1)]);a=math.radians(r.gauss(0,5));c,s=math.cos(a)*z*N/W,math.sin(a)*z*N/W
    A=np.array([[c,-s,0],[s,c,0],[0,0,1]],np.float64);ax=r.uniform(.85,1.18);A=A@np.diag([ax,1/ax,1]);A=A@np.array([[1,r.gauss(0,.05),0],[0,1,0],[0,0,1]])
    A[2,0]=r.gauss(0,.00025);A[2,1]=r.gauss(0,.00035)
    p=A@np.array([W/2,H/2,1]);p/=p[2]
    j=14*z if z<1 else 6
    T=np.array([[1,0,N/2-p[0]+r.uniform(-j,j)],[0,1,N/2-p[1]+r.uniform(-j,j)],[0,0,1]]);A=T@A
    if z<.62: im=cv2.GaussianBlur(im,(3,3),0)
    im=cv2.warpPerspective(im,A,(N,N),flags=cv2.INTER_AREA,borderMode=cv2.BORDER_REPLICATE)
    L=[]
    for (role,d,x0,y0,x1,y1,sl,h) in B:
        q=np.array([[x0+h*sl,y0,1],[x1+h*sl,y0,1],[x1,y1,1],[x0,y1,1]],np.float64)@A.T;q=q[:,:2]/q[:,2:]
        cx,cy=q.mean(0);hh=np.linalg.norm((q[0]+q[1]-q[2]-q[3])/2)
        if 0<=cx<N and 0<=cy<N: L.append((role,d,cx,cy,hh))
    f=im.astype(np.float32)
    if r.random()<.6: # Verlauf / Schatten / Spiegelung
        yy,xx=np.mgrid[0:N,0:N].astype(np.float32)/N-.5;t=r.uniform(0,6.28);f+=(xx*math.cos(t)+yy*math.sin(t))*r.uniform(10,90)
    if r.random()<.3:
        q=np.array([[r.randint(-60,N),0],[r.randint(0,N+60),0],[r.randint(0,N+60),N],[r.randint(-60,N),N]],np.int32);m=np.zeros((N,N),np.float32);cv2.fillPoly(m,[q],1.);m=cv2.GaussianBlur(m,(0,0),r.uniform(.8,12));al=r.uniform(.08,.45);f=f*(1-m*al)+r.choice([255,255,0])*m*al
    if r.random()<.15:
        m=np.zeros((N,N),np.float32);cv2.circle(m,(r.randint(0,N),r.randint(0,N)),r.randint(4,22),1.,-1);m=cv2.GaussianBlur(m,(0,0),r.uniform(3,9));f+=m*r.uniform(40,170)
    k=r.random()
    if k<.55: f=cv2.GaussianBlur(f,(0,0),r.uniform(.3,1.9))
    elif k<.7:
        n=r.randint(3,7);K=np.zeros((n,n),np.float32);t=r.uniform(0,3.14);cv2.line(K,(int(n/2-n/2*math.cos(t)),int(n/2-n/2*math.sin(t))),(int(n/2+n/2*math.cos(t)),int(n/2+n/2*math.sin(t))),1.,1);f=cv2.filter2D(f,-1,K/max(K.sum(),1))
    if r.random()<.6: f+=nr.normal(0,r.uniform(1,13),(N,N)).astype(np.float32)
    im=np.clip(f,0,255).astype(np.uint8)
    if r.random()<.35: im=cv2.imdecode(cv2.imencode(".jpg",im,[1,r.randint(18,70)])[1],0)
    return im,L
if __name__=="__main__":
    a,b,o=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3]
    I=np.zeros((b-a,N,N),np.uint8);Y=np.full((b-a,9,5),-1,np.float32)
    for i in range(a,b):
        im,L=make(i);I[i-a]=im
        for j,l in enumerate(L[:9]):Y[i-a,j]=l
    np.savez(o,I=I,Y=Y)

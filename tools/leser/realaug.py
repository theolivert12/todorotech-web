import json,cv2,numpy as np,random,math
class Real:
    def __init__(s,p):
        s.E=json.load(open(p));s.I={e["f"]:cv2.imread(e["f"],0) for e in s.E}
        g={}
        for e in s.E:g.setdefault(e["id"],[]).append(e)
        s.g=list(g.values())
    def sample(s):
        r=random;e=r.choice(r.choice(s.g));im=s.I[e["f"]];cx,cy,w,h=e["c"];Z=max(w,h)
        z=256/(Z*r.choice([r.uniform(1,1.4),r.uniform(1.3,2.3)]));a=math.radians(r.gauss(0,5));ax=r.uniform(.8,1.25)
        A=np.array([[1,0,128+r.gauss(0,9)],[0,1,128+r.gauss(0,9)],[0,0,1]])@np.array([[math.cos(a)*z,-math.sin(a)*z,0],[math.sin(a)*z,math.cos(a)*z,0],[r.gauss(0,.0003),r.gauss(0,.0004),1]])@np.array([[ax,r.gauss(0,.06),0],[0,1/ax,0],[0,0,1]])@np.array([[1,0,-cx],[0,1,-cy],[0,0,1]])
        if z<.6: im=cv2.GaussianBlur(im,(3,3),0)
        o=cv2.warpPerspective(im,A,(256,256),flags=cv2.INTER_LINEAR,borderMode=r.choice([0,1]),borderValue=r.randint(0,255))
        L=[]
        for ro,d,x,y,hh in e["L"]:
            p=A@[x,y,1];p/=p[2]
            if 0<=p[0]<256 and 0<=p[1]<256: L.append((ro,d,p[0],p[1],hh*z/ax))
        ig=np.ones((64,64),np.float32)
        for b in e["ign"]:
            q=np.c_[np.array(b),np.ones(4)]@A.T;q=(q[:,:2]/q[:,2:]/4);cv2.fillConvexPoly(ig,q.astype(np.int32),0.)
        f=o.astype(np.float32)
        if r.random()<.5: f=128+(f-128)*r.uniform(.4,1.1)+r.uniform(-40,40)
        if r.random()<.4: f=255*np.power(np.clip(f/255,0,1),r.uniform(.5,2))
        if r.random()<.4: f+=np.linspace(-1,1,256,dtype=np.float32)[None,:]*r.uniform(-50,50)+np.linspace(-1,1,256,dtype=np.float32)[:,None]*r.uniform(-50,50)
        if r.random()<.4: f=cv2.GaussianBlur(f,(0,0),r.uniform(.4,1.6))
        if r.random()<.5: f+=np.random.normal(0,r.uniform(1,12),f.shape)
        o=np.clip(f,0,255).astype(np.uint8)
        if r.random()<.3:o=cv2.imdecode(cv2.imencode(".jpg",o,[1,r.randint(20,70)])[1],0)
        return o,L,np.repeat(ig[...,None],3,2)

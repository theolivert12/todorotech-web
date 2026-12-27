import sys,os,json,cv2,numpy as np
sys.path.insert(0,"/home/claude/ocrwork");os.environ["TF_CPP_MIN_LOG_LEVEL"]="3"
from net import build;from dec import dets
O="/home/claude/ocrwork/";m=build();m.load_weights(O+sys.argv[1]);out=[];bad=[]
S=json.load(open(O+"real.json"));tot=0
def nrm(im): f=im.astype(np.float32);return ((f-f.mean())/(f.std()+4))[...,None]
for e in S:
    if e["hold"]: continue
    for f,bx in e["v"]:
        g=cv2.imread(f,0);q=np.array([b for t,b in bx if t==2][0]);x0,y0=q.min(0);x1,y1=q.max(0);cx,cy=(x0+x1)/2,(y0+y1)/2;Z=max(x1-x0,y1-y0)
        C={}
        Ms=[]
        for z in(1.02,1.15,1.35):
            for ax in(1,1.25,.8):
                sx=256/(Z*z)*ax;sy=256/(Z*z)/1;Ms.append(np.array([[sx,0,128-cx*sx],[0,sy,128-cy*sy]]))
        P=m(np.stack([nrm(cv2.warpAffine(g,M,(256,256),flags=cv2.INTER_AREA if M[0,0]<1 else 1,borderMode=1)) for M in Ms]),training=False).numpy()
        L=[];ign=[]
        for t,b in bx:
            if t==2: continue
            role={3:0,0:1,1:2}[t];val=e["val"][role];b=np.array(b,np.float32);hh=(np.linalg.norm(b[0]-b[3])+np.linalg.norm(b[1]-b[2]))/2;tot+=1;ok=None
            if val!="x":
                for M,o in zip(Ms,P):
                    D=[((d[1]-M[0,2])/M[0,0],(d[2]-M[1,2])/M[1,1],d[3]) for d in dets(o,.2)]
                    a=sorted([d for d in D if cv2.pointPolygonTest(b.reshape(-1,1,2),(float(d[0]),float(d[1])),False)>=0])
                    if "".join(str(d[2]) for d in a)==val: ok=a;break
            if ok: L+=[[role,int(d[2]),float(d[0]),float(d[1]),float(hh*.85)] for d in ok]
            else: ign.append(b.tolist());bad.append((e["id"],role,val))
        out.append({"id":e["id"],"f":f,"L":L,"ign":ign,"c":[float(v) for v in(cx,cy,x1-x0,y1-y0)]})
json.dump(out,open(O+sys.argv[2],"w"))
print("Felder",tot,"nicht zugeordnet",len(bad),sorted(set(bad))[:60])

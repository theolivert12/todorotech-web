import numpy as np
def sm(x): e=np.exp(x-x.max(-1,keepdims=True));return e/e.sum(-1,keepdims=True)
def dets(o,th=.3):
    """o: 64x64x13 -> Liste (rolle,x,y,ziffer,konf) in 256er Koordinaten"""
    h=1/(1+np.exp(-o[...,:3]));best=h.max(-1);r=h.argmax(-1);G=o.shape[0]
    P=np.pad(best,2);c=[]
    for y in range(G):
        for x in range(G):
            v=best[y,x]
            if v>th and v>=P[y:y+5,x+1:x+4].max(): c.append((v,x,y))   # Fenster 3 breit, 5 hoch
    c.sort(reverse=True);D=[]
    for v,x,y in c:
        if any(abs(x-a[5])<=1 and abs(y-a[6])<=2 for a in D): continue
        p=sm(o[y,x,3:]);k=int(p.argmax());D.append((int(r[y,x]),x*4+2,y*4+2,k,float(v*p[k]),x,y))
    return D
def read(o,th=.3):
    D=dets(o,th);R=[]
    for r in range(3):
        a=sorted([d for d in D if d[0]==r],key=lambda d:d[1])
        ok=2<=len(a)<=3 and all(8<d[1]<248 and 6<d[2]<250 for d in a)
        if ok and len(a)==3: ok=a[0][3] in(1,2)
        if ok and a[0][3]==0: ok=False
        if ok and len(a)==3:
            g1=a[1][1]-a[0][1];g2=a[2][1]-a[1][1];ok=.45<g1/max(g2,1)<2.4
            t=lambda p,q:(q[2]-p[2])/max(q[1]-p[1],1)
            ok=ok and abs(t(a[0],a[1])-t(a[1],a[2]))<.5
        R.append(("".join(str(d[3]) for d in a),min([d[4] for d in a]),float(np.mean([d[1] for d in a])),float(np.mean([d[2] for d in a]))) if ok else None)
    if R[0] and R[1] and int(R[0][0])<int(R[1][0])+10: return [None,None,R[2]]
    return R

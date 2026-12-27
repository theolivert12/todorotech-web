import json,cv2,numpy as np,struct,sys
O="/home/claude/ocrwork/";S=json.load(open(O+"real.json"));f={k:open(O+k+".raw","wb") for k in("live","voll")};J={"live":[],"voll":[]}
def put(k,im,e): f[k].write(im.tobytes());J[k].append({"id":e["id"],"hold":e["hold"],"val":e["val"],"w":im.shape[1],"h":im.shape[0]})
for e in S:
    if e["id"] in(241,188,167): continue   # Kopfstand
    p,bx=e["v"][0];g=cv2.imread(p,0);put("voll",g,e)
    q=np.array([b for t,b in bx if t==2][0]);x0,y0=q.min(0);x1,y1=q.max(0);Z=max(x1-x0,y1-y0)*1.28;cx,cy=(x0+x1)/2,(y0+y1)/2
    put("live",cv2.warpAffine(g,np.float32([[600/Z,0,300-cx*600/Z],[0,600/Z,300-cy*600/Z]]),(600,600),flags=1,borderMode=1),e)
json.dump(J,open(O+"eval.json","w"));print({k:(len(v),sum(x["hold"] for x in v)) for k,v in J.items()})

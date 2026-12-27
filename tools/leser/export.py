import sys,os,struct,numpy as np
sys.path.insert(0,"/home/claude/ocrwork");os.environ["TF_CPP_MIN_LOG_LEVEL"]="3"
from net import build
m=build();m.load_weights("/home/claude/ocrwork/"+sys.argv[1]);o=b"";n=0
names=[l.name for l in m.layers if l.name[0] in"cd" and l.name[1:].isdigit()];names.sort(key=lambda s:int(s[1:]))
for nm in names+["heat","digit"]:
    L=m.get_layer(nm);w=L.get_weights()
    if nm in("heat","digit"): k,b=w
    else:
        g,be,mu,va=m.get_layer(nm+"_b").get_weights();s=g/np.sqrt(va+1e-3);k=w[0];b=be-mu*s
        k=k*(s[None,None,:,None] if nm[0]=="d" else s)
    K=k.shape[0];dw=nm[0]=="d" and nm!="digit"
    if dw: q=k[...,0].reshape(K*K,-1);a=out=q.shape[1];sc=np.abs(q).max(0)/127+1e-12;i=np.round(q/sc)
    else: a,out=k.shape[2:];q=k.transpose(3,0,1,2).reshape(out,-1);sc=np.abs(q).max(1)/127+1e-12;i=np.round(q/sc[:,None])
    i=i.astype(np.int8).tobytes();i+=b"\0"*(-len(i)%4)
    o+=struct.pack("<4H",int(dw),K,a,out)+sc.astype("<f4").tobytes()+np.asarray(b).astype("<f4").tobytes()+i;n+=1
open(sys.argv[2],"wb").write(struct.pack("<II",0x314c4a49,n)+o);print(n,"Ebenen",len(o),"Bytes")

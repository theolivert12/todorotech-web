import sys,os,time,json,random,cv2,numpy as np
sys.path.insert(0,"/home/claude/ocrwork")
os.environ["TF_CPP_MIN_LOG_LEVEL"]="3"
import tensorflow as tf
from net import build
O="/home/claude/ocrwork/";G=64;B=24
steps=int(sys.argv[1]);out=sys.argv[2];init=sys.argv[3] if len(sys.argv)>3 else None;real=sys.argv[4] if len(sys.argv)>4 else None;lr0=float(sys.argv[5]) if len(sys.argv)>5 else 2.5e-3
zs=[np.load(O+f"sh/{k}.npz") for k in "ab"];I=np.concatenate([z["I"] for z in zs]);Y=np.concatenate([z["Y"] for z in zs]);del zs
rng=np.random.default_rng(int(time.time()))
R=None
if real:
    from realaug import Real; R=Real(real)
yy,xx=np.mgrid[0:G,0:G].astype(np.float32)
def target(L):
    h=np.zeros((G,G,3),np.float32);d=np.zeros((G,G),np.int32);w=np.zeros((G,G),np.float32)
    for l in L:
        if l[0]<0: continue
        cx,cy=l[2]/4-.5,l[3]/4-.5;s=max(.7,l[4]/4*.085);g=np.exp(-((xx-cx)**2+(yy-cy)**2)/(2*s*s))
        ix,iy=int(round(cx)),int(round(cy))
        if not(0<=ix<G and 0<=iy<G): continue
        r=int(l[0]);g[iy,ix]=1;h[...,r]=np.maximum(h[...,r],g);m=g>.4;d[m]=int(l[1]);w[m]=g[m]
    return h,d,w
def batch():
    X=np.zeros((B,256,256,1),np.float32);H=np.zeros((B,G,G,3),np.float32);D=np.zeros((B,G,G),np.int32);W=np.zeros((B,G,G),np.float32);M=np.ones((B,G,G,3),np.float32)
    for b in range(B):
        if R is not None and rng.random()<.6:
            im,L,ig=R.sample();M[b]=ig
        else:
            k=rng.integers(len(I));im=I[k];L=Y[k]
        if rng.random()<.1: im=255-im
        f=im.astype(np.float32);f=(f-f.mean())/(f.std()+4);X[b,...,0]=f
        H[b],D[b],W[b]=target(L)
    return X,H,D,W,M
m=build()
if init: m.load_weights(init)
print("Parameter",m.count_params(),flush=True)
opt=tf.keras.optimizers.AdamW(tf.keras.optimizers.schedules.CosineDecay(lr0*.05,steps-300,alpha=.02,warmup_target=lr0,warmup_steps=300),weight_decay=1e-4,clipnorm=5.)
@tf.function(jit_compile=False)
def step(X,H,D,W,M):
    with tf.GradientTape() as t:
        o=m(X,training=True);h=o[...,:3];d=o[...,3:]
        p=tf.clip_by_value(tf.sigmoid(h),1e-5,1-1e-5);pos=tf.cast(H>=.999,tf.float32)
        n=tf.reduce_sum(pos)+1
        a=-pos*(1-p)**2*tf.math.log(p)-(1-pos)*(1-H)**4*p**2*tf.math.log(1-p)*M
        lh=tf.reduce_sum(a)/n
        ld=tf.reduce_sum(tf.nn.sparse_softmax_cross_entropy_with_logits(D,d)*W)/(tf.reduce_sum(W)+1)
        l=lh+ld
    g=t.gradient(l,m.trainable_variables);opt.apply_gradients(zip(g,m.trainable_variables));return lh,ld
t0=time.time();A=[]
import threading,queue
q=queue.Queue(6)
def w():
    while 1:q.put(batch())
threading.Thread(target=w,daemon=True).start()
for s in range(steps):
    A.append([float(v) for v in step(*map(tf.constant,q.get()))])
    if s%100==99: print(s+1,np.mean(A,0).round(4),"%.0fs"%(time.time()-t0),flush=True);A=[]
    if s%1000==999: m.save_weights(O+out+".weights.h5")
m.save_weights(O+out+".weights.h5");print("fertig",flush=True)

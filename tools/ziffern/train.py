import torch,numpy as np,glob,os,time,sys,collections
from PIL import Image
import torch.nn as nn,torch.nn.functional as F
torch.manual_seed(1);torch.set_num_threads(4)
norm=lambda x:(x-x.mean((1,2,3),keepdim=True))/(x.std((1,2,3),keepdim=True)+4)
class Net(nn.Module):
    def __init__(s):
        super().__init__(); s.c=nn.ModuleList([nn.Conv2d(a,b,3,padding=1,bias=False) for a,b in((1,16),(16,32),(32,48),(48,64))]); s.b=nn.ModuleList([nn.BatchNorm2d(c) for c in(16,32,48,64)]); s.f=nn.Linear(64*4*2,10)
    def forward(s,x):
        for i in range(4):
            x=F.relu(s.b[i](s.c[i](x)))
            if i<3: x=F.max_pool2d(x,2)
        return s.f(F.dropout(x.flatten(1),.3,s.training))
def real():
    X,Y=[],[]
    for f in sorted(glob.glob('eval/neural-network-autotrain-digital-counter/ziffer_raw/*')):
        b=os.path.basename(f)
        if not b[0].isdigit(): continue
        if os.path.getsize(f)<100: continue
        try: Image.open(f).load()
        except Exception: continue
        X.append(np.asarray(Image.open(f).convert('L').resize((20,32),Image.BOX)));Y.append(int(b[0]))
    return torch.tensor(np.stack(X))[:,None].float(),torch.tensor(Y)
if __name__=='__main__':
    d=np.load('train.npz');X=torch.tensor(d['x'])[:,None];Y=torch.tensor(d['y']);n=Net();E=int(sys.argv[1]);B=256;o=torch.optim.AdamW(n.parameters(),3e-3,weight_decay=1e-3);S=torch.optim.lr_scheduler.OneCycleLR(o,6e-3,total_steps=E*(len(X)//B+1));t=time.time()
    for e in range(E):
        n.train();p=torch.randperm(len(X));L=0
        for i in range(0,len(X),B):
            j=p[i:i+B];x=X[j].float();x=torch.where(torch.rand(len(x),1,1,1)<.3,255-x,x);l=F.cross_entropy(n(norm(x)),Y[j],label_smoothing=.05);o.zero_grad();l.backward();o.step();S.step();L+=l.item()
        n.eval();xr,yr=real()
        with torch.no_grad(): q=n(norm(xr)).softmax(1);P=q.argmax(1);print(e,round(L*B/len(X),3),'echt',len(yr),round((P==yr).float().mean().item(),4),'je Ziffer',[round((P[yr==k]==k).float().mean().item(),2) for k in range(10)],round(time.time()-t),flush=True)
        torch.save(n.state_dict(),'net.pt')

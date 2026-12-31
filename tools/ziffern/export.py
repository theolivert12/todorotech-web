# Gewichte als int8 schreiben, BatchNorm in die Faltung einrechnen
import torch,numpy as np,struct,json
from train import Net,norm,real
n=Net();n.load_state_dict(torch.load('net.pt'));n.eval();out=[]
for c,b in zip(n.c,n.b):
    g=b.weight/torch.sqrt(b.running_var+b.eps);out.append(((c.weight*g[:,None,None,None]).detach().numpy(),(b.bias-b.running_mean*g).detach().numpy()))
out.append((n.f.weight.detach().numpy(),n.f.bias.detach().numpy()))
blob=b''
for w,b in out:
    s=np.abs(w.reshape(w.shape[0],-1)).max(1)/127+1e-12;q=np.round(w.reshape(w.shape[0],-1)/s[:,None]).astype('int8')
    blob+=s.astype('<f4').tobytes()+b.astype('<f4').tobytes()+q.tobytes()
    blob+=b'\0'*(-len(blob)%4)
open('../../public/verbrauch/ziffern.bin','wb').write(blob);print(len(blob))
X,Y=real()
with torch.no_grad(): P=n(norm(X)).softmax(1).numpy()
np.savez('ref.npz',P=P);X[:,0].numpy().astype('uint8').tofile('/tmp/real.u8');json.dump({'y':Y.tolist(),'p':P.argmax(1).tolist(),'c':P.max(1).round(4).tolist()},open('/tmp/real.json','w'))
c=P.max(1);ok=P.argmax(1)==Y.numpy()
for t in(.6,.8,.9):print('Sicherheit >',t,'Anteil',round((c>t).mean(),3),'richtig',round(ok[c>t].mean(),4))

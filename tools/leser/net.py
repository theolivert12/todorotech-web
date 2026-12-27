import tensorflow as tf
from tensorflow.keras import layers as L
def build(N=256):
    x=i=L.Input((N,N,1))
    n=[0]
    def bn(x,name): return L.ReLU(name=name+"_r")(L.BatchNormalization(momentum=.98,epsilon=1e-3,name=name+"_b")(x))
    def cv(x,f,k,s=1): n[0]+=1;m="c%02d"%n[0];return bn(L.Conv2D(f,k,s,"same",use_bias=False,name=m)(x),m)
    def dw(x,s=1,k=3): n[0]+=1;m="d%02d"%n[0];return bn(L.DepthwiseConv2D(k,s,"same",use_bias=False,name=m)(x),m)
    def sep(x,f,s=1,k=3): 
        y=cv(dw(x,s,k),f,1)
        return L.Add()([x,y]) if s==1 and x.shape[-1]==f else y
    x=cv(x,16,3,2);x=cv(x,32,3,2);a=sep(sep(x,48),48)
    x=sep(a,64,2);b=sep(sep(x,64),64)
    x=sep(b,96,2);c=sep(sep(x,96),96)
    x=sep(c,128,2);x=sep(x,128,1,5);x=sep(x,128,1,5)
    up=lambda x:L.UpSampling2D()(x)
    x=L.Add()([up(cv(x,96,1)),c]);x=sep(x,96)
    x=L.Add()([up(cv(x,64,1)),b]);x=sep(x,64)
    x=L.Add()([up(cv(x,48,1)),a]);x=sep(x,64);x=sep(x,64);x=sep(x,64)
    h=L.Conv2D(3,1,name="heat",bias_initializer=tf.keras.initializers.Constant(-4.),dtype="float32")(x)
    d=L.Conv2D(10,1,name="digit")(x)
    return tf.keras.Model(i,L.Concatenate()([h,d]))

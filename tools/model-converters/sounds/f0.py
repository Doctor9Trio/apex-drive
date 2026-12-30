import sys,numpy as np
sys.path.insert(0,'tools') if False else None
import importlib.util,os
s=importlib.util.spec_from_file_location('spec',os.path.join(os.path.dirname(os.path.abspath(__file__)),'spec.py'));m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
load=m.load
from scipy.signal import butter,sosfiltfilt
def track(x,sr,lo,hi,win=.18,hop=.02,hp=45,smooth=.02):
    """period track by normalised autocorrelation + Viterbi; returns times, f0, strength"""
    d=max(1,int(sr//5500));y=sosfiltfilt(butter(4,[hp,2000],'band',fs=sr,output='sos'),x)[::d];r=sr/d
    N=int(win*r);H=int(hop*r);nf=1+max(0,(len(y)-N)//H);n=2**int(np.ceil(np.log2(2*N)))
    fs=np.geomspace(lo,hi,300);C=np.zeros((nf,300));w=np.hanning(N)
    aw=np.fft.irfft(abs(np.fft.rfft(w,n))**2)[:N]
    for i in range(nf):
        a=np.fft.irfft(abs(np.fft.rfft((y[i*H:i*H+N]-y[i*H:i*H+N].mean())*w,n))**2)[:N];a=a/(a[0]+1e-12)*(aw[0]/np.maximum(aw,aw[0]*.02))
        C[i]=np.interp(r/fs,np.arange(N),a)
    pen=np.abs(np.subtract.outer(np.arange(300),np.arange(300)))*smooth
    D=C[0].copy();B=np.zeros((nf,300),int)
    for i in range(1,nf):
        q=D[None]-pen;B[i]=q.argmax(1);D=q.max(1)+C[i]
    k=[D.argmax()]
    for i in range(nf-1,0,-1):k.append(B[i][k[-1]])
    k=np.array(k[::-1]);return np.arange(nf)*hop+win/2,fs[k],C[np.arange(nf),k]
if __name__=='__main__':
    for l in open(sys.argv[1]):
        if not l.strip():continue
        p,lo,hi=l.split();x=load('raw/'+p);t,f,c=track(x,22050,float(lo),float(hi))
        q=np.linspace(0,len(f)-1,13).astype(int);print(p,'f0',' '.join(f'{f[i]:.0f}' for i in q),'| str',f'{np.median(c):.2f}')

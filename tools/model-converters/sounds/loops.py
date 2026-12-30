import sys,os,json,numpy as np,importlib.util
def imp(n):
    s=importlib.util.spec_from_file_location(n,os.path.join(os.path.dirname(os.path.abspath(__file__)),n+'.py'));m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
F=imp('f0');SP=imp('spec')
from scipy.signal import butter,sosfiltfilt,firwin2,fftconvolve
from scipy.io import wavfile
SR=32000
def hp(x,f,o=4): return sosfiltfilt(butter(o,f,'high',fs=SR,output='sos'),x)
def lp(x,f,o=4): return sosfiltfilt(butter(o,f,'low',fs=SR,output='sos'),x)
def normalise(x,t,f,target=None):
    """time-warp so that the tracked frequency becomes constant"""
    T=target or float(np.median(f));tt=np.arange(len(x))/SR;fi=np.interp(tt,t,np.convolve(np.pad(f,4,'edge'),np.ones(9)/9,'valid'))
    ph=np.concatenate([[0],np.cumsum(fi[:-1])/SR]);n=int(ph[-1]/T*SR);src=np.interp(np.arange(n)/SR*T,ph,tt)*SR
    # band-limited-enough read: 2x oversampled linear
    from scipy.signal import resample_poly
    y=resample_poly(x,4,1);return np.interp(src*4,np.arange(len(y)),y),T
def level(x,win=.25):
    """even out slow loudness swings"""
    n=int(win*SR);e=np.sqrt(np.convolve(np.pad(x**2,n//2,'reflect'),np.ones(n)/n,'same')[n//2:n//2+len(x)]);return x*(np.sqrt((x**2).mean())/np.maximum(e,1e-6))**.8
def loop(x,sec,xf=.2,period=None):
    """best loop of about sec seconds: start a, length L where x[a:a+xf] matches x[a+L:a+L+xf]; cross-faded over xf"""
    X=int(xf*SR);best=(-9,)
    lens=range(int(sec*.8*SR),min(int(sec*1.2*SR),len(x)-X-2),7)
    for a in np.linspace(0,max(0,len(x)-X-int(sec*.8*SR)-2),24).astype(int):
        s=x[a:a+X];hi=min(len(x),a+int(sec*1.2*SR)+X);r=x[a+int(sec*.8*SR):hi]
        if len(r)<X+10:continue
        c=fftconvolve(r,s[::-1],'valid');e=np.sqrt(np.maximum(np.convolve(r**2,np.ones(X),'valid'),1e-9));c=c/e/np.sqrt((s**2).sum()+1e-12);c[(1-int(sec*.8*SR)%2)::2]=-9;k=c.argmax()
        if c[k]>best[0]:best=(c[k],a,int(sec*.8*SR)+k)
    c,a,L=best;w=np.linspace(0,1,X);c=max(0,c);g=1/np.sqrt(w**2+(1-w)**2+2*c*w*(1-w))
    y=x[a:a+L].copy();y[:X]=(x[a:a+X]*w+x[a+L:a+L+X]*(1-w))*g
    # y[0] continues x[a+L-1]: seamless; report correlation
    return y,c,a/SR,L/SR
def peaks(x,n=10,fm=700):
    N=1<<18;S=abs(np.fft.rfft(np.tile(x*1.,int(np.ceil(N/len(x))))[:N]*np.hanning(N)));f=np.fft.rfftfreq(N,1/SR);S[f>fm]=0;S[f<5]=0;o=[]
    for _ in range(n):
        k=S.argmax();o.append((round(f[k],1),round(20*np.log10(S[k]+1e-9))));S[abs(f-f[k])<2.5]=0
    m=o[0][1];return ' '.join(f'{a}({b-m})' for a,b in sorted(o))
def grab(p,a,d): return SP.load(f'raw/{p}@{a}-{d}',SR)
def engine(p,a,d,lo,hi,sec=3,h=45):
    x=grab(p,a,d);t,f,c=F.track(x,SR,lo,hi);y,T=normalise(hp(x,h),t,f);y=level(y);z,q,at,L=loop(y,min(sec,len(y)/SR/1.45));return z,T,q,L
if __name__=='__main__':
    for n,p,a,d,lo,hi in [l.split() for l in open(sys.argv[1]) if l.strip()]:
        z,T,q,L=engine(p,float(a),float(d),float(lo),float(hi));wavfile.write(f'out/{n}.wav',SR,(z/abs(z).max()*.8*32767).astype(np.int16));print(f'{n:9} f0 {T:.1f} join {q:.2f} len {L:.2f} | {peaks(z)}')

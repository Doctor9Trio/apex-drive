# sheet of log-frequency spectrograms: spec.py out.png fmax file[@start-dur] ...
import sys,subprocess,numpy as np
from PIL import Image,ImageDraw
from scipy.signal import stft
SR=22050
def load(p,sr=SR):
    ss=[]
    if '@' in p:
        p,r=p.split('@');a,b=r.split('-');ss=['-ss',a,'-t',b]
    b=subprocess.run(['ffmpeg','-v','error',*ss,'-i',p,'-ac','1','-ar',str(sr),'-f','f32le','-'],capture_output=True).stdout
    return np.frombuffer(b,np.float32)
if __name__=='__main__':
    out,fm=sys.argv[1],float(sys.argv[2]);fs=sys.argv[3:];W,HH=900,150;cols=2
    rows=(len(fs)+cols-1)//cols;im=Image.new('RGB',(cols*W,rows*(HH+16)));d=ImageDraw.Draw(im)
    for k,p in enumerate(fs):
        x=load(p)
        if len(x)<3000: print('short',p);continue
        n=4096 if fm<2000 else 1024
        f,t,Z=stft(x,SR,nperseg=n,noverlap=n-max(1,min(n//2,len(x)//W)) if len(x)//W<n else n//2,boundary=None);S=20*np.log10(np.abs(Z)+1e-7)
        ff=np.geomspace(30,fm,HH);yi=np.searchsorted(f,ff).clip(0,len(f)-1);xi=np.linspace(0,S.shape[1]-1,W-6).astype(int);Q=S[yi][:,xi][::-1];hi=np.percentile(Q,99.8);Q=((Q-hi+60)/60).clip(0,1)
        a=np.stack([Q**.7*255,Q**1.6*255,np.sin(Q*3.1)*120],-1).astype(np.uint8)
        X,Y=(k%cols)*W,(k//cols)*(HH+16);im.paste(Image.fromarray(a),(X,Y+14));D=len(x)/SR
        d.text((X+2,Y+1),f'{p.split("/")[-1]} {D:.1f}s rms {20*np.log10(np.sqrt((x**2).mean())+1e-9):.0f} pk {20*np.log10(abs(x).max()+1e-9):.0f}',fill=(255,255,255))
        st=max(1,round(D/12))
        for s in range(0,int(D)+1,st): d.line((X+s/D*(W-6),Y+14,X+s/D*(W-6),Y+20),fill=(0,255,255));d.text((X+s/D*(W-6)+2,Y+14),str(s),fill=(0,255,255))
        for q in (50,100,200,500,1000,2000,5000):
            if q<fm: y=Y+14+HH-np.searchsorted(ff,q);d.line((X,y,X+5,y),fill=(0,255,0))
    im.save(out)

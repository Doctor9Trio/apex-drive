import sys,os,numpy as np,importlib.util
s=importlib.util.spec_from_file_location('loops',os.path.join(os.path.dirname(os.path.abspath(__file__)),'loops.py'));Lp=importlib.util.module_from_spec(s);s.loader.exec_module(Lp)
p,a,d,lo,hi,w=sys.argv[1],*map(float,sys.argv[2:7]);x=Lp.grab(p,a,d);t,f,c=Lp.F.track(x,32000,lo,hi);n=int(w/.02);e=np.array([Lp.db(np.sqrt((x[int(q*32000):int(q*32000)+3200]**2).mean())) for q in t-.05]) if hasattr(Lp,'db') else np.array([20*np.log10(np.sqrt((x[max(0,int((q-.05)*32000)):int((q+.05)*32000)]**2).mean())+1e-9) for q in t])
r=[]
for i in range(0,len(f)-n,10):
    q=np.log2(f[i:i+n]);r.append((np.abs(np.diff(q)).max()*8+np.ptp(q)+np.std(e[i:i+n])*.06-np.percentile(c[i:i+n],20)*1.0,a+t[i],f[i:i+n].mean(),np.ptp(q),np.std(e[i:i+n]),np.percentile(c[i:i+n],20)))
for q in sorted(r)[:6]: print(p,'at %.1f f %.1f range(oct) %.2f lvl sd %.1f str %.2f'%q[1:])

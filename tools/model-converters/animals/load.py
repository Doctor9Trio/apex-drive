import sys,os,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from prep import *
# total height in the source pose scaled to: value; drop: components (by index in comps order) or function
CFG=dict(dober=dict(h=.86,drop=lambda l,P:np.isin(l,[c for c in np.unique(l) if (l==c).sum()<130 and P[l==c,1].min()>108 and P[l==c,1].max()<134.5])),cat3=dict(h=.30,skip=(0,2)),zebu=dict(h=1.0),camel=dict(h=2.35,drop=lambda l,P:np.isin(l,[14]+[c for c in np.unique(l) if 200<(l==c).sum()<300])),goat=dict(h=.93),dingo2=dict(h=.74,skip=(1,)),lab=dict(h=.72),cat=dict(h=.36),pig1=dict(h=.24),pig2=dict(h=.3))
def load(n,anim=None,t=0,M4=None):
    g=GLB(f"{A}/dl/{n}.glb"); c=CFG[n]; P,F,U,M=g.mesh(anim,t,skip=c.get("skip",())); P=P@np.array(ROT[n],float).T
    if n=="cat3":   # the pose the maker built it in, not the posed one
        p=g.j["meshes"][g.nodes[9]["mesh"]]["primitives"][0]; P=g.acc(p["attributes"]["POSITION"]).astype(float)*[-1,-1,1]
    if n in("zebu","cat3"):
        q=P-P.mean(0); w,v=np.linalg.eigh(np.cov(q[:,[0,2]].T)); d=v[:,1]; d=d*np.sign(d[0]) ; R=np.array([[d[0],0,d[1]],[0,1,0],[-d[1],0,d[0]]]); P=P@R.T
        if "flip" in c: P[:,[0,2]]*=-1
    a,b,d=P[F[:,0]],P[F[:,1]],P[F[:,2]]
    if n in('cat3','dober'): vol=(np.cross(a-P.mean(0),b-P.mean(0))*(d-P.mean(0))).sum(); print('volume sign',np.sign(vol)); F=F if vol>0 else F[:,::-1]
    l=comps(P,F)
    if "drop" in c: k=c["drop"](l,P); F=F[~k[F[:,0]]]
    used=np.unique(F); 
    if M4 is None: lo,hi=P[used].min(0),P[used].max(0); s=c["h"]/(hi[1]-lo[1]); o=np.array([(lo[0]+hi[0])/2,lo[1],(lo[2]+hi[2])/2]); M4=(s,o)
    P=(P-M4[1])*M4[0]; return g,P,F,U,M,M4
if __name__=="__main__":
    for n in sys.argv[1:]:
        g,P,F,U,M,m=load(n); X,Y,C,_,_=samples(P,F,U,M,g,400000); lo,hi=X.min(0),X.max(0); e=.03*(hi[1]-lo[1]); ppm=620/(hi[1]-lo[1]); gr=.1 if hi[1]>.5 else .02 if hi[1]<.4 and "pig" in n else .05
        a=splat(X,Y,C,"side",ppm,(lo[0]-e,hi[0]+e,lo[1]-e,hi[1]+e),gr); b=splat(X,Y,C,"front",ppm,(-hi[2]-e,-lo[2]+e,lo[1]-e,hi[1]+e),gr); w=a.size[0]+b.size[0]; I=Image.new("RGB",(w,a.size[1])); I.paste(a,(0,0)); I.paste(b,(a.size[0],0)); I.save(f"{A}/thumb/r_{n}.png"); print(n,lo.round(3),hi.round(3),len(F))

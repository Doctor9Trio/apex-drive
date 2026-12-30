import sys,os,numpy as np
from PIL import Image,ImageDraw
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from glb import GLB
A=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# rows: x forward, y up, z right out of source axes; h: height at `hx`? we scale by total bounding value
ROT=dict(dober=[[0,0,1],[0,1,0],[-1,0,0]],zebu=[[0,1,0],[0,0,1],[1,0,0]],camel=[[1,0,0],[0,1,0],[0,0,1]],goat=[[0,0,1],[0,1,0],[-1,0,0]],cat3=[[1,0,0],[0,1,0],[0,0,1]],dingo2=[[0,0,1],[0,1,0],[-1,0,0]],dingo=[[0,0,-1],[0,1,0],[1,0,0]],lab=[[0,0,1],[0,1,0],[-1,0,0]],pig1=[[1,0,0],[0,1,0],[0,0,1]],pig3=[[0,0,1],[0,1,0],[-1,0,0]],pig2=[[0,0,1],[0,1,0],[-1,0,0]],cat=[[0,0,1],[0,1,0],[-1,0,0]])
def welded(P,F,eps):
    k=np.round(P/eps).astype(np.int64); _,a,inv=np.unique(k,axis=0,return_index=True,return_inverse=True); return a,inv.reshape(-1)
def comps(P,F):
    e=np.ptp(P,axis=0).max()*1e-5; _,inv=welded(P,F,e); G=inv[F]; n=inv.max()+1; c=coo_matrix((np.ones(len(G)*2),(np.r_[G[:,0],G[:,1]],np.r_[G[:,1],G[:,2]])),shape=(n,n)); k,l=connected_components(c,directed=False); return l[inv]
def samples(P,F,U,M,g,n=500000,seed=1):
    r=np.random.default_rng(seed); a,b,c=P[F[:,0]],P[F[:,1]],P[F[:,2]]; N=np.cross(b-a,c-a); ar=np.linalg.norm(N,axis=1); N/=ar[:,None]+1e-20; f=r.choice(len(F),n,p=ar/ar.sum()); q=r.random((n,2)); m=q.sum(1)>1; q[m]=1-q[m]; w=np.c_[1-q.sum(1),q]
    # smooth normals
    e=np.ptp(P,axis=0).max()*1e-5; _,inv=welded(P,F,e); vn=np.zeros((inv.max()+1,3)); 
    for k in range(3): np.add.at(vn,inv[F[:,k]],N*ar[:,None])
    vn/=np.linalg.norm(vn,axis=1,keepdims=True)+1e-20; vn=vn[inv]
    X=np.einsum("nk,nkd->nd",w,P[F[f]]); Y=np.einsum("nk,nkd->nd",w,vn[F[f]]); Y/=np.linalg.norm(Y,axis=1,keepdims=True)+1e-20; bad=(Y*N[f]).sum(1)<.2; Y[bad]=N[f][bad]; u=np.einsum("nk,nkd->nd",w,U[F[f]]); C=np.zeros((n,3)); mm=M[F[f,0]]
    for m in np.unique(mm):
        t=g.tex(int(m)); s=mm==m; h,wd=t.shape[:2]; x=(u[s,0]%1)*wd-.5; y=(u[s,1]%1)*h-.5; C[s]=t[np.floor(y+.5).astype(int)%h,np.floor(x+.5).astype(int)%wd]
    return X,Y,C,f,w
def splat(X,Y,C,view,ppm,ext,grid=.1):
    x0,x1,y0,y1=ext; W,H=int((x1-x0)*ppm),int((y1-y0)*ppm); a,b,d,s={"side":(0,1,2,1),"front":(2,1,0,1),"back":(2,1,0,-1),"left":(0,1,2,-1),"top":(0,2,1,1)}[view]
    h=X[:,a]*(1 if view in("side","top") else -1 if view in("front","left") else 1); px=((h-x0)*ppm).astype(int); py=((y1-X[:,b])*ppm).astype(int); o=np.argsort(X[:,d]*s); ok=(px[o]>=0)&(px[o]<W-1)&(py[o]>=0)&(py[o]<H-1); o=o[ok]; im=np.full((H,W,3),.72); sh=np.clip(.55+.45*(Y[o]@np.array([.3,.8,.5*s])),.3,1)[:,None]; c=C[o]*sh
    for dx in(0,1):
        for dy in(0,1): im[py[o]+dy,px[o]+dx]=c
    I=Image.fromarray((np.clip(im,0,1)*255).astype(np.uint8)); D=ImageDraw.Draw(I); g=np.ceil(x0/grid)*grid
    while g<x1: D.line([((g-x0)*ppm,0),((g-x0)*ppm,H)],fill=(255,0,0) if abs(g)<1e-6 else (120,120,150)); D.text(((g-x0)*ppm+1,H-11),f"{g:.2f}",fill=(0,0,120)); g+=grid
    g=np.ceil(y0/grid)*grid
    while g<y1: D.line([(0,(y1-g)*ppm),(W,(y1-g)*ppm)],fill=(255,0,0) if abs(g)<1e-6 else (120,120,150)); D.text((1,(y1-g)*ppm-11),f"{g:.2f}",fill=(0,0,120)); g+=grid
    return I
if __name__=="__main__":
    for n in sys.argv[1:]:
        g=GLB(f"{A}/dl/{n}.glb"); P,F,U,M=g.mesh(); P=P@np.array(ROT[n],float).T; l=comps(P,F); k,c=np.unique(l,return_counts=True); o=np.argsort(-c)
        print(n,"verts",len(P),"box",P.min(0).round(3),P.max(0).round(3),"mats",[(int(m),int((M==m).sum())) for m in np.unique(M)],g.j.get("extensionsRequired"))
        for i in o[:14]: q=P[l==k[i]]; print("   comp",k[i],c[i],q.min(0).round(3),q.max(0).round(3))

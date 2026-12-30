# high model -> low mesh with one atlas, rest normals, skin weights; saved to work/<id>.npz
import sys,os,json,numpy as np,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from load import *; from rig import R as RIG,BONES,IDX
import fast_simplification as fs; from charts import charts
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix,diags,identity
from scipy.sparse.linalg import splu
from PIL import ImageFilter
OUT=dict(cow=dict(s=2.05,verts=1420),camel=dict(s=1.0,verts=1580,foot=.95,vis=.14),goat=dict(s=.94,verts=1270),dog1=dict(s=.96,verts=1090),dog2=dict(s=1.04,verts=1150),cat=dict(s=1.06,verts=1150))
def zebu_fix(P,F,U,M,g):
    # level the ground under the hooves, cut the grass away
    a=np.arctan2(.108-.058,.165+.40); c,s=np.cos(-a),np.sin(-a); f=lambda p:np.stack([p[...,0]*c-p[...,1]*s,p[...,0]*s+p[...,1]*c-(.058*c+(-.39)*s)]+([p[...,2]] if p.shape[-1]>2 else []),-1)
    t={m:g.tex(int(m)) for m in np.unique(M)}; col=np.array([t[m][int((v%1)*t[m].shape[0])%t[m].shape[0],int((u%1)*t[m].shape[1])%t[m].shape[1]] for (u,v),m in zip(U,M)]); Q=f(P)
    green=(col[:,1]>col[:,0]*1.12)&(Q[:,1]<.12); low=Q[:,1]<.004; k=green|low; F=F[~k[F].any(1)]
    l=comps(Q,F); used=np.unique(F); i,n=np.unique(l[used],return_counts=True); F=F[np.isin(l[F[:,0]],i[n>300])]; return Q,F,f
def tail_tube(pts,rad,col,n=6):
    V=[];F=[];pts=np.array(pts,float)
    for i,(p,r) in enumerate(zip(pts,rad)):
        for k in range(n): a=k/n*2*np.pi; V.append(p+np.array([np.cos(a)*r,0,np.sin(a)*r]))
        if i:
            for k in range(n): a,b,c,d=(i-1)*n+k,(i-1)*n+(k+1)%n,i*n+k,i*n+(k+1)%n; F+=[[a,b,c],[b,d,c]]
    m=len(V); V.append(pts[-1]-[0,rad[-1],0]); F+=[[m-1-n+k,m-1-n+(k+1)%n,m] for k in range(n)]
    return np.array(V),np.array(F)
def dirs(n):
    i=np.arange(n)+.5; y=1-2*i/n; a=i*2.399963; r=np.sqrt(1-y*y); return np.c_[r*np.cos(a),y,r*np.sin(a)]
def visible(X,Y,nd=60,res=260):
    e=np.ptp(X,axis=0).max(); vis=np.zeros(len(X)); wt=np.zeros(len(X))
    for d in dirs(nd):
        if d[1]<-.75: continue
        a=np.cross(d,[0,1,.01]); a/=np.linalg.norm(a); b=np.cross(d,a); u=((X@a)/e*res+res).astype(int); v=((X@b)/e*res+res).astype(int); k=u*2*res+v; z=X@d; buf=np.full(4*res*res,-1e9); np.maximum.at(buf,k,z); c=np.clip(Y@d,0,1); w=c*(1.2+d[1]); vis+=w*(z>buf[k]-e/res*1.8); wt+=np.where(c>0,w,0)
    return vis/(wt+1e-6)
class Warp:
    """head drawn larger while simplifying / unwrapping, so that it gets more triangles and texels"""
    def __init__(s,c,r,k): s.c=np.array(c);s.r=r;s.k=k
    def go(s,P): d=P-s.c;r=np.linalg.norm(d,axis=1)+1e-9; q=np.where(r<s.r,r*s.k,r+s.r*(s.k-1)); return s.c+d*(q/r)[:,None]
    def back(s,P): d=P-s.c;q=np.linalg.norm(d,axis=1)+1e-9; r=np.where(q<s.r*s.k,q/s.k,q-s.r*(s.k-1)); return s.c+d*(r/q)[:,None]
class Warps:
    def __init__(s,l): s.l=l
    def go(s,P):
        for w in s.l: P=w.go(P)
        return P
    def back(s,P):
        for w in s.l[::-1]: P=w.back(P)
        return P
def legs(rig,X,scale):
    """joints of the four legs in 3D; x and z read from slices of the model"""
    J={}; 
    for nm,k in(("front","f"),("rear","r")):
        L=np.array(rig[nm],float)
        zs=[]
        for j in(2,3):
            q=X[(np.abs(X[:,1]-L[j,1])<.02*scale)&(np.abs(X[:,0]-L[j,0])<.16*scale)]; c=[np.percentile(q[:,2],10),np.percentile(q[:,2],90)]
            for _ in range(20): m=np.abs(q[:,2]-c[0])<np.abs(q[:,2]-c[1]); c=[q[m,2].mean(),q[~m,2].mean()]
            zs.append((c,[q[m,0].mean(),q[~m,0].mean()]))
        for si,sd in enumerate("lr"):   # l: z<0
            zz=[zs[0][0][si],zs[1][0][si]]; P=[]
            dx=zs[1][1][si]-(zs[1][1][0]+zs[1][1][1])/2
            for j in range(5): P.append([L[j,0]+dx*[0,.3,.8,1,1][j],L[j,1],[zz[0]*.85,zz[0],zz[0],zz[1],zz[1]][j]])
            J[k+sd]=np.array(P)
    return J
def segdist(P,a,b,ra,rb):
    d=b-a; t=np.clip(((P-a)@d)/(d@d+1e-12),0,1); return np.linalg.norm(P-a-t[:,None]*d,axis=1)/(ra+(rb-ra)*t)
def weights(V,F,rig,J,X,s,tube0):
    r=rig["r"]; n=len(V); D=np.full((n,len(BONES)),99.); z3=lambda p:np.array([p[0],p[1],0.]) if len(p)<3 else np.array(p)
    sp=[z3(p) for p in rig["spine"]]; nk=[z3(p) for p in rig["neck"]]; tl=[z3(p) for p in rig["tail"]]; S=lambda i,a,b,ra,rb:D.__setitem__((slice(None),IDX[i]),np.minimum(D[:,IDX[i]],segdist(V,a,b,ra,rb)))
    S("pelvis",sp[0],sp[1],r["body"],r["body"]); S("chest",sp[1],sp[2],r["body"],r["body"]); S("chest",sp[2],nk[0],r["body"],r["neck"]*1.1)
    S("neck1",nk[0]*.8+nk[1]*.2,nk[1],r["neck"],r["neck"]); S("neck2",nk[1],nk[2]*.85+nk[1]*.15,r["neck"],r["neck"]*.8); S("head",nk[2],nk[3],r["head"],r["head"]*.7)
    tr=r["leg"]*.9; S("tail1",tl[0]*.85+tl[1]*.15,tl[1],tr*.6,tr); S("tail2",tl[1],tl[2],tr,tr)
    e0,e1=np.array(rig["ears"][0]),np.array(rig["ears"][1])
    for nm,sg in(("earL",-1),("earR",1)): q=np.array([1,1,sg]); S(nm,e0*q*.75+e1*q*.25,e1*q,r["head"]*.18,r["head"]*.5)
    for l in("fl","fr","rl","rr"):
        j=J[l]; rl=r["leg"]; u=r["upper"]
        S(l+"0",j[0]*.7+j[1]*.3,j[1],u*.75,u*.9); S(l+"1",j[1],j[2],u*.85,rl); S(l+"2",j[2],j[3],rl,rl*.9); S(l+"3",j[3],j[4],rl,rl)
    k=D.argmin(1)
    if tube0 is not None: y=V[tube0:,1]; k[tube0:]=np.where(V[tube0:,1]>tl[1][1],IDX["tail1"],IDX["tail2"])
    W=np.zeros((n,len(BONES))); W[np.arange(n),k]=1
    # diffusion on the surface: width by bone kind
    H=r["body"]; e=np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]; e=np.r_[e,e[:,::-1]]; ln=np.linalg.norm(V[e[:,0]]-V[e[:,1]],axis=1); A=coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(n,n)).tocsr(); A.data[:]=1
    c=A.tocoo(); l2=((V[c.row]-V[c.col])**2).sum(1); w=1/(l2+1e-12); den=np.bincount(c.row,minlength=n); Lp=coo_matrix((w*2/den[c.row]*2,(c.row,c.col)),shape=(n,n)).tocsr(); Lp=diags(np.asarray(Lp.sum(1)).ravel())-Lp
    wid=np.array([.30*H if b in("pelvis","chest") else .28*H if b.startswith("neck") else .16*H if b=="head" else .12*H if b.startswith("tail") else .06*H if b.startswith("ear") else {"0":.26,"1":.20,"2":.10,"3":.07}[b[2]]*H for b in BONES]); t=(W@wid)
    for _ in range(3): t=np.asarray((A@t+t)/(np.asarray(A.sum(1)).ravel()+1))
    W=splu((identity(n)+diags(t*t/2)@Lp).tocsc()).solve(W); W=splu((identity(n)+diags(t*t/4)@Lp).tocsc()).solve(W); W[W<.02]=0; W/=W.sum(1,keepdims=True); return W
def build(id):
    t0=time.time(); o=OUT[id]; rig={k:v for k,v in RIG[id].items()}; g,P,F,U,M,m4=load(rig["src"]); fix=None
    if id=="cow": P,F,fix=zebu_fix(P,F,U,M,g)
    s=o["s"]; P=P*s
    for k in("front","rear","neck","spine","tail"): rig[k]=[tuple(np.array(p if fix is None else fix(np.array(p)))*s) for p in rig[k]]
    rig["ears"]=[tuple((np.r_[fix(np.array(p[:2])),p[2]] if fix else np.array(p))*s) for p in rig["ears"]]; rig["r"]={k:v*s for k,v in rig["r"].items()}
    X,Y,C,fi,w=samples(P,F,U,M,g,1000000); ao=visible(X,Y); 
    if rig["src"]=="dober":   # eyes: dark brown instead of the white shell
        p=X/s; k=(np.linalg.norm(p*[1,1,0]-[.505,.806,0],axis=1)<.017)&(np.abs(p[:,2])>.018)&(np.abs(p[:,2])<.055); q=k&(C.max(1)>.30)&(np.ptp(C,axis=1)<.16); print("  eye samples",k.sum(),q.sum()); C[q]=[.13,.07,.035]
    if rig["src"]=="cat3":   # the maker's eyeballs sit elsewhere in the file: paint eyes into the sockets
        p=X/s
        for sg in(-1,1):
            q=p-[.265,.246,sg*.018]; k=(p[:,0]>.245)&(np.hypot(q[:,1],q[:,2])<.0085); d=np.hypot(q[k,1],q[k,2]); e=np.where(d[:,None]<.0068,np.array([.62,.60,.22]),np.array([.10,.07,.05])); e[(np.abs(q[k,2])<.0017)&(np.abs(q[k,1])<.0055)]=[.02,.02,.02]; C[k]=e; ao[k]=1; Y[k]=Y[k]*.3+[.8,.2,sg*.35]; Y[k]/=np.linalg.norm(Y[k],axis=1,keepdims=True)
    fv=np.zeros(len(F)); np.maximum.at(fv,fi,ao); hit=np.bincount(fi,minlength=len(F)); VT=o.get('vis',.03); keep=(fv>VT)|(hit==0); print(id,"faces",len(F),"seen",keep.sum(),round(time.time()-t0,1))
    sm=(ao>VT*.6); X,Y,C,ao=X[sm],Y[sm],C[sm],ao[sm]
    J=legs(rig,X,s*(2.35 if id=="camel" else 1 if id=="cow" else .7 if id!="cat" else .3)); 
    for k in J: print(k,J[k].round(3).tolist())
    # weld and simplify
    e=np.ptp(P,axis=0).max()*1e-5; a,inv=welded(P,F[keep],e); VV=P[a]; FF=inv[F[keep]]; FF=FF[(FF[:,0]!=FF[:,1])&(FF[:,1]!=FF[:,2])&(FF[:,0]!=FF[:,2])]
    hc=(np.array(rig["neck"][2])+np.array(rig["neck"][3]))/2; W1=Warps([Warp([hc[0],hc[1],0],rig["r"]["head"]*2.0,1.9)]+[Warp((J[k][3]+J[k][4])/2,np.linalg.norm(J[k][3]-J[k][4])*.75,o.get('foot',.5)) for k in J]); W2=Warp([hc[0],hc[1],0],rig["r"]["head"]*2.0,1.45); goal=o["verts"]; tgt=int(goal*1.62); cow=id=="cow"
    for it in range(7):
        v,f=fs.simplify(W1.go(VV).astype(np.float32),FF.astype(np.int32),target_count=min(tgt,len(FF)-1),agg=4); v=W1.back(v.astype(float)); _,vi=welded(v,f,e); a=np.unique(vi,return_index=True)[1]; v=v[a]; f=vi[f]; f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])]; u=np.unique(f); mp=np.full(len(v),-1); mp[u]=np.arange(len(u)); v=v[u]; f=mp[f]; tube=None
        if cow:
            tl=np.array([[p[0],p[1],0] for p in rig["tail"]]); q=[tl[0]+[.09,.05,0],tl[0]+[-.0,-.03,0],tl[0]*.5+tl[1]*.5,tl[1],tl[1]*.55+tl[2]*.45,tl[1]*.3+tl[2]*.7,tl[2]]; tv,tf=tail_tube(q,[.045,.035,.026,.022,.022,.042,.022],None); tube=len(v); v=np.r_[v,tv]; f=np.r_[f,tf+tube]
        W=weights(v,f,rig,J,X,s,tube); dm=W.argmax(1); cls=np.zeros(len(BONES),int); cls[[IDX["earL"],IDX["earR"]]]=1,2; cls[[IDX["tail1"],IDX["tail2"]]]=3; part=cls[dm[f]].max(1); ft=np.isin(dm,[IDX[l+'3'] for l in('fl','fr','rl','rr')])[f].all(1)
        vm,ix,uv,cc,sc=charts(W2.go(v),f,part,ft); print("  it",it,"tris",len(f),"verts",len(vm),"weld",len(v),"charts",cc,"scale",round(sc,2))
        if goal*.95<=len(vm)<=goal: break
        tgt=int(tgt*(goal*.98/len(vm))**1.1)
    vm=vm.astype(int); ix=ix.astype(int)
    # normals: near samples of the detailed model
    N=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]); vn=np.zeros_like(v)
    for k in range(3): np.add.at(vn,f[:,k],N)
    vn/=np.linalg.norm(vn,axis=1,keepdims=True)+1e-12
    nw=rig["r"]["body"]*.5; T6=cKDTree(np.c_[X,Y*nw]); d,q=T6.query(np.c_[v,vn*nw],k=24,workers=8); hn=Y[q].mean(1); hn/=np.linalg.norm(hn,axis=1,keepdims=True)+1e-9; g1=(hn*vn).sum(1)>.4
    if tube is not None: g1[tube:]=False
    vn2=np.where(g1[:,None],hn*.75+vn*.25,vn); vn2/=np.linalg.norm(vn2,axis=1,keepdims=True)+1e-9
    # atlas
    S=512; uvp=uv*S; tex=np.zeros((S,S,3)); mask=np.zeros((S,S),bool); pos=np.zeros((S,S,3)); nor=np.zeros((S,S,3)); fid=np.full((S,S),-1)
    for t,(a,b,c) in enumerate(ix):
        q=uvp[[a,b,c]]; lo=np.floor(q.min(0)-1).astype(int).clip(0,S-1); hi=np.ceil(q.max(0)+1).astype(int).clip(0,S-1); gx,gy=np.meshgrid(np.arange(lo[0],hi[0]+1),np.arange(lo[1],hi[1]+1)); d1,d2=q[1]-q[0],q[2]-q[0]; dt=d1[0]*d2[1]-d1[1]*d2[0]
        if abs(dt)<1e-9: continue
        rx,ry=gx+.5-q[0,0],gy+.5-q[0,1]; l1=(rx*d2[1]-ry*d2[0])/dt; l2=(d1[0]*ry-d1[1]*rx)/dt; l0=1-l1-l2; ins=np.minimum(np.minimum(l0,l1),l2); ok=ins>-.35*min(1,20/max(abs(dt),1)); ok&=(ins>=-1e-6)|(fid[gy,gx]<0)
        if not ok.any(): continue
        B=np.stack([l0[ok],l1[ok],l2[ok]],1); y,x=gy[ok],gx[ok]; pos[y,x]=B@v[vm[[a,b,c]]]; nn=B@vn[vm[[a,b,c]]]; nor[y,x]=nn/(np.linalg.norm(nn,axis=1,keepdims=True)+1e-9); fid[y,x]=t; mask[y,x]=True
    Z=mask.nonzero(); pp,nn=pos[Z],nor[Z]; d,q=T6.query(np.c_[pp,nn*nw],k=5,workers=8); wt=1/(d+1e-4*s); wt/=wt.sum(1,keepdims=True); col=(C[q]**2.2*wt[:,:,None]).sum(1)**(1/2.2); oc=(ao[q]*wt).sum(1); hnn=(Y[q]*wt[:,:,None]).sum(1); rel=((hnn-nn)*np.array([.25,1,.0])).sum(1)
    if tube is not None:
        tb=np.isin(fid[Z],np.where(vm[ix[:,0]]>=tube)[0]); tt=np.clip((rig["tail"][0][1]-pp[:,1])/(rig["tail"][0][1]-rig["tail"][2][1]),0,1); r=np.random.default_rng(2).normal(0,.03,len(pp)); cc=np.where((tt>.62)[:,None],np.array([.10,.09,.085]),np.array([.38,.36,.34]))+r[:,None]; col[tb]=cc[tb]; oc[tb]=.9; rel[tb]=0
    np.savez(f"{A}/work/{id}.npz",v=v,f=f,vm=vm,ix=ix,uv=uvp/S,vn=vn2,Z=np.array(Z),pp=pp,nn=nn,col=col,oc=oc,rel=rel,mask=mask,W=W,rig=json.dumps({k:v if isinstance(v,(dict,str)) else np.array(v).tolist() for k,v in rig.items()}),J=json.dumps({k:v.tolist() for k,v in J.items()}),m4=np.r_[m4[0],m4[1],s])
    print("  done",round(time.time()-t0,1),"s")
if __name__=="__main__":
    for i in sys.argv[1:]: build(i)

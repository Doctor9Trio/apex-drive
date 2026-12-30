import numpy as np,xatlas
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
AX=np.array([[0,0,1],[0,0,-1],[1,0,0],[-1,0,0],[0,1,0],[0,-1,0]],float); BI=np.array([1,1,.62,.62,.66,.62])
def charts(v,f,part,ft,res=512,BI=BI):
    """v: positions (texel density follows them), part: part number per face (kept in separate charts)"""
    LO=.12 if BI[2]>.5 else .02; m=len(f); N=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]); ar=np.linalg.norm(N,axis=1)+1e-15; n=N/ar[:,None]
    e=np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],1); fi=np.tile(np.arange(m),3); k=e[:,0]*len(v)+e[:,1]; o=np.argsort(k,kind="stable"); same=np.where(k[o][1:]==k[o][:-1])[0]; a,b=fi[o[same]],fi[o[same+1]]; ok=part[a]==part[b]; a,b=a[ok],b[ok]
    G=coo_matrix((np.ones(2*len(a)),(np.r_[a,b],np.r_[b,a])),shape=(m,m)).tocsr(); G=G.multiply(ar[None,:]).tocsr(); s0=(n@AX.T)*BI; s=s0.copy(); q=s0*ar[:,None]; dg=np.asarray(G.sum(1)).ravel()
    for _ in range(4): s=(.9*q+G@s)/(.9*ar+dg)[:,None]
    s=np.where(n@AX.T<LO,-9+n@AX.T,s); lab=s.argmax(1); q=ft&(n[:,1]>-.75); lab[q]=np.where(s[q,0]>=s[q,1],0,1); lab[ft&~q]=5
    for _ in range(400):
        c=lab[a]==lab[b]; H=coo_matrix((np.ones(c.sum()),(a[c],b[c])),shape=(m,m)); k,l=connected_components(H,directed=False); cnt=np.bincount(l,minlength=k); small=np.where(cnt[l]<14)[0]; ch=0
        # join small islands to the neighbour label they fit best
        nb={}
        for x,y in zip(a,b):
            if l[x]!=l[y]: nb.setdefault(l[x],set()).add(lab[y]); nb.setdefault(l[y],set()).add(lab[x])
        for i in np.argsort(cnt):
            if cnt[i]>=14: break
            fs=np.where(l==i)[0]; best=max(nb.get(i,()),key=lambda t:np.percentile(n[fs]@AX[t],15),default=None)
            if best is not None and best!=lab[fs[0]] and np.percentile(n[fs]@AX[best],15)>.05: lab[fs]=best; ch+=1; break
        if not ch: break
    c=lab[a]==lab[b]; k,l=connected_components(coo_matrix((np.ones(c.sum()),(a[c],b[c])),shape=(m,m)),directed=False)
    key=np.stack([np.repeat(l,3),f.ravel()],1); u,inv=np.unique(key,axis=0,return_inverse=True); g=inv.reshape(-1,3); vm=u[:,1]; L=np.zeros(k,int); L[l]=lab; ld=L[u[:,0]]; p=v[vm]; uv=np.zeros((len(vm),2))
    for t,(i,j) in enumerate(((0,1),(0,1),(2,1),(2,1),(0,2),(0,2))): q=ld==t; uv[q]=p[q][:,[i,j]]*[[1,-1],[-1,-1],[-1,-1],[1,-1],[1,1],[1,-1]][t]
    # keep charts apart, then let xatlas pack the islands
    lo=uv.min(0); span=np.ptp(uv,axis=0).max()*1.2; uo=uv+np.stack([u[:,0]*span,np.zeros(len(u))],1); uo-=uo.min(0)
    best=None; lo_s,hi_s=.2,6.
    base=res*.8/np.sqrt((ar.sum()/2)); scl=1.
    for it in range(9):
        at=xatlas.Atlas(); at.add_uv_mesh((uo*base*scl).astype(np.float32),g.astype(np.uint32)); po=xatlas.PackOptions(); po.padding=2; po.bilinear=True; po.texels_per_unit=1.0; po.rotate_charts=True; po.bruteForce=False
        at.generate(xatlas.ChartOptions(),po); w=max(at.width,at.height)
        if at.atlas_count==1 and w<=res: best=(at[0],at.width,at.height,at.chart_count,scl); lo_s=scl
        else: hi_s=scl
        scl=(lo_s+hi_s)/2 if hi_s<6 else scl*1.2
        if hi_s-lo_s<.01: break
    (a0,ix,uvn),w,h,cc,sc=best; return vm[a0.astype(int)],ix.astype(int),uvn*[w,h]/res,k,sc

import sys,os,json,base64,io,subprocess,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from anim import *; from PIL import Image,ImageFilter
from scipy.ndimage import distance_transform_edt
A=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); GT=os.path.join(os.path.dirname(A),"gt")
sn=np.sin; cs=np.cos
C=dict(
cow=dict(walk=dict(n=16,dur=1.3,len=1.22,duty=.65,lift=.09,seq=dict(rl=0,fl=.25,rr=.5,fr=.75),ua=(9,14)),head=.9),
camel=dict(walk=dict(n=16,dur=1.9,len=1.9,duty=.64,lift=.16,seq=dict(rl=0,fl=.17,rr=.5,fr=.67),ua=(9,14)),head=1.),
goat=dict(walk=dict(n=16,dur=.75,len=.60,duty=.63,lift=.05,seq=dict(rl=0,fl=.25,rr=.5,fr=.75),ua=(9,14)),head=.8),
dog1=dict(walk=dict(n=16,dur=.62,len=.58,duty=.60,lift=.05,seq=dict(rl=0,fl=.22,rr=.5,fr=.72),ua=(12,17)),run=dict(n=10,dur=.38,len=1.35,duty=.24,lift=.10,seq=dict(rl=0,rr=.10,fl=.48,fr=.60),ua=(24,30)),head=.5),
dog2=dict(walk=dict(n=16,dur=.74,len=.72,duty=.61,lift=.06,seq=dict(rl=0,fl=.22,rr=.5,fr=.72),ua=(11,16)),run=dict(n=10,dur=.42,len=1.60,duty=.24,lift=.13,seq=dict(rl=0,rr=.10,fl=.48,fr=.60),ua=(22,30)),head=.5),
cat=dict(walk=dict(n=16,dur=.60,len=.27,duty=.63,lift=.025,drop=.06,c=dict(f=.012),seq=dict(rl=0,fl=.23,rr=.5,fr=.73),ua=(8,16)),head=.4))
def feetof(q,w,p,c=None):
    F={};U={}; span=w["len"]*w["duty"]
    for k,o in w["seq"].items(): fr=k[0]=="f"; J=q.J[k]; cc=w.get("c",{}).get(k[0],0); x,y,f,m,u=foot(p-o+1,w["duty"],span,w["lift"],cc,w.get("off",32),fold=w.get("fold",78 if fr else 62)); F[k]=(x,y,f); U[k]=m*w["ua"][0 if fr else 1]+(sn(np.pi*u)*(10 if fr else 14) if u>0 else 0)
    return F,U
def mk(id,q):
    c=C[id]; w=c["walk"]; H=q.H; hd=c["head"]; clips=[]; hang=id in("cow","camel","dog1"); q.sway=X if hang else Y; mid=q.sp[1]
    def walk(p):
        F,U=feetof(q,w,p); b=H*.010*cs(2*tau*(p-.08))-H*w.get("drop",.034); rt=about(mid,rot(X,1.6*sn(tau*(p-.1))*D2R)@rot(Z,.9*sn(2*tau*(p-.2))*D2R),(0,b,0)); nod=sn(2*tau*(p-.12)); t=sn(tau*p)
        ng=dict(cow=(-7,-5,-2),camel=(0,0,0),goat=(-3,-2,0),dog1=(-7,-6,6),dog2=(-6,-4,4),cat=(-8,-4,10))[id]; am=dict(cow=2.2,camel=3.2,goat=2.2,dog1=1.6,dog2=1.6,cat=.8)[id]
        tl=dict(cow=((0,5*t),(0,8*sn(tau*(p-.15)))),camel=((-4,7*t),(0,9*sn(tau*(p-.15)))),goat=((14,9*t),(8,10*t)),dog1=((-14,8*t),(-8,10*sn(tau*(p-.15)))),dog2=((-12+2*nod,10*t),(-8,14*sn(tau*(p-.15)))),cat=((-34,7*t),(-26,14*sn(tau*(p-.2)))))[id]
        return dict(root=rt,byaw=3.0*sn(tau*(p+.05)),neck=(ng[0]+am*nod,ng[1]+am*.6*sn(2*tau*(p-.2)),ng[2]-am*1.3*nod),nyaw=(-1.5*t,-1*t,0),tail=tl,ears=((2*nod,0),(2*nod,0)),feet=F,up=U)
    clips.append(("walk",w["n"],w["dur"],w["len"],walk))
    def idle(p):
        s=sn(tau*p); s2=sn(2*tau*p); look=sn(tau*p)*.8+.2*sn(2*tau*p+1); br=(1+s2)/2; am=dict(cow=(12,4),camel=(16,5),goat=(20,6),dog1=(18,4),dog2=(16,4),cat=(18,5))[id]
        fl=lambda c0:np.exp(-((((p-c0+.5)%1)-.5)/.085)**2)
        rt=about(mid,rot(X,.8*s*D2R),(H*.008*s,-H*.012+H*.004*br,H*.010*s)); 
        tl=dict(cow=((0,16*s),(0,26*sn(tau*p-1.1))),camel=((0,12*s),(0,20*sn(tau*p-1.))),goat=((22+6*s2,22*s2),(14,24*s2)),dog1=((-6+3*s,14*s2),(0,18*sn(2*tau*p-.9))),dog2=((4,24*s2),(8,26*sn(2*tau*p-.9))),cat=((-6,12*s),(-8,32*sn(tau*p-1.2))))[id]
        return dict(root=rt,neck=(am[1]*sn(tau*p+.6)*.6,am[1]*.6*s,-am[1]*sn(tau*p+.4)),nyaw=(am[0]*.35*look,am[0]*.45*look,am[0]*.6*look),nroll=3*s,tail=tl,ears=((24*fl(.25)+4*s,18*fl(.25)),(24*fl(.6)+22*fl(.75)*0-4*s,18*fl(.6))),feet={},up={})
    clips.append(("idle",10,dict(cow=4.,camel=4.6,goat=3.2,dog1=3.2,dog2=2.4,cat=4.)[id],None,idle))
    if "run" in c:
        r=c["run"]
        def run(p):
            F,U=feetof(q,dict(r,off=40,c=dict(f=.0*H,r=-.02*H),fold=95),p); g=cs(tau*(p-.30)); y=H*(.03+.075*cs(2*tau*(p-.02)*1)*0+.07*cs(tau*2*(p-.40))*.6); fl=cs(tau*(p-.33))   # fl>0: gathered under the body, <0 stretched
            rt=about(mid,rot(Z,(5.5*sn(tau*(p-.10)))*D2R),(0,y-H*.06,0)); b=-9*cs(tau*(p-.86))
            return dict(root=rt,bend=b,neck=(-16-5*sn(tau*(p-.1)),-10,14+3*sn(tau*(p-.1))),tail=((38 if hang else 6)+9*sn(tau*p),0),ears=((-6,-24),(-6,-24)),feet=F,up=U) if False else dict(root=rt,bend=b,neck=(-16-5*sn(tau*(p-.1)),-10,14+3*sn(tau*(p-.1))),tail=((-30 if hang else 2+8*sn(tau*p),4*sn(tau*p)),(-10 if hang else 10*sn(tau*p-1),0)),ears=((-4,-20),(-4,-20)),feet=F,up=U)
        clips.append(("run",r["n"],r["dur"],r["len"],run))
    if id in("cow","goat"):
        nose=q.nk[3]
        def eatk(k,p):
            s=sn(tau*p); s2=sn(2*tau*p); dp=min(4.5,max(0,k-1)*20); k=min(k,1)
            rt=about(q.J["rl"][0]*[1,1,0],rot(Z,-(3+dp)*D2R),(0,-H*.01,0)); return dict(root=rt,neck=(-60*k,-38*k,(26 if id=="cow" else 42)*k+2.5*s2),nyaw=(5*s,4*s,3*s),nroll=2*s,tail=((0,14*s),(0,24*sn(tau*p-1))) if id=="cow" else ((16,18*s2),(8,20*s2)),ears=((10*max(0,s),12*max(0,s)),(10*max(0,-s),12*max(0,-s))),feet=dict(fl=(.10*H,0,0),fr=(-.09*H,0,0)),up=dict(fl=8,fr=-6))
        lo,hi=.2,1.55
        for _ in range(24):
            k=(lo+hi)/2; M=q.pose(**eatk(k,0)); y=min(ap(M[IDX["head"]],nose)[1],ap(M[IDX["head"]],nose+[0,-.05*H,0])[1]); lo,hi=(k,hi) if y>.035*H else (lo,k)
        print("  eat k",round(k,3)); clips.append(("eat",10,3.0 if id=="cow" else 2.2,None,lambda p:eatk(k,p)))
    if id in("dog2","cat"):
        th=40 if id=="dog2" else 29; S=q.J["fl"][0]*[1,1,0]; hipy=None
        def sit(p):
            s=sn(tau*p); s2=sn(2*tau*p); rt=about(S,rot(Z,(th+.5*s2)*D2R),(-.02*H,-.03*H,0)); hip=ap(rt,q.J["rl"][0]); l2=np.linalg.norm(q.J["rl"][3][:2]-q.J["rl"][2][:2]); w0=10
            t1=(-26,6*s) if id=="dog2" else (18,8*s); t2=(4,16*s) if id=="dog2" else (6,30*sn(tau*p-.8))
            return dict(root=rt,neck=(-12,-8,-14+3*s),nyaw=(6*s,7*s,9*s),nroll=4*s,tail=((0,0),(0,0)),_t=(t1,t2),ears=((14*max(0,s2),0),(14*max(0,-s2),0)),feet=dict(fl=(-.03*H,0,0),fr=(.02*H,0,0)) if id=='dog2' else dict(fl=(-.10*H,0,0),fr=(-.05*H,0,0)),up=dict(fl=-14,fr=-10),sit=dict(x=hip[0]+(.02 if id=='dog2' else -.10)*H,y=.075*H,a=-7)|{"hip":hip})
        def sit2(p):
            d=sit(p); t1,t2=d.pop("_t"); d["sit"].pop("hip"); lim=(.05 if id=='dog2' else .085)*H
            # lay the tail on the ground
            best=min(((abs(ap(M[IDX["tail1"]],q.tl[1])[1]-lim*1.6)+abs(ap(M[IDX["tail2"]],q.tl[2])[1]-lim),a,b) for a in range(-80,81,10) for b in range(-60,61,15) for M in [q.pose(**{**d,"tail":((a,0),(b,0))})])) if not hasattr(q,"tb") else None
            if best: q.tb=best[1:]; print("  tail on ground",best)
            d["tail"]=((q.tb[0],t1[1]*2),(q.tb[1],t2[1])); q.sway,k=Y,q.sway; r=q.pose(**d); q.sway=k; return r
        clips.append(("sit",10,3.4,None,sit2))
    return clips
def skin(M,W,v,n):
    B=np.einsum("vb,bij->vij",W,M[:,:3,:]); p=np.einsum("vij,vj->vi",B[:,:,:3],v)+B[:,:,3]; m=np.einsum("vij,vj->vi",B[:,:,:3],n); return p,m/(np.linalg.norm(m,axis=1,keepdims=True)+1e-9)
def vnorm(p,f):
    N=np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]]); r=np.zeros_like(p)
    for k in range(3): np.add.at(r,f[:,k],N)
    return r/(np.linalg.norm(r,axis=1,keepdims=True)+1e-12)
def grade(id,col,pp,alt=None):
    l=col.mean(1,keepdims=True); 
    if id=="cow":
        if alt: g=np.clip(l*1.25,0,1)**.62; return (g*.85+.03)*np.array([.70,.49,.35])      # Rathi / Sahiwal brown
        g=np.clip(l*1.35,0,1)**.60; return (g*.85+np.clip(col*1.3,0,1)**.6*.15)*np.array([.90,.88,.845])
    if id=="goat":
        if alt: g=np.clip(l*1.5,0,1)**.9; h=sn(pp[:,0]*9+1.7)+sn(pp[:,1]*11+pp[:,2]*7)+.8*sn(pp[:,0]*17-pp[:,1]*9+pp[:,2]*13); m=smooth((h-.25)*3)[:,None]; return g*.42*np.array([1,.95,.9])*(1-m)+np.clip(g*1.7+.12,0,.92)*np.array([1,.97,.92])*m
        return np.clip(col*1.12,0,1)
    if id=="dog1":
        if alt: h=sn(pp[:,0]*13+.6)+sn(pp[:,1]*15+pp[:,2]*12+1)+.8*sn(pp[:,0]*23-pp[:,1]*13+pp[:,2]*17); m=smooth((h-.1)*3)[:,None]; return np.clip(l*.42,0,1)*np.array([1,.93,.88])*(1-m)+np.clip(l*1.25+.18,0,.9)*np.array([1,.97,.92])*m
        return col
    if id=="dog2":
        if alt: m=smooth((l-.05)/.16); return np.array([.33,.185,.115])*(1-m)+np.clip(col*1.7+.10,0,.85)*m      # red-brown
        return np.clip(col,0,1)**.85*1.12+.035
    if id=="cat":
        if alt: return np.clip(l*1.0,0,1)*np.array([.92,.90,.86])
        return col
    return col
def atlas(d,id,alt,q=80):
    S=512; Z=tuple(d["Z"]); c=grade(id,d["col"],d["pp"],alt); f=(.42+.58*np.clip(d["oc"]*1.15,0,1))*np.clip(1+.55*d["rel"],.6,1.35); c=np.clip(c*f[:,None],0,1); t=np.zeros((S,S,3)); t[Z]=c; m=np.zeros((S,S),bool); m[Z]=True
    i=distance_transform_edt(~m,return_distances=False,return_indices=True); t=t[i[0],i[1]]; b=io.BytesIO(); Image.fromarray((t*255+.5).astype(np.uint8)).save(b,"WEBP",quality=q,method=6)
    Image.fromarray((t*255+.5).astype(np.uint8)).save(f"{A}/work/{id}{'_alt' if alt else ''}.png"); return b.getvalue()
def far(pos,nrm,uv,ix,target):
    p=f"{A}/work/_far"; np.concatenate([pos.astype("<f4").ravel(),nrm.astype("<f4").ravel(),uv.astype("<f4").ravel()]).tofile(p+".v"); ix.astype("<u4").tofile(p+".i"); r=subprocess.run(["node",os.path.join(GT,"an_far.mjs"),p,str(len(pos)),str(target*3)],capture_output=True,text=True,cwd=GT)
    if r.returncode: raise SystemExit(r.stderr)
    return np.fromfile(p+".o","<u4").reshape(-1,3),r.stdout.strip()
def write(id,PP,NN,uv,ix,fx,tex,alt,h,clips,credit):
    P=np.stack(PP); n=P.shape[1]; lo=P.min((0,1)); sz=P.max((0,1))-lo; e=lambda a:base64.b64encode(a.tobytes()).decode()
    o=dict(n=n,nf=len(P),box=[round(float(x),5) for x in np.r_[lo,sz]],h=round(float(h),3),clips=clips,credit=credit); lo=np.array(o["box"][:3]); sz=np.array(o["box"][3:])+1e-9
    o.update(pos=e(np.clip(np.round((P-lo)/sz*65535),0,65535).astype("<u2")),nrm=e(np.round(np.stack(NN)*127).astype(np.int8)),uv=e(np.clip(np.round(uv*65535),0,65535).astype("<u2")),idx=e(ix.astype("<u2")),far=e(fx.astype("<u2")),tex="data:image/webp;base64,"+base64.b64encode(tex).decode())
    if alt: o["tex2"]="data:image/webp;base64,"+base64.b64encode(alt).decode()
    s=f'(window.MOVERS = window.MOVERS || {{}})["{id}"] = '+json.dumps(o,separators=(",",":"))+";\n"; open(f"{A}/out/{id}.js","w").write(s); print(id,"verts",n,"tris",len(ix),"far",len(fx),"frames",len(P),"tex",len(tex)//1024,"KB file",len(s)//1024,"KB",{k:(v["f"],v["n"]) for k,v in clips.items()})
CR=dict(cow="Boi Zebu / bull Zebu by plinioranhel, CC BY 4.0",camel="camel by omarme37, CC BY 4.0",goat="Goat by hendrikReyneke, CC BY 4.0",dog1="Dingo Walk Final by BeThere, CC BY 4.0",dog2="Rora - Dobermann by Tessa Cowan 3D, CC BY 4.0",cat="3d modelling my cat: Fripouille by guillaume bolis, CC BY 4.0",pigeon="pigeon - 3dModel - Free by velvel, CC BY 4.0")
def main(id):
    d=dict(np.load(f"{A}/work/{id}.npz")); q=Q(d); v,vm,ix,W,vn=d["v"],d["vm"],d["ix"],d["W"],d["vn"]; bad=np.linalg.norm(vn,axis=1)<.5; vn[bad]=vnorm(v,d['f'])[bad]; bad=np.linalg.norm(vn,axis=1)<.5; vn[bad]=[-.6,.3,.74]; print('  bad normals',bad.sum()); PP=[];NN=[];cl={}
    for nm,n,dur,ln,fn in mk(id,q):
        cl[nm]=dict(f=len(PP),n=n,dur=dur,**({"len":ln} if ln else {})); q.miss=0
        for i in range(n):
            a=fn(i/n); M=a if isinstance(a,np.ndarray) else q.pose(**a); p,m=skin(M,W,v,vn); p[:,1]=np.maximum(p[:,1],0); PP.append(p[vm]); NN.append(m[vm])
        if q.miss: print("  unreachable feet in",nm,q.miss)
    if id=="dog1":
        import load as L,prep; from scipy.spatial import cKDTree
        g,P0,F0,U0,M0,m4=L.load("dingo2"); s=float(d["m4"][4]); X0,Y0,_,fi,w=prep.samples(P0,F0,U0,M0,g,300000); T=cKDTree(np.c_[X0,Y0*.05]); _,k=T.query(np.c_[v/s,vn*.05]); f0=F0[fi[k]]; b=w[k]; off=(v/s-X0[k]); cl["lie"]=dict(f=len(PP),n=10,dur=5.0); base=None
        for i in range(10):
            t=2.6+2.2*(1-np.cos(tau*i/10))/2; g,P1,*_=L.load("dingo2",0,t,m4); p=np.einsum("nk,nkd->nd",b,P1[f0])*s*[-1,1,-1]
            if base is None: base=np.array([(p[:,0].min()+p[:,0].max())/2,np.percentile(p[:,1],1.5),(p[:,2].min()+p[:,2].max())/2])
            p=p-base; p[:,1]=np.maximum(p[:,1],0); m=vnorm(p,d["f"]); z=np.linalg.norm(m,axis=1)<.5; m[z]=(vn*[1,1,1])[z]; PP.append(p[vm]); NN.append(m[vm])
    v0=v[vm]; fx,msg=far(v0,vn[vm],d["uv"],ix,460); print("  far:",msg); write(id,PP,NN,d["uv"],ix,fx,atlas(d,id,False),atlas(d,id,True) if id!="camel" else None,v[:,1].max(),cl,CR[id])
if __name__=="__main__":
    for i in sys.argv[1:]: main(i)

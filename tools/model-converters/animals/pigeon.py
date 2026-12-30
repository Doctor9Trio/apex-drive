import sys,os,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import build2 as B; from anim import *; from load import *; import build1 as B1; from charts import charts; import fast_simplification as fs
from scipy.spatial import cKDTree; from PIL import ImageDraw; from scipy.ndimage import distance_transform_edt; import io
g,P,F,U,M,m4=load("pig1"); K=1.13; P=P*K; X,Y,C,fi,w=samples(P,F,U,M,g,500000); ao=B1.visible(X,Y,40,200); sm=ao>.05; X,Y,C,ao=X[sm],Y[sm],C[sm],ao[sm]
e=1e-6; a,inv=welded(P,F,e); V=P[a]; FF=inv[F]; FF=FF[(FF[:,0]!=FF[:,1])&(FF[:,1]!=FF[:,2])&(FF[:,0]!=FF[:,2])]; W=B1.Warp([.105*K,.21*K,0],.045*K,1.7); t=460
for _ in range(8):
    v,f=fs.simplify(W.go(V).astype(np.float32),FF.astype(np.int32),target_count=t,agg=3); v=W.back(v.astype(float)); _,vi=welded(v,f,e); a=np.unique(vi,return_index=True)[1]; v=v[a]; f=vi[f]; f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])]; u=np.unique(f); mp=np.full(len(v),-1); mp[u]=np.arange(len(u)); v=v[u]; f=mp[f]
    vm,ix,uv,cc,sc=charts(v,f,np.zeros(len(f),int),v[f][:,:,1].max(1)<.022*K,256,np.array([1,1,.25,.25,.4,.3])); print(t,len(f),len(v),len(vm),cc)
    if len(vm)<=300: break
    t=int(t*.95)
N=B.vnorm(v,f); T6=cKDTree(np.c_[X,Y*.03]); d,q=T6.query(np.c_[v,N*.03],k=10); hn=Y[q].mean(1); hn/=np.linalg.norm(hn,axis=1,keepdims=True)+1e-9; vn=np.where(((hn*N).sum(1)>.4)[:,None],hn,N)
# picture: body charts in the upper 256 x 256, wing below
S=256; H2=336; pos=np.zeros((S,S,3)); nor=np.zeros((S,S,3)); mask=np.zeros((S,S),bool); up=uv*S
for (i,j,k) in ix:
    q=up[[i,j,k]]; lo=np.floor(q.min(0)-1).astype(int).clip(0,S-1); hi=np.ceil(q.max(0)+1).astype(int).clip(0,S-1); gx,gy=np.meshgrid(np.arange(lo[0],hi[0]+1),np.arange(lo[1],hi[1]+1)); d1,d2=q[1]-q[0],q[2]-q[0]; dt=d1[0]*d2[1]-d1[1]*d2[0]
    if abs(dt)<1e-9: continue
    rx,ry=gx+.5-q[0,0],gy+.5-q[0,1]; l1=(rx*d2[1]-ry*d2[0])/dt; l2=(d1[0]*ry-d1[1]*rx)/dt; l0=1-l1-l2; n0=np.minimum(np.minimum(l0,l1),l2); ok=(n0>-.02)|((n0>-.3)&~mask[gy,gx]); b=np.stack([l0[ok],l1[ok],l2[ok]],1); y,x=gy[ok],gx[ok]; pos[y,x]=b@v[vm[[i,j,k]]]; nor[y,x]=b@vn[vm[[i,j,k]]]; mask[y,x]=True
Z=mask.nonzero(); d,q=T6.query(np.c_[pos[Z],nor[Z]*.03],k=5); col=C[q].mean(1); o=ao[q].mean(1); l=col.mean(1,keepdims=True); feet=col[:,0]>col[:,1]*1.6; col=np.where(feet[:,None],col*[.85,.62,.6]+[0,.06,.06],np.clip(col*1.45,0,1)**.92); col*=(.5+.5*np.clip(o*1.1,0,1))[:,None]
im=np.zeros((H2,S,3)); im[Z]=np.clip(col,0,1); mk=np.zeros((H2,S),bool); mk[Z]=True; i=distance_transform_edt(~mk,return_distances=False,return_indices=True); im=im[i[0],i[1]]; I=Image.fromarray((im*255).astype(np.uint8)); D=ImageDraw.Draw(I)
X,Y,Z=(1,0,0),(0,1,0),(0,0,1)
# wing: u = along the span (root to tip), v = front edge to rear edge
x0,y0,WW,HH=2,262,252,72; D.rectangle([0,258,S,H2],fill=(150,156,166)); r=np.random.default_rng(3)
D.rectangle([x0,y0,x0+WW,y0+HH*.35],fill=(158,164,173))
for k in range(26):
    xx=x0+k*WW/26; tip=k/26; c=int(168-(70*max(0,tip-.45)/.55)); D.polygon([(xx,y0+HH*.33),(xx+WW/26+1,y0+HH*.33),(xx+WW/26+1+4*tip,y0+HH+2),(xx+4*tip,y0+HH+2)],fill=(c,c+4,c+11)); D.line([(xx,y0+HH*.33),(xx+4*tip,y0+HH)],fill=(c-38,c-34,c-26))
D.polygon([(x0+4,y0+HH*.48),(x0+WW*.42,y0+HH*.42),(x0+WW*.42,y0+HH*.54),(x0+4,y0+HH*.62)],fill=(96,100,111)); D.polygon([(x0+4,y0+HH*.76),(x0+WW*.55,y0+HH*.70),(x0+WW*.55,y0+HH*.86),(x0+4,y0+HH*.92)],fill=(84,88,99)); D.polygon([(x0+WW*.72,y0),(x0+WW,y0),(x0+WW,y0+HH),(x0+WW*.66,y0+HH)],fill=(84,87,97))
for k in range(8): D.line([(x0+WW*.72+k*9,y0),(x0+WW*.69+k*9,y0+HH)],fill=(60,62,70))
D.rectangle([0,H2-4,8,H2],fill=(150,156,166)); bio=io.BytesIO(); I.save(bio,"WEBP",quality=84,method=6); I.save(A+"/work/pigeon.png"); uvb=uv*[1,S/H2]
# wing plate: 5 stations on the span, 2 on the chord; front/rear outline (x) at each
st=np.array([0,.30,.58,.82,1.]); xf=np.array([.045,.058,.050,.022,-.028]); xr=np.array([-.062,-.060,-.066,-.066,-.050]); span=.30; nw=5
wv=[];wf=[];wuv=[];side=[]
for sd in(-1,1):
    for face in(1,-1):
        b0=len(wv)
        for k in range(nw):
            for j,xx in enumerate((xf[k],xr[k])): wv.append((k,j,sd,face)); wuv.append([(x0+3+st[k]*(WW-6))/S,(y0+2+(.02 if j==0 else 1)*(HH-4))/H2])
        for k in range(nw-1):
            q=[b0+2*k,b0+2*k+1,b0+2*k+2,b0+2*k+3]; T=[[q[0],q[1],q[2]],[q[1],q[3],q[2]]]
            if sd*face<0: T=[t[::-1] for t in T]
            wf+=T
wf=np.array(wf)
nb=len(vm); IX=np.r_[ix,wf[:,::1]+nb]; UV=np.r_[uvb,np.array(wuv)]
J=dict(hip=np.array([.012,.058])*K,ank=np.array([.022,.018])*K,n0=np.array([.075,.135,0])*K,n1=np.array([.095,.195,0])*K,c=np.array([0,.11,0])*K)
ss=lambda x:np.clip(x,0,1)**2*(3-2*np.clip(x,0,1)); d=J["n1"]-J["n0"]; s_=((v-J["n0"])@d)/(d@d); wn=ss((s_+.25)/.9); wh=ss((s_-.75)/.6); fw=ss((.026*K-v[:,1])/(.012*K)); lw=ss((.044*K-v[:,1])/(.016*K))*(np.abs(v[:,2])>.004)*(v[:,0]>-.03*K)*(v[:,0]<.10*K); lw=np.maximum(lw,fw); sd=np.sign(v[:,2])
W=np.zeros((len(v),7)); front=v[:,1]>.1*K; wn*=front; wh*=front; W[:,2]=wh; W[:,1]=wn*(1-wh); W[:,0]=1-W[:,1]-W[:,2]
for k,zz in((0,-1),(1,1)): q=sd==zz; W[q,3+2*k]=(lw*(1-fw))[q]; W[q,4+2*k]=fw[q]; W[q,0]=(W[:,0]*(1-lw))[q]
W/=W.sum(1,keepdims=True)
def frame(root,neck,head,hx=0,hy=0,legs=((0,0),(0,0)),fly=None):
    Ms=[root,None,None]; Ms[1]=root@about(J["n0"],rot(Z,neck*D2R),(hx*.5,hy*.5,0)); Ms[2]=root@about(J["n0"],rot(Z,neck*D2R),(hx,hy,0))@about(J["n1"],rot(Z,head*D2R))
    for x,y in legs:
        h=ap(root,[*J["hip"],0])[:2]
        if fly is None: an=J["ank"]+[x,y]; Ms+=[bone2d(np.r_[J["hip"],0],np.r_[J["ank"],0],np.r_[h,0],np.r_[an,0]),about([*J["ank"],0],rot(Z,-np.arcsin(min(.5,max(0,y)/.075))),(x,y,0))]
        else: L=about([*J["hip"],0],rot(Z,-70*D2R),(0,.012,0)); Ms+=[root@L,root@L@about([*J["ank"],0],rot(Z,-60*D2R))]
    p,n=B.skin(np.stack(Ms),W,v,vn); wp=[];wn=[]
    if fly is None: p[:,1]=np.maximum(p[:,1],0); wp=np.repeat(ap(root,J["c"])[None],len(wv),0); wn=np.repeat([[0,1.,0]],len(wv),0)
    else:
        ph=fly; a0=(12+46*np.cos(tau*ph)); lag=[(a0*1.,0),(12+44*np.cos(tau*ph-.35),0),(8+44*np.cos(tau*ph-.8),0),(4+42*np.cos(tau*ph-1.2),0)]; fold=.80+.20*np.cos(tau*(ph-.12)); up=np.sin(tau*ph) # shorter on the way up
        y,z=0.,0.; pts=[(0,0)]
        for k in range(4): L=(st[k+1]-st[k])*span*(1 if k<1 else fold); y+=np.sin(lag[k][0]*D2R)*L; z+=np.cos(lag[k][0]*D2R)*L; pts.append((y,z))
        sh=ap(root,np.array([.030,.163,0])*K); g0=[]
        for (k,j,s1,fc) in wv: yy,zz=pts[k]; xx=(xf if j==0 else xr)[k]; tw=-.10*up*st[k]*(.5 if j==0 else -.5)*.5; g0.append([sh[0]+xx,sh[1]+yy+tw+fc*.0012+(.010 if j==0 else 0)*(1-st[k]),s1*(.026+zz)])
        wp=np.array(g0); wn=np.zeros_like(wp); NN=B.vnorm(wp,wf); wn=NN
    return np.r_[p[vm],wp],np.r_[n[vm],wn]
PP=[];NN=[];cl={}
def clip(nm,n,dur,fn,ln=None):
    cl[nm]=dict(f=len(PP),n=n,dur=dur,**({"len":ln} if ln else {}))
    for i in range(n): p,q=fn(i/n); PP.append(p); NN.append(q)
I4=np.eye(4)
def walk(p):
    L=.115; du=.62; f=[]
    for o in(0,.5): x,y,_,_,_=foot(p-o+1,du,L*du,.026,0,0); f.append((x,y))
    # the head stays still over the ground, then jerks forward: twice a cycle
    q=(2*p)%1; v0=L/2; hx=(v0*(.5-q/.7) if q<.7 else v0*(-.5+(q-.7)/.3))*.62; return frame(about(J["c"],rot(X,3*np.sin(tau*p)*D2R)@rot(Z,1.5*np.sin(2*tau*p)*D2R),(0,.002*np.cos(2*tau*p),0)),-6,6,hx,0,f)
def idle(p):
    s=np.sin(tau*p); t=np.tanh(3*np.sin(tau*p+.5)); r=about(J["c"],rot(Z,-1.5*(1+s)*D2R)); M=frame(r,6*t,-8*t+3*s,.004*t,.004*np.sin(2*tau*p)); return M
def peck(p):
    k=np.interp(p,[0,.2,.32,.42,.52,.62,.8,1],[.55,1,.72,1,.7,1,.6,.55]); return frame(about(np.array([.01,.07,0])*K,rot(Z,-46*k*D2R)),-66*k,26*k,.012*k,0)
def fly(p): return frame(about(J["c"],rot(Z,-33*D2R),(0,-.012*np.cos(tau*(p-.05)),0)),2,16,.006,-.004,fly=p)
clip("walk",16,.42,walk,.115); clip("idle",10,2.6,idle); clip("eat",12,1.6,peck); clip("fly",10,.2,fly)
v0=np.r_[v[vm],PP[cl["fly"]["f"]][nb:]]; n0=np.r_[vn[vm],NN[cl["fly"]["f"]][nb:]]; fx,msg=B.far(v[vm],vn[vm],uvb,ix,110); print(msg); FX=np.r_[fx,wf+nb]; print("lowest",[round(float(PP[c["f"]][:,1].min()),4) for c in cl.values()],"peck low",min(p[:nb,1].min() for p in PP[26:38]))
B.write("pigeon",PP,NN,UV,IX,FX,bio.getvalue(),None,v[:,1].max(),cl,B.CR["pigeon"])

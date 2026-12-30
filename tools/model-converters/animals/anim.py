import numpy as np,json
from rig import BONES,IDX
tau=2*np.pi; D2R=np.pi/180
def rot(axis,a):
    x,y,z=np.array(axis,float)/np.linalg.norm(axis); c,s=np.cos(a),np.sin(a); C=1-c; return np.array([[c+x*x*C,x*y*C-z*s,x*z*C+y*s],[y*x*C+z*s,c+y*y*C,y*z*C-x*s],[z*x*C-y*s,z*y*C+x*s,c+z*z*C]])
Z,Y,X=(0,0,1),(0,1,0),(1,0,0)
def about(p,R,t=(0,0,0)): M=np.eye(4); M[:3,:3]=R; p=np.asarray(p,float); M[:3,3]=p-R@p+np.asarray(t,float); return M
def ap(M,p): return M[:3,:3]@np.asarray(p,float)+M[:3,3]
def bone2d(a,b,a2,b2):
    t=np.arctan2(b2[1]-a2[1],b2[0]-a2[0])-np.arctan2(b[1]-a[1],b[0]-a[0]); R=rot(Z,t); M=np.eye(4); M[:3,:3]=R; M[:3,3]=np.asarray(a2)-R@a; return M
def two(A,B,l1,l2,sg):
    d=B[:2]-A[:2]; n=np.linalg.norm(d); n2=np.clip(n,abs(l1-l2)+1e-6,(l1+l2)*.99995); c=(l1*l1+n2*n2-l2*l2)/(2*l1*n2); h=l1*np.sqrt(max(0,1-c*c)); u=d/n; p=A[:2]+u*l1*c+sg*h*np.array([-u[1],u[0]]); return p
class Q:
    def __init__(s,d):
        s.r=json.loads(str(d["rig"])); s.J={k:np.array(v) for k,v in json.loads(str(d["J"])).items()}; z=lambda k:[np.array([p[0],p[1],0 if len(p)<3 else p[2]]) for p in s.r[k]]; s.sp,s.nk,s.tl,s.er=z("spine"),z("neck"),z("tail"),z("ears"); s.H=np.mean([s.J[k][0][1] for k in s.J]); s.miss=0
    def pose(s,root=np.eye(4),bend=0,byaw=0,neck=(0,0,0),nyaw=(0,0,0),nroll=0,tail=((0,0),(0,0)),ears=((0,0),(0,0)),feet=None,up=None,sit=None):
        """root: 4x4 of the trunk; bend/byaw: spine; neck: pitch of 3 parts (deg, + up); feet: leg -> (toe x offset, toe height, foot pitch deg); up: leg -> swing of the upper bone (deg)"""
        M={}; c=s.sp[1]; M["chest"]=root@about(c,rot(Z,bend/2*D2R)@rot(Y,byaw/2*D2R)); M["pelvis"]=root@about(c,rot(Z,-bend/2*D2R)@rot(Y,-byaw/2*D2R)); P=M["chest"]
        for i,b in enumerate(("neck1","neck2","head")): P=P@about(s.nk[i],rot(Y,nyaw[i]*D2R)@rot(Z,neck[i]*D2R)@rot(X,(nroll if i==2 else 0)*D2R)); M[b]=P
        T=M["pelvis"]
        for i,b in enumerate(("tail1","tail2")): T=T@about(s.tl[i],rot(s.sway,tail[i][1]*D2R)@rot(Z,tail[i][0]*D2R)); M[b]=T
        for i,b in enumerate(("earL","earR")): sg=-1 if i==0 else 1; e=s.er[0]*[1,1,sg]; M[b]=M["head"]@about(e,rot(X,-sg*ears[i][0]*D2R)@rot(Y,sg*ears[i][1]*D2R))
        for k,J in s.J.items():
            B=M["chest"] if k[0]=="f" else M["pelvis"]; j0=ap(B,J[0]); fx,fy,fp=(feet or {}).get(k,(0,0,0)); a=(up or {}).get(k,0)*D2R; l=[np.linalg.norm(J[i+1][:2]-J[i][:2]) for i in range(4)]; dz=j0[2]-J[0][2]; sg=1 if k[0]=="f" else -1
            if sit and k[0]=="r":
                j2=np.array([sit["x"],sit["y"],J[2][2]]); j3=j2+[l[2]*np.cos(sit["a"]*D2R),l[2]*np.sin(sit["a"]*D2R),J[3][2]-J[2][2]]; dd=J[4]-J[3]; j4=np.array([j3[0]+l[3]*.98,max(.0,J[4][1]),J[4][2]]); p=two(j0,j2,l[0],l[1],1); j1=np.array([p[0],p[1],J[1][2]+dz*.5])
            else:
                j4=J[4]+[fx,fy,0]; R=rot(Z,fp*D2R); j3=j4+R@(J[3]-J[4]); ba=np.arctan2(*(J[1]-J[0])[[1,0]]); br=np.arctan2(B[1,0],B[0,0])*.5
                for q in range(0,70):
                    hit=False
                    for sgn in((1,-1) if q else (1,)):
                        t=ba+br+a+sgn*q*1.5*D2R; e=j0[:2]+l[0]*np.array([np.cos(t),np.sin(t)]); n=np.linalg.norm(j3[:2]-e)
                        if abs(l[1]-l[2])*1.02+1e-6<n<(l[1]+l[2])*.9985: hit=True;break
                    if hit: break
                if not hit: s.miss+=1
                j1=np.array([e[0],e[1],J[1][2]+dz*.6]); p=two(j1,j3,l[1],l[2],sg); j2=np.array([p[0],p[1],J[2][2]+dz*.3])
            js=[j0,j1,j2,j3,j4]
            for i in range(4): M[k+str(i)]=bone2d(J[i],J[i+1],js[i],js[i+1])
        return np.stack([M[b] for b in BONES])
def smooth(x): x=np.clip(x,0,1); return x*x*(3-2*x)
def foot(ph,duty,span,lift,c,off,land=6,fold=70,rise=.72):
    """ph 0 = touch-down. returns toe x, y, pitch, upper swing measure (-1..1 back..front), swing u"""
    ph%=1
    if ph<duty: s=ph/duty; return c+span*(.5-s),0.,-off*smooth((s-rise)/(1-rise)),1-2*s,0
    u=(ph-duty)/(1-duty); v=-span/duty*(1-duty); h00,h10,h01,h11=2*u**3-3*u*u+1,u**3-2*u*u+u,-2*u**3+3*u*u,u**3-u*u; x=-span/2*h00+v*h10+span/2*h01+v*h11
    y=lift*np.sin(np.pi*min(1,u**.85))**1.15; f=np.interp(u,[0,.12,.32,.6,.85,1],[-off,-fold*.95,-fold,-fold*.35,land,0]); return c+x,y,f,x/(span/2),u

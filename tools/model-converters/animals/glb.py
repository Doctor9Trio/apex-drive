import json,struct,io,numpy as np
from PIL import Image
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}; NC=dict(SCALAR=1,VEC2=2,VEC3=3,VEC4=4,MAT4=16)
class GLB:
    def __init__(s,p):
        b=open(p,"rb").read(); n=struct.unpack("<I",b[12:16])[0]; s.j=json.loads(b[20:20+n]); s.b=b[28+n:]
        s.nodes=s.j["nodes"]; s.par={c:i for i,x in enumerate(s.nodes) for c in x.get("children",[])}
    def acc(s,i):
        a=s.j["accessors"][i]; v=s.j["bufferViews"][a["bufferView"]]; t=CT[a["componentType"]]; c=NC[a["type"]]; o=v.get("byteOffset",0)+a.get("byteOffset",0); sz=np.dtype(t).itemsize*c; st=v.get("byteStride",sz) or sz
        r=np.frombuffer(s.b,np.uint8,count=st*(a["count"]-1)+sz,offset=o); r=np.lib.stride_tricks.as_strided(r,(a["count"],sz),(st,1)).copy().view(t).reshape(a["count"],c)
        if a.get("normalized"): r=r.astype(np.float32)/np.iinfo(t).max
        return r
    def img(s,i):
        m=s.j["images"][i]; v=s.j["bufferViews"][m["bufferView"]]; o=v.get("byteOffset",0); return Image.open(io.BytesIO(s.b[o:o+v["byteLength"]])).convert("RGBA")
    def trs(s,anim=None,t=0):
        T=[(np.array(n.get("translation",[0,0,0]),float),np.array(n.get("rotation",[0,0,0,1]),float),np.array(n.get("scale",[1,1,1]),float),n.get("matrix")) for n in s.nodes]; T=[list(x) for x in T]
        if anim is not None:
            A=s.j["animations"][anim]
            for c in A["channels"]:
                k={"translation":0,"rotation":1,"scale":2}.get(c["target"]["path"]); 
                if k is None: continue
                S=A["samplers"][c["sampler"]]; ti=s.acc(S["input"])[:,0]; v=s.acc(S["output"]).astype(float)
                if S.get("interpolation")=="CUBICSPLINE": v=v[1::3]
                q=np.clip(np.searchsorted(ti,t)-1,0,max(0,len(ti)-2)); u=0 if len(ti)<2 else np.clip((t-ti[q])/(ti[q+1]-ti[q]+1e-9),0,1); a=v[q]; d=v[min(q+1,len(v)-1)]
                if k==1 and a@d<0: d=-d
                r=a*(1-u)+d*u; T[c["target"]["node"]][k]=r/np.linalg.norm(r) if k==1 else r
        return T
    def world(s,anim=None,t=0):
        T=s.trs(anim,t); W={}
        def loc(x):
            if x[3]: return np.array(x[3],float).reshape(4,4).T
            a,b,c,w=x[1]; M=np.eye(4); M[:3,:3]=np.array([[1-2*(b*b+c*c),2*(a*b-c*w),2*(a*c+b*w)],[2*(a*b+c*w),1-2*(a*a+c*c),2*(b*c-a*w)],[2*(a*c-b*w),2*(b*c+a*w),1-2*(a*a+b*b)]])*x[2]; M[:3,3]=x[0]; return M
        def g(i):
            if i not in W: W[i]=(g(s.par[i])@loc(T[i])) if i in s.par else loc(T[i])
            return W[i]
        for i in range(len(s.nodes)): g(i)
        return W
    def mesh(s,anim=None,t=0,skip=()):
        """all triangles: positions, faces, uv, material index per vertex"""
        W=s.world(anim,t); P=[];F=[];U=[];M=[];n=0
        for i,x in enumerate(s.nodes):
            if "mesh" not in x: continue
            for p in s.j["meshes"][x["mesh"]]["primitives"]:
                if p.get("mode",4)!=4 or p.get("material",0) in skip: continue
                A=p["attributes"]; v=s.acc(A["POSITION"]).astype(float); h=np.c_[v,np.ones(len(v))]
                if "skin" in x and "JOINTS_0" in A:
                    K=s.j["skins"][x["skin"]]; B=s.acc(K["inverseBindMatrices"]).astype(float).reshape(-1,4,4).transpose(0,2,1); Q=np.stack([W[j]@B[k] for k,j in enumerate(K["joints"])]); J=s.acc(A["JOINTS_0"]).astype(int); w=s.acc(A["WEIGHTS_0"]).astype(float); w/=w.sum(1,keepdims=True); v=np.einsum("nk,nkab,nb->na",w,Q[J],h)[:,:3]
                else: v=(h@W[i].T)[:,:3]
                f=s.acc(p["indices"]).reshape(-1,3).astype(int) if "indices" in p else np.arange(len(v)).reshape(-1,3); u=s.acc(A["TEXCOORD_0"]).astype(float) if "TEXCOORD_0" in A else np.zeros((len(v),2))
                P.append(v);F.append(f+n);U.append(u);M.append(np.full(len(v),p.get("material",0)));n+=len(v)
        return np.concatenate(P),np.concatenate(F),np.concatenate(U),np.concatenate(M)
    def tex(s,m):
        """base colour picture (float, sRGB 0..1) of a material"""
        x=s.j["materials"][m]; r=x.get("pbrMetallicRoughness",{}); e=x.get("extensions",{}).get("KHR_materials_pbrSpecularGlossiness"); t=(e or {}).get("diffuseTexture") or r.get("baseColorTexture") or x.get("emissiveTexture"); f=(e or {}).get("diffuseFactor") or r.get("baseColorFactor") or [1,1,1,1]
        f=np.array(f[:3])**(1/2.2)
        if t is None: return np.ones((2,2,3))*f
        im=s.img(s.j["textures"][t["index"]]["source"]).convert("RGB")
        if max(im.size)>2048: im=im.resize((2048,2048*im.size[1]//im.size[0]),Image.LANCZOS)
        return np.asarray(im)/255.*f

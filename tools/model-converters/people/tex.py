import sys,os,numpy as np
from PIL import Image,ImageFilter
from scipy import ndimage as nd
D=os.path.dirname(os.path.abspath(__file__))+"/work/"  # the folder with the downloaded originals
S=1024; Y,X=np.mgrid[0:S,0:S]/S; rng=np.random.default_rng(3)
def L(n): return np.asarray(Image.open(D+"tex/"+n+".png").convert("RGB")).astype(np.float32)/255
lin=lambda a:np.clip(a,0,1)**2.2
srgb=lambda a:np.clip(a,0,1)**(1/2.2)
C=lambda *c:np.array(c,np.float32)/255
def hsv(a):
    mx=a.max(2);mn=a.min(2);d=mx-mn+1e-6;r,g,b=a[...,0],a[...,1],a[...,2]
    h=np.where(mx==r,((g-b)/d)%6,np.where(mx==g,(b-r)/d+2,(r-g)/d+4))*60
    return h,d/(mx+1e-6),mx
soft=lambda m,s=1.2:nd.gaussian_filter(m.astype(np.float32),s)[...,None]
def dye(a,m,col,k=1.0,base=None):            # keep the folds, change the colour
    l=lin(a).dot([.3,.59,.11]); b=base or np.median(l[m]); r=np.clip(l/b,0,1.9)[...,None]**k
    return a*(1-soft(m))+srgb(lin(C(*col))*r)*soft(m)
def skinmask(a,lo=3,hi=42,smin=.18,vmin=.22): h,s,v=hsv(a); return ((h<hi)|(h>350))&(s>smin)&(v>vmin)
def tone(a,m,ref,to,gam=1.0):                # shift mean skin colour ref -> to in linear light
    l=lin(a); mean=np.median(l[ref],0); g=lin(C(*to))/mean; out=srgb(np.clip(mean*g*(l/mean)**gam,0,1)); return a*(1-soft(m,2))+out*soft(m,2)
FACE=(abs(X-.5)<.1)&(Y>.3)&(Y<.38)
EYE=np.hypot(X-.265,Y-.925)<.105
NOEYE=~(((X<.205)&(Y>.6))|EYE)
def head(n,to,gam=1.0,face=FACE):
    a=L(n+"_head_color"); m=NOEYE&skinmask(a,0,45,.12,.12); m=nd.binary_opening(m,iterations=1); a=a*(1-.34*soft(EYE,4)); return tone(a,m,face&m,to,gam),m
def hands(a,to,rect,gam=1.0,**k):
    m=rect&skinmask(a,**k); return tone(a,m,m,to,gam)
MH=(Y>.82)&((X<.25)|(X>.75)); FT=(Y>.76)&(X>.2)&(X<.8)&~((X>.36)&(X<.64)); FH=(Y<.3)&((X<.36)|(X>.64))
def noise(s,ax=1): return nd.gaussian_filter(rng.standard_normal((S,S)),s)
def moustache(a,col,w=.036,h=.0085,up=0.,y0=.3785):
    d=np.abs(X-.5); u=np.clip(d/w,0,1.2); yc=y0+.010*u-up*np.clip(u-.55,0,1)**2; t=h*np.clip(1-u**3,0,1)**.6+.0008; al=np.clip((t-np.abs(Y-yc))/.0035,0,1)*(u<1.05)
    n=noise((2.5,.6)); n=n/n.std(); al=np.clip(al*(1+.25*n),0,1)*(.9 if w<.05 else .95); al=nd.gaussian_filter(al,.8)[...,None]
    return a*(1-al)+C(*col)*(1+.12*n[...,None])*al
def stubble(a,col,k):
    g=np.exp(-(((X-.5)/.13)**4))*np.clip((Y-.385)/.03,0,1)*np.clip((.52-Y)/.05,0,1); lips=np.exp(-(((X-.5)/.035)**4+((Y-.402)/.012)**4)); n=noise(.8);n=n/n.std()
    al=np.clip(g*(1-lips)*k*(1+.5*n),0,1)[...,None]; return a*(1-al)+C(*col)*al
def fill(a):
    bg=nd.binary_dilation(a.max(2)<.012,iterations=1)
    if bg.mean()<.02: return a
    i=nd.distance_transform_edt(bg,return_distances=False,return_indices=True); return a[i[0],i[1]]
def fit(a,w,h):
    im=Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)).resize((w,h),Image.LANCZOS); return im.filter(ImageFilter.UnsharpMask(1,45,0))
def grid(w,h): k=4; y,x=np.mgrid[0:h*k,0:w*k]; return x/(w*k),y/(h*k)
def out(id,b,hd,e1=None,e2=None,q=82):
    A=Image.new("RGB",(512,512),(90,70,55)); A.paste(fit(fill(b),300,512),(0,0)); A.paste(fit(fill(hd),212,300),(300,0))
    if e1 is not None: A.paste(fit(e1,212,132),(300,300))
    if e2 is not None: A.paste(fit(e2,212,80),(300,432))
    A.save(D+"out/"+id+".png"); A.save(D+"out/"+id+".webp",quality=q,method=6); print(id,os.path.getsize(D+"out/"+id+".webp")//1024,"KB")
def cloth(w,h,col,border,bw,folds,rep=1,motif=None,dark=.45):
    u,v=grid(w,h); c=np.ones(u.shape+(3,),np.float32)*lin(C(*col))
    if motif is not None: c=motif(u,v,c)
    for b,(col2,y0,y1) in enumerate(border): m=((v>y0)&(v<y1))[...,None]; z=(.75+.35*(np.sin(u*TAU*rep)*np.sin(v*300)>0))[...,None]; c=np.where(m,lin(C(*col2))*z,c)
    return srgb(c*folds(u,v)[...,None])
TAU=2*np.pi
def dots(col,nx,ny,r):
    def f(u,v,c):
        s=np.floor(v*ny)%2*.5; du=(u*nx+s)%1-.5; dv=(v*ny)%1-.5; m=(du**2+dv**2<r*r)[...,None]; return np.where(m,lin(C(*col)),c)
    return f
fa=.62
def pleats(amp=.38):   # same angles as the mesh: 14 folds in the front sector, soft folds elsewhere
    def f(u,v):
        k=u*TAU/(2*fa); fr=(k<=1); s=.5-.5*np.cos(k*14*np.pi); d=1-amp*(1-s)*fr*(.35+.65*v)
        bk=1-.16*(.5+.5*np.sin(u*62+3*np.sin(v*3)+1.3*np.sin(u*19)))*(.4+.6*v); return np.where(fr,d,bk)*(1.0-.18*np.exp(-v*14))
    return f
def lobes(n,amp):
    return lambda u,v: 1-amp*(.5-.5*np.sin((u*TAU-fa)*n))*(.25+.75*v)-.10*(.5+.5*np.sin(u*TAU*n*3+v*4))
def drape(k=5,amp=.3): return lambda u,v: 1-amp*(.5+.5*np.cos(v*TAU*k+1.5*np.sin(u*7)))-.08*np.sin(v*TAU*k*2.3+u*5)
def turbantex(c1,c2):
    u,v=grid(212,132); t=v*7+1.3*np.sin(u*TAU)+.5*np.sin(u*TAU*2+1); f=t%1; sh=.42+.58*np.sin(np.pi*np.clip(f,0,1))**.55; n=.92+.08*np.sin(t*TAU*3+u*30)
    st=((u*26+v*5+.25*np.floor(t))%1<.34)[...,None]; return srgb(np.where(st,lin(C(*c2)),lin(C(*c1)))*(sh*n)[...,None])
def bindi(a,x,y,r=.0085): m=(np.hypot(X-x,(Y-y)*.9)<r); return a*(1-soft(m,1.0))+C(150,14,30)*soft(m,1.0)
P={}
def man1():
    sk=(172,120,84); h,_=head("m025",sk); h=moustache(h,(30,22,18),.050,.0098); b=L("m025_body_color"); b=hands(b,sk,MH); m=(hsv(b)[2]>.45)&~MH|((b.max(2)>.3)&(X>.3)&(X<.7)); b=dye(b,m,(172,196,222),1.25); 
    m=(Y<.45)&((X<.31)|(X>.69))&(b.max(2)<.4); b=dye(b,m,(62,60,66),.8); out("man1",b,h)
def kurta(id,hd,sk,col,pyj=None,**k):
    b=L("m204_body_color"); b=hands(b,sk,MH|FT); g=(hsv(b)[2]>.33)&(hsv(b)[1]<.3); p=(Y<.427)&((X<.32)|(X>.68)); b=dye(b,g&~p,col,k.get("k",1.3)); 
    if pyj: b=dye(b,g&p,pyj,1.2)
    return b
def man2():
    sk=(164,114,80); h,_=head("m152",sk); b=kurta("man2",0,sk,(58,104,128),(226,220,206)); out("man2",b,h)
def man3():
    sk=(142,95,66); h,_=head("m015",sk,1.25); h=stubble(h,(176,170,160),.55); h=moustache(h,(188,182,172),.068,.0125,.06); 
    b=kurta("man3",0,sk,(222,212,188),(232,226,212)); out("man3",b,h,turbantex((196,42,30),(238,168,40)),turbantex((196,42,30),(238,168,40)))
def man4():
    sk=(162,112,78); h,_=head("m012",sk); hh=h.copy(); m=(hsv(h)[2]<.35)&NOEYE&(Y<.5); h=h*(1-.35*soft(m,2)); h=moustache(h,(34,27,23),.054,.0118); b=L("m012_body_color"); p=(Y<.427)&((X<.31)|(X>.69)); b=hands(b,sk,MH)
    g=(hsv(b)[1]<.25)&(hsv(b)[2]>.12)&~p&~MH; b=dye(b,g,(214,196,170),1.3); co=((np.hypot(X-.5,(Y-.545)*.9)<.068)|(abs(abs(X-.5)-.18)<.025)&(abs(Y-.52)<.09))&(hsv(b)[1]<.3)&(b.max(2)>.1); b=b*(1-soft(co))+np.clip(b,.74,.9)*C(236,220,200)*1.15*soft(co); lx=((X*46)%1<.16)|((Y*46)%1<.16); b=np.where((g&lx)[...,None],b*C(150,95,80)*1.5,b); b=dye(b,p&(Y>.03),(92,84,76),1.0); out("man4",b,h)
def man5():
    sk=(172,122,86); h,m=head("m204",sk); a=L("m204_head_color"); cap=(Y>.62)&(X>.1); a=np.where((cap&(hsv(a)[1]<.2)&(a.max(2)>.6))[...,None],np.median(a[cap&(X>.3)&(X<.8)&(Y<.75)],0),a); h=np.where((cap&(np.hypot(X-.265,Y-.93)>.1)&(X>.12))[...,None],a,h); b=kurta("man5",0,sk,(236,230,214),(236,230,214),k=1.4); out("man5",b,h)
def woman1():
    sk=(180,128,92); h,_=head("f152",sk); h=bindi(h,.497,.247); b=L("f152_body_color"); arms=(Y>.27)&(Y<.52)&((X<.29)|(X>.71)); b=hands(b,sk,FH|arms,smin=.22)
    shoe=(Y<.3)&((X>.1)&(X<.32)|(X>.68)&(X<.9))&(hsv(b)[1]<.2)&(b.max(2)>.2); b=dye(b,shoe,(96,58,38),1.0)
    g=~shoe&~(FH&(hsv(b)[1]>.2))&~(arms&(hsv(b)[1]>.22))&(b.max(2)>.1)&((hsv(b)[1]<.2)|((X>.46)&(X<.54)&(Y>.47))); st=(X>.455)&(X<.545)&(Y>.46)&(Y<.93); b=dye(b,g&~st,(24,92,74),1.2); b=np.where(st[...,None],np.median(b[(X>.40)&(X<.44)&(Y>.6)&(Y<.75)],0),b); leg=(Y>.6)&((X<.31)|(X>.69)); b=np.where(leg[...,None],C(*sk),b)
    e=(arms|((Y>.27)&(Y<.52)))&(np.abs(np.abs(X-.5)-.213)<.008)&g; b=np.where(e[...,None],C(214,166,70),b)
    red=(188,22,62);gold=(222,170,62); e1=cloth(212,132,red,[(gold,.86,.93),((120,10,40),.93,.945),(gold,.955,.985)],0,pleats(),60,dots((206,140,52),40,16,.10)); e2=cloth(212,80,red,[(gold,.03,.11),(gold,.89,.97)],0,drape(3.5,.30),40,dots((206,140,52),24,10,.10))
    u,v=grid(212,80); e2=np.where(((u>.9)&(u<.985))[...,None],srgb(lin(C(*gold))*(.7+.3*np.sin(v*160)>.6)[...,None]*.9+.01),e2); out("woman1",b,h,e1,e2)
def salwar(id,sk,col,scarf,leg,dot=None,sdot=None):
    a=L("f202_head_color"); f=NOEYE&skinmask(a,0,45,.2,.15)&(np.hypot((X-.5)/.32,(Y-.35)/.3)<1); h=tone(a,f,FACE&f,sk); hs=hsv(a); w=~f&(hs[2]>.25)&(hs[1]<.22)&(np.hypot(X-.265,Y-.93)>.1); h=dye(h,w,scarf,1.5)
    if sdot: q=(((X*30+np.floor(Y*30)%2*.5)%1-.5)**2+((Y*30)%1-.5)**2<.04)&w; h=np.where(q[...,None],C(*sdot)*.95,h)
    b=L("f202_body_color"); hd=FH&skinmask(b,3,34,.2,.3)&(hsv(b)[2]>.5); b=tone(b,hd,hd,sk); g=~FH&(b.max(2)>.1)|((X>.34)&(X<.66)&(b.max(2)>.1)); p=(Y>.62)&((X<.29)|(X>.71)); b=dye(b,g&~p,col,1.25); b=dye(b,g&p,leg,1.1)
    if dot: q=(((X*26+np.floor(Y*26)%2*.5)%1-.5)**2+((Y*26)%1-.5)**2<.035)&g&~p; b=np.where(q[...,None],b*.35+C(*dot)*.65,b)
    return b,h
def woman2(): b,h=salwar("woman2",(176,125,90),(22,122,132),(240,186,60),(236,226,204),(226,196,120)); out("woman2",b,h)
def woman4():
    b,h=salwar("woman4",(156,107,75),(150,22,48),(238,112,32),(120,20,40),(226,176,70),(250,214,90)); gold=(230,180,70); h=bindi(h,.493,.247)
    def motif(u,v,c):
        c=dots((226,164,56),44,14,.12)(u,v,c); m=((v>.60)&(v<.68))[...,None]; return np.where(m,lin(C(20,110,70)),c)
    e1=cloth(212,132,(196,24,54),[(gold,.58,.605),(gold,.68,.705),((245,150,30),.84,.90),(gold,.92,.985)],0,lobes(9,.5),70,motif); out("woman4",b,h,e1)
def woman3():
    sk=(184,133,98); h,_=head("f003",sk); b=L("f003_body_color"); t=(np.hypot((X-.285)/.045,(Y-.40)/.055)<1); bl=nd.gaussian_filter(np.where(t[...,None],np.median(b[(np.hypot((X-.285)/.07,(Y-.4)/.09)<1)&~t],0),b),(6,6,0)); b=b*(1-soft(t,8))+bl*soft(t,8)
    arms=(Y>.26)&(Y<.53); hu,s,v=hsv(b); pur=(hu>255)&(hu<330)&(s>.25); ch=arms&~pur&(b.max(2)>.12); b=tone(b,ch,ch,sk); b=hands(b,sk,FH&~pur,smin=.2); b=dye(b,pur,(206,104,50),1.15); sl=arms&(abs(X-.5)<.27)&(np.hypot((X-.5)/.055,(Y-.415)/.06)>1); b=dye(b,sl&~pur,(206,104,50),1.4); cu=arms&(abs(abs(X-.5)-.262)<.008); b=np.where(cu[...,None],C(240,214,150),b); p=(Y>.52)&((X<.31)|(X>.69))&(b.max(2)>.03); b=dye(b,p,(44,52,84),.8)
    e2=cloth(212,80,(238,226,200),[((200,60,70),.03,.10),((200,60,70),.90,.97)],0,drape(3,.34),40,dots((206,80,70),26,8,.14)); out("woman3",b,h,e2,e2)
def child1():
    sk=(156,107,74); fc=FACE; a=L("cm012_head_color"); hair=(Y<.33)&(np.hypot((X-.5)/.2,(Y-.33)/.2)>1.0); m=NOEYE&(a.max(2)>.02)&~hair; h=tone(a,m,fc,sk,.7); b=L("cm012_body_color"); hu,s,v=hsv(b)
    org=(hu<24)&(s>.55)&(v>.4); side=((X<.31)|(X>.69))&(Y>.22); m=side&~nd.binary_dilation(org,iterations=2)&skinmask(b,0,40,.2,.08); b=tone(b,m,m&(Y>.55)&(Y<.8),sk,.8); pl=side&(Y>.8)&(hsv(b)[2]>.68)&(hsv(b)[1]<.6); b=b*(1-.28*soft(pl))
    nk=(np.hypot(X-.5,Y-.46)<.075)&(v<.45); b=tone(b,nk,nk,C(*sk)*255*.92,.7); p=(Y<.23)&((X<.31)|(X>.69)); b=dye(b,p&(b.max(2)>.05),(52,66,104),1.0); num=(X>.38)&(X<.62)&(Y>.54)&(Y<.74); b=dye(b,(org|num)&~side,(236,186,58),1.0,base=float(np.median(lin(b)[org].dot([.3,.59,.11])))) ; b=dye(b,org&side,(236,186,58),1.0); out("child1",b,h)
for n in sys.argv[1:] or "man1 man2 man3 man4 man5 woman1 woman2 woman3 woman4 child1".split(): globals()[n]()

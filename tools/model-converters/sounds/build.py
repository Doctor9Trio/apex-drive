import sys,os,json,base64,subprocess,numpy as np,importlib.util
s=importlib.util.spec_from_file_location('loops',os.path.join(os.path.dirname(os.path.abspath(__file__)),'loops.py'));Lp=importlib.util.module_from_spec(s);s.loader.exec_module(Lp)
SR=32000;OUT='E:/chakan-map 1/chakan/sounds/'
def curve(x,fn):  # circular equaliser: a loop stays a loop
    f=np.fft.rfftfreq(len(x),1/SR);return np.fft.irfft(np.fft.rfft(x)*10**(fn(np.maximum(f,1))/20),len(x))
def band(lo=0,hi=0,o=4):
    return lambda f:(-10*np.log10(1+(lo/f)**(2*o)) if lo else 0*f)+(-10*np.log10(1+(f/hi)**(2*o)) if hi else 0*f)
def shape(x,k=.55,lim=9):
    S=np.abs(np.fft.rfft(x))**2;f=np.maximum(np.fft.rfftfreq(len(x),1/SR),1);c=np.geomspace(40,14000,50)
    P=np.array([10*np.log10(S[(f>q/1.3)&(f<q*1.3)].sum()/(q)+1e-12) for q in c])   # power per octave-ish band
    T=np.where(c<80,-12*np.log2(80/c),np.where(c<250,0,-6*np.log2(c/250)))-10*np.log10(c/250)*0
    d=T-(P-0);d-=np.median(d[(c>80)&(c<1500)]);g=np.clip(d*k,-lim,lim);g=np.where(c>3500,np.minimum(g,0),g)
    return curve(x,lambda q:np.interp(np.log(q),np.log(c),g))
def aw(x):
    f2=np.fft.rfftfreq(len(x),1/SR)**2;A=12194**2*f2**2/((f2+20.6**2)*np.sqrt((f2+107.7**2)*(f2+737.9**2))*(f2+12194**2))*1.259
    return np.fft.irfft(np.fft.rfft(x)*A,len(x))
db=lambda v:20*np.log10(v+1e-9)
rms=lambda x:np.sqrt((x**2).mean())
def lvl(x,oneshot):
    y=aw(x)
    if not oneshot:return db(rms(y))
    n=int(.25*SR);e=np.convolve(y**2,np.ones(n)/n,'same') if len(y)>n else np.array([(y**2).mean()]);return db(np.sqrt(e.max()))
def soft(x,c=.84):  # rounds rare peaks, leaves the rest alone
    k=.6;a=abs(x);return np.where(a<k,x,np.sign(x)*(k+(c-k)*np.tanh((a-k)/(c-k))))
def fade(x,a=.008,b=.08):
    x=x.copy();i,j=int(a*SR),int(b*SR);x[:i]*=np.linspace(0,1,i);x[-j:]*=np.linspace(1,0,j)**1.5;return x
def bed(p,a,d,lo,hi,xf=2.5):
    x=curve(Lp.grab(p,a,d+xf),band(lo,hi));X=int(xf*SR);L=int(d*SR);t=np.linspace(0,np.pi/2,X);y=x[:L].copy();y[:X]=x[:X]*np.sin(t)+x[L:L+X]*np.cos(t);return y
def shot(p,a,d,lo,hi,f=(.008,.08)): return fade(curve(Lp.grab(p,a,d),band(lo,hi)),*f)
def lp_(p,a,d,sec,lo,hi,xf=.25): return Lp.loop(Lp.level(curve(Lp.grab(p,a,d),band(lo,hi)),.4),sec,xf)[0]
rep=[];files={}
def add(pack,name,y,loop,tgt,kb,**kw):
    y=y*10**((tgt-lvl(y,not loop))/20);y=soft(y)
    P=int(.12*SR);z=np.concatenate([y[-P:],y,y[:P]]) if loop else np.concatenate([np.zeros(200),y,np.zeros(600)])
    r=subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-c:a','libmp3lame','-b:a',f'{kb}k','-f','mp3','-write_xing','0','-id3v2_version','0','-'],input=z.astype(np.float32).tobytes(),capture_output=True).stdout
    q=dict(b=base64.b64encode(r).decode());q.update(kw)
    if loop:q['l']=[round(.08,3),round(len(y)/SR,6)]
    files.setdefault(pack,{})[name]=q
    open(f'out/{name}.mp3','wb').write(r);rep.append(f'{T if 0 else str()}{pack:8}{name:10}{len(y)/SR:6.2f}s {len(q["b"])/1000:6.0f}k  A {lvl(y,not loop):6.1f}  peak {db(abs(y).max()):6.1f} {"loop" if loop else ""} {kw}')
E_=[l.split() for l in '''
dies0 truck_6.wav 36.2 5.6 7.5 9.5 3 987
dies1 truck_6.wav 16 10 30 42 3 1637
dies2 landrover.wav 30 7 70 95 3 2480
petr0 idleT.wav 9 12 10 14 3 701
petr1 car_7.wav 26.8 6.5 28 32 3 1800
petr2 buggy.wav 61.9 4.9 26 38 2.6 3780
v8_0 car_6.wav 4.8 9 26.3 29.6 3.6 834
v8_2 porsche_2.wav 5.9 2.35 33 48 1.6 4596
old0 modelt.wav 1 30 7 12 3.4 1092
old1 landrover.wav 39 11 60 72 3 1929
bike0 moto_4.wav 5 5 7 12 3 1035
bike1 bike_2.wav 106 11 11 20 3 1625
bike2 policebike.ogg 27 10 29 40 3 3960
scoo0 kart.wav 1 24 11 16 3 1620
scoo1 moped.ogg 6 7 80 95 3 5118
auto0 madgaonride.mp3 112 5 8 14 3 1216
auto1 madgaonride.mp3 123 6 50 70 3 3522
'''.strip().split('\n')]
if __name__=='__main__':
    for n,p,a,d,lo,hi,sec,rpm in E_:
        z,T,q,L=Lp.engine(p,float(a),float(d),float(lo),float(hi),float(sec),30);tape=p.split('_')[0] in('truck','car','moto','landrover.wav','modelt.wav','kart.wav','bike','porsche','buggy.wav')
        z=curve(shape(z,.9,20) if n[:4]=='auto' else shape(z),band(75 if n[:4]=='auto' else 42,7000 if tape else 9000,3));print(n,round(T,1),round(q,2),rpm);add('core',n,z,1,-20,64,rpm=int(rpm))
    add('core','skid',lp_('skid_5.wav',25.3,2.5,1.7,450,9000),1,-18,64)
    add('core','skid2',lp_('skid.wav',19.6,1.6,1.1,400,9000,.15),1,-18,64)
    add('core','sand',lp_('skid_4.wav',35.7,2.9,2,130,8000),1,-20,64)
    add('core','road',shape(lp_('truckint.wav',50,20,4,130,6000,.5),.7,14),1,-20,56)
    add('core','rush',lp_('windS_2.wav',4,9,5,120,8000,.8),1,-20,56)
    add('core','crash',shot('crash_3.wav',.27,1.5,35,10000,(.002,.6)),0,-10,64)
    add('core','bump',shot('crash_3.wav',.27,.5,30,900,(.002,.35)),0,-16,56)
    add('core','hornCar',lp_('hornT.wav',.12,.95,.55,250,9000,.12),1,-16,64)
    add('core','hornAuto',lp_('delhirk.mp3',14.3,1.7,1,330,9000,.2),1,-16,64)
    add('core','beep',shot('rickshaw.mp3',22.33,.46,200,9000,(.004,.03)),0,-14,64)
    add('street','street',bed('pushkarroof.mp3',98,32,110,0),1,-24,56)
    add('street','traffic',bed('saundatticross.mp3',196,30,110,0),1,-24,56)
    add('street','market',bed('pushkarfair1.mp3',20,30,120,0),1,-24,56)
    add('street','busHorn',shot('saundatticross.mp3',209.4,4.9,350,0,(.03,.3)),0,-16,56)
    add('street','train',shot('pondytrain2.mp3',62.2,4.4,220,0,(.02,.4)),0,-16,48)
    add('street','bell',shot('templebell1.mp3',5.42,2.8,330,0,(.003,1.2)),0,-16,56)
    add('street','hawker',shot('delhilitchi.mp3',26.1,4.2,200,0,(.05,.3)),0,-16,56)
    add('street','step',shot('footdirt.wav',5.3,.4,120,9000,(.01,.2)),0,-20,56)
    add('street','step2',shot('footdirt.wav',7.82,.4,120,9000,(.01,.2)),0,-20,56)
    add('desert','desert',bed('desertwind.mp3',112,24,170,0),1,-24,48)
    add('desert','garden',bed('punegarden.mp3',30,24,300,0),1,-24,56)
    for n,p,a,d,lo in [l.split() for l in '''
crow crow1.ogg 1.25 1.85 500
crow2 crow2.ogg 4.4 1.6 600
sparrow sparrow.ogg 39.5 5 2600
pigeon pigeon1.ogg 8.7 3.4 200
peacock peafowl.ogg .7 2.5 350
dog inat_297588.wav .5 2.75 200
dog2 dogT.wav 1.5 .75 120
cow cows.wav 10.75 1.85 110
cow2 cows.wav 13.8 1.7 110
camel pushkarcamels.mp3 18.5 2.9 160
camel2 pushkarcamels.mp3 23.8 2.3 160
camel3 camel_2.wav 14.5 3.2 80
goat goat.wav 6.15 1.65 250
goat2 goat_2.wav 4.6 1.1 250
goat3 goat_3.wav 7.1 .9 250
cat catT.wav .02 .98 380
cat2 cat.wav 3.55 .75 350'''.strip().split('\n')]: add('animals',n,shot(p,float(a),float(d),float(lo),0,(.015,.12)),0,-16,56)
    os.makedirs(OUT,exist_ok=True);tot=0
    for k,v in files.items():
        t='// Recordings for sound.js as mp3 in base64. Authors and licences: CREDITS.txt\n(function (r) { const S = r.SOUNDS = r.SOUNDS || {}; Object.assign(S, '+json.dumps(v,separators=(',',':'))+'); })(window);\n'
        open(OUT+k+'.js','w',newline='\n').write(t);tot+=len(t);print(k,len(t))
    print('total',tot);print('\n'.join(rep))

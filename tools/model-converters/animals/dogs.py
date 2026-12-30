import json,os,re,requests,io,gzip,sys,concurrent.futures as f
from PIL import Image,ImageDraw
sys.stdout.reconfigure(encoding="utf8")
A=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); H={"User-Agent":"map-game/1.0"}; P=json.load(gzip.open(A+"/../tools/paths.json.gz")); R=json.load(open(A+"/found.json"))
Q=["dog scan","my dog","dog photogrammetry","dog 3d scan","golden retriever","labrador","german shepherd","spitz dog","pomeranian","dog sculpt","dog zbrush","dog statue","indie dog","beagle","dog realistic","dog model blender","corgi","retriever","alsatian","dog standing","dachshund","dog taxidermy","husky","dalmatian","dog low poly textured","boxer dog","rottweiler","doberman"]
def g(q):
    out=[];u="https://api.sketchfab.com/v3/search";p={"type":"models","downloadable":"true","q":q,"count":24}
    for _ in range(4):
        try: j=requests.get(u,params=p,headers=H,timeout=40).json()
        except Exception: break
        out+=j.get("results",[]);u=j.get("next");p=None
        if not u: break
    return out
D=dict(R["dog"])
with f.ThreadPoolExecutor(5) as e:
    for L in e.map(g,Q):
        for m in L:
            lic=(m.get("license") or {}).get("label","?")
            if m["uid"] in P and lic in("CC Attribution","CC0 Public Domain"): D[m["uid"]]=dict(name=m["name"],user=m["user"]["username"],disp=m["user"]["displayName"],lic=lic,faces=m["faceCount"],likes=m["likeCount"],anim=m.get("animationCount"),url=m["viewerUrl"],thumb=min(m["thumbnails"]["images"],key=lambda t:abs(t["width"]-256))["url"],desc=m.get("description") or "")
R["dog2"]=D; json.dump(R,open(A+"/found.json","w"),indent=1)
W=r"dog|labrador|retriever|shepherd|spitz|pomer|corgi|beagle|husky|terrier|dachs|dalmat|boxer|rottw|doberm|puppy|hound|alsat|collie|canine|poodle|pug|chien|perro|hund|mastiff|setter|pointer|shiba|akita|schnauz"; bad=r"hot ?dog|robot|voxel|skull|sign|house|skelet|leash|toy|dogma|bowl|bone|prairie|tag|cart|bulldozer|gun|watch|minecraft|tooth|cage"
L=[(u,m) for u,m in D.items() if re.search(W,m["name"],re.I) and not re.search(bad,m["name"],re.I) and not m["anim"] and m["faces"]>700]; L.sort(key=lambda t:-t[1]["likes"]); print(len(D),len(L)); L=L[:220]
def th(t):
    p=f"{A}/thumb/{t[0]}.jpg"
    if not os.path.exists(p):
        try: Image.open(io.BytesIO(requests.get(t[1]["thumb"],headers=H,timeout=30).content)).convert("RGB").save(p)
        except Exception: return None
    return Image.open(p)
with f.ThreadPoolExecutor(8) as e: I=list(e.map(th,L))
for s in range(0,len(L),110):
    c=11; K=L[s:s+110]; S=Image.new("RGB",(c*145,((len(K)-1)//c+1)*108),"white"); d=ImageDraw.Draw(S)
    for i,((u,m),im) in enumerate(zip(K,I[s:s+110])):
        x,y=i%c*145,i//c*108
        if im: S.paste(im.resize((145,82)),(x,y))
        d.text((x+1,y+82),f"{u[:6]} {m['faces']}",fill="black"); d.text((x+1,y+94),m["name"].encode("ascii","ignore").decode()[:23],fill="blue")
    S.save(f"{A}/thumb/_dogs{s//110}.jpg",quality=85)

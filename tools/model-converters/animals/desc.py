import json,os,sys,re,requests
sys.stdout.reconfigure(encoding="utf8")
A=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); R=json.load(open(A+"/found.json")); al={u:m for L in R.values() for u,m in L.items()}
for s in sys.argv[1:]:
    u=[x for x in al if x.startswith(s)][0]; m=requests.get("https://api.sketchfab.com/v3/models/"+u,headers={"User-Agent":"map-game/1.0"},timeout=40).json(); print(s,"|",m["name"],"|",m["license"]["slug"],"|",m["user"]["displayName"],"| f",m["faceCount"],"tex",m.get("textureCount"),"| made",m.get("createdAt","")[:10],"| tags",[t["slug"] for t in m.get("tags",[])][:12],"\n    ",re.sub(r"\s+"," ",m.get("description") or "")[:600])

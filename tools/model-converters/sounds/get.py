# id|regex|outname|max files ; prefers mp3 when p=mp3
import sys,json,re,urllib.request,urllib.parse,os,time,concurrent.futures as cf
sys.stdout.reconfigure(encoding='utf-8')
H={'User-Agent':'asset-search/1.0'}
def one(l):
    a=l.split('|');i,rx,out,ext=a[0],'|'.join(a[1:-2]),a[-2],a[-1]
    try:
        d=json.load(urllib.request.urlopen(urllib.request.Request('https://archive.org/metadata/'+i,headers=H),timeout=60));r=re.compile(rx,re.I);n=0;o=''
        for f in d['files']:
            if f['name'].lower().endswith('.'+ext) and r.search(f['name']):
                n+=1;p='raw/'+out+('' if n==1 else f'_{n}')+'.'+ext
                if not os.path.exists(p):
                    for t in range(3):
                        try: b=urllib.request.urlopen(urllib.request.Request('https://archive.org/download/'+i+'/'+urllib.parse.quote(f['name']),headers=H),timeout=90).read();break
                        except Exception as e:time.sleep(3);b=None;o+=str(e)
                    if b: open(p,'wb').write(b)
                o+=f'{p} <- {i}/{f["name"]} {f.get("length")}\n'
        return o or 'NONE '+l
    except Exception as e: return l+' '+str(e)
with cf.ThreadPoolExecutor(4) as x:
    for r in x.map(one,[l.strip() for l in open(sys.argv[1],encoding='utf-8') if l.strip()]): print(r.strip())

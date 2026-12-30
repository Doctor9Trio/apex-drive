import sys,json,re,time,urllib.request,urllib.parse
sys.stdout.reconfigure(encoding='utf-8')
n=int(sys.argv[1])
for s in sys.argv[2:]:
    p=dict(action='query',generator='search',gsrsearch=s+' filetype:audio',gsrnamespace=6,gsrlimit=n,prop='imageinfo',iiprop='url|size|extmetadata',iiextmetadatafilter='LicenseShortName|Artist',format='json')
    for t in range(4):
        try:
            d=json.load(urllib.request.urlopen(urllib.request.Request('https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(p),headers={'User-Agent':'asset-search/1.0'}),timeout=20));break
        except Exception as e: err=e;time.sleep(4);d={}
    print('==',s, '' if d else err)
    for q in sorted(d.get('query',{}).get('pages',{}).values(),key=lambda p:p['index']):
        i=q['imageinfo'][0];m=i.get('extmetadata',{})
        if i.get('duration',0)>1500: continue
        print(' ',q['title'][5:][:110],'|',round(i.get('duration',0)),'s|',m.get('LicenseShortName',{}).get('value'),'|',re.sub('<.*?>','',m.get('Artist',{}).get('value','')).strip()[:30])
    time.sleep(1.5)

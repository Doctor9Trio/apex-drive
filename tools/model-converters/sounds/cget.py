import sys,json,urllib.request,urllib.parse,time,re
sys.stdout.reconfigure(encoding='utf-8')
H={'User-Agent':'asset-search/1.0'}
for l in open(sys.argv[1],encoding='utf-8'):
    if not l.strip(): continue
    t,o=l.strip().rsplit('|',1)
    try:
        d=json.load(urllib.request.urlopen(urllib.request.Request('https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(dict(action='query',titles='File:'+t,prop='imageinfo',iiprop='url|extmetadata',format='json')),headers=H),timeout=30))
        i=list(d['query']['pages'].values())[0]['imageinfo'][0];m=i['extmetadata']
        b=urllib.request.urlopen(urllib.request.Request(i['url'],headers=H),timeout=90).read();p='raw/'+o+'.'+i['url'].rsplit('.',1)[1];open(p,'wb').write(b)
        print(p,'<-',t,'|',m['LicenseShortName']['value'],'|',re.sub('<.*?>','',m['Artist']['value']).strip(),'|',i['descriptionurl'])
    except Exception as e: print('FAIL',t,e)
    time.sleep(2)

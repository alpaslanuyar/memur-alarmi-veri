import re,urllib.request,urllib.error,time,html
U={'User-Agent':'MemurAlarmi/1.3 (+https://github.com/alpaslanuyar/memur-alarmi-veri)'}
def al(u):
    try:
        r=urllib.request.urlopen(urllib.request.Request(u,headers=U),timeout=40); return r.status,r.read()
    except urllib.error.HTTPError as e: return e.code,b''
    except Exception as e: return str(e)[:80],b''
print('robots',*[ (x,al(x+'/robots.txt')[0],al(x+'/robots.txt')[1][:300]) for x in ('https://www.osym.gov.tr','https://dokuman.osym.gov.tr')])
S='-bazi-kamu-kurum-ve-kuruluslarin-kadro-ve-pozisyonlarina-yerlestirme-sonuclarina-iliskin-sayisal-bilgiler'
for y in range(2026,2015,-1):
  for n in (2,1):
    for on in (f'kpss{y}{n}',f'kpss-{y}{n}'):
      k,b=al('https://www.osym.gov.tr/'+on+S); t=b.decode('utf-8','replace')
      l=[html.unescape(x) for x in re.findall(r'href="([^"]+\.pdf[^"]*)"',t)]
      if l: print('VAR',on,k,l); break
      print('yok',on,k,len(b)); time.sleep(.5)

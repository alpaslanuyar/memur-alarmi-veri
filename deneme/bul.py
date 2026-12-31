import re,urllib.request,urllib.error,urllib.parse,time,html,subprocess,json,gzip,base64
U={'User-Agent':'MemurAlarmi/1.3 (+https://github.com/alpaslanuyar/memur-alarmi-veri)'}
def al(u):
    for _ in range(3):
        try:
            r=urllib.request.urlopen(urllib.request.Request(urllib.parse.quote(u,safe=':/?&=%#'),headers=U),timeout=60); return r.status,r.read()
        except urllib.error.HTTPError as e: return e.code,b''
        except Exception as e: s=str(e)[:80]; time.sleep(3)
    return s,b''

from concurrent.futures import ThreadPoolExecutor
K='https://www.osym.gov.tr'
def linkler(u):
    k,b=al(u); t=b.decode('utf-8','replace')
    return t,[(urllib.parse.urljoin(u,html.unescape(h).strip()),re.sub(r'\s+',' ',html.unescape(re.sub('<[^>]+>','',a))).strip()) for h,a in re.findall(r'<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>',t,re.S)]
sayfa={}
# Sınav menüleri: KPSS sayfasından yıllara giden bağlantılar
gez,gorulen=[K+'/SinavGrubu/Menu/341',K+'/'],set()
while gez and len(gorulen)<60:
    u=gez.pop(0)
    if u in gorulen: continue
    gorulen.add(u); t,l=linkler(u)
    for h,a in l:
        if re.search(r'yerle[şs]tirme sonu[çc]lar[ıi]na [İi]l',a,re.I) and re.search('say[ıi]sal',a,re.I) and 'EKPSS' not in a and re.search('KPSS',a): sayfa[h]=a
        if re.search(r'/SinavGrubu/|/SinavMenu|/Sinav/|TR,\d+/(kpss|20\d\d)',h,re.I) and re.search(r'kpss|kamu personel|^20(1[89]|2\d)$|ar[şs]iv',a+h,re.I): gez.append(h); print('MENU',a[:60],h)
S='-bazi-kamu-kurum-ve-kuruluslarin-kadro-ve-pozisyonlarina-yerlestirme-sonuclarina-iliskin-sayisal-bilgiler'
for y in range(2018,2027):
    for n in (1,2):
        for on in (f'kpss{y}{n}',f'kpss-{y}{n}'): sayfa.setdefault(f'{K}/{on}{S}',f'KPSS-{y}/{n}?')
print('SAYFA',len(sayfa)); is_=[]
for u,a in sayfa.items():
    t,l=linkler(u); n=0
    for h,b in l:
        if '.pdf' in h.lower() and re.search('k[üu][çc][üu]k',b+h,re.I) and re.search('kpss',b+h,re.I) and 'ekpss' not in h.lower(): is_.append((h,b,a,u)); n+=1
    print('  S',a[:140],u[-90:],n); time.sleep(.3)
D='https://dokuman.osym.gov.tr/pdfdokuman/'
for y,t in ((2020,'14012021'),): 
    for x in ('lisans','onlisans','ortaogretim'): is_.append((f'{D}{y}/KPSS/TERCIH2/minmax-{x}{t}.pdf',x,f'KPSS-{y}/2',''))
for x in ('lisans','onlisans','ortaogretim'): is_.append((f'{D}2018/KPSS/TERCIH2/minmax{x}28122018.pdf',x,'KPSS-2018/2',''))
son={}
def isle(i):
    h,b,a,u=i; k,p=al(h)
    if not p.startswith(b'%PDF'): return h,None,(k,b)
    ad='/tmp/'+str(abs(hash(h)))+'.pdf'; open(ad,'wb').write(p)
    return h,subprocess.run(['pdftotext','-layout',ad,'-'],capture_output=True,text=True).stdout,(a,b,u)
with ThreadPoolExecutor(3) as e:
    for h,x,m in e.map(isle,list({i[0]:i for i in is_}.values())):
        print('  P',h[-90:],x and len(x),'' if x else m)
        if x: son[h]=[*m,x]
v=base64.b64encode(gzip.compress(json.dumps(son,ensure_ascii=False).encode())).decode()
for i in range(0,len(v),2000): print('VERI',v[i:i+2000])
print('BITTI',len(son),len(v))

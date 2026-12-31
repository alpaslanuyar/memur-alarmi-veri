import re,urllib.request,urllib.error,urllib.parse,time,html,subprocess,json,gzip,base64
U={'User-Agent':'MemurAlarmi/1.3 (+https://github.com/alpaslanuyar/memur-alarmi-veri)'}
def al(u):
    for _ in range(3):
        try:
            r=urllib.request.urlopen(urllib.request.Request(urllib.parse.quote(u,safe=':/?&=%#'),headers=U),timeout=60); return r.status,r.read()
        except urllib.error.HTTPError as e: return e.code,b''
        except Exception as e: s=str(e)[:80]; time.sleep(3)
    return s,b''
S='-bazi-kamu-kurum-ve-kuruluslarin-kadro-ve-pozisyonlarina-yerlestirme-sonuclarina-iliskin-sayisal-bilgiler'
son={}
for y in range(2026,2015,-1):
  for n in (2,1):
    sayfa=f'https://www.osym.gov.tr/kpss{y}{n}'+S
    k,b=al(sayfa); t=b.decode('utf-8','replace'); bas=re.search(r'<title>(.*?)</title>',t,re.S)
    l=[(html.unescape(u).strip(),re.sub(r'\s+',' ',re.sub('<[^>]+>','',html.unescape(a))).strip()) for u,a in re.findall(r'<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>',t,re.S)]
    l=[(u,a) for u,a in dict(l).items() if re.search(r'k[üu][çc][üu]k|say[ıi]sal|min.?max|LİSANS|ÖĞRETİM|\(lisans|tablo',a,re.I) and re.search(r'dokuman|pdf|kpss',u,re.I)]
    print('DONEM',y,n,k,(bas and bas[1].strip() or '')[:150]); 
    for u,a in l:
        u=urllib.parse.urljoin(sayfa,u); print('  LINK',a[:120],u)
        if '.pdf' not in u.lower() or 'yasakli' in u: continue
        k2,p=al(u); 
        if not p.startswith(b'%PDF'): print('   indirilemedi',k2); continue
        open('/tmp/x.pdf','wb').write(p); x=subprocess.run(['pdftotext','-layout','/tmp/x.pdf','-'],capture_output=True,text=True).stdout
        son[f'{y}/{n}|{a}|{u}|{sayfa}']=x; print('   metin',len(x)); time.sleep(1)
v=base64.b64encode(gzip.compress(json.dumps(son,ensure_ascii=False).encode())).decode()
for i in range(0,len(v),2000): print('VERI',v[i:i+2000])
print('BITTI',len(son),len(v))

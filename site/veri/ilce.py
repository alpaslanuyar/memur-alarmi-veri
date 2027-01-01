# Her ilin ilçe haritasını ve hastane listesini kurar: site/dosya/il/<il sırası>.json. harita.py'den sonra çalıştır: python3 site/veri/ilce.py
# Çizimler: turkey-district-maps-3 paketi, MIT lisansı (ilce-LISANS.txt). İlçe, kurumun adından bulunur; adında ilçe yazmayan -1 olur, tahmin edilmez.
import json, pathlib, re
K = pathlib.Path(__file__).resolve().parents[2]
oku = lambda f: json.loads((K / f).read_text(encoding='utf-8'))
H, C = oku('site/dosya/harita.json'), oku('site/veri/ilce-cizim.json')
R = oku(f"rehber/{H['ilan']}.json")
kucuk = lambda s: s.replace('İ', 'i').replace('I', 'ı').lower()
KISI = re.compile(r'^(fatih sultan|kemal |yavuz sultan|sultan )')  # ilçeyle aynı başlayan kişi adları
KURUM = r'(?: ilçe)? (?:devlet hast|ağız ve diş|eah|eğitim|toplum sağ)'
def ilce(il, ad):
    l = sorted([x[0] for x in C[il]['ilce']], key=len, reverse=True); a = kucuk(ad); b = a[len(il) + 1:] if a.startswith(kucuk(il) + ' ') else a
    for aday in (b, a):
        if KISI.match(aday): continue
        for x in l:
            if re.match(re.escape(kucuk(x)) + r'(?![a-zçğıöşüâ])', aday): return x
    for x in l:  # "Samsun Şehir Hastanesi (Tekkeköy Devlet Hastanesi)" gibi
        if x != 'Merkez' and re.search(r'(?<![a-zçğıöşü])' + re.escape(kucuk(x)) + KURUM, a): return x
    return None
(K / 'site/dosya/il').mkdir(exist_ok=True); var = yok = 0
for k, il in enumerate(H['il']):
    ad = [x[0] for x in C[il]['ilce']]; Y = {}
    for n, u in enumerate(R['unvanlar']):
        for y in u.get('yer', []):
            if y[3] == il: Y.setdefault((y[1], y[2]), []).append([n, y[4], y[0]])
    yer = []
    for (kurum, tur), l in Y.items():
        x = ilce(il, kurum); i = ad.index(x) if x else -1; s = sum(z[1] for z in l); var += s * (i >= 0); yok += s * (i < 0); yer.append([kurum, tur, i, l])
    assert sum(z[1] for y in yer for z in y[3]) == sum(v for u in H['unvan'] for j, v in (u['bu'] or []) if j == k), il
    (K / f'site/dosya/il/{k}.json').write_text(json.dumps({'il': il, 'kutu': C[il]['kutu'], 'ilce': C[il]['ilce'], 'yer': yer}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
(K / 'site/dosya/il/LISANS.txt').write_text('İlçe çizimleri: https://www.npmjs.com/package/turkey-district-maps-3\n\n' + (K / 'site/veri/ilce-LISANS.txt').read_text(encoding='utf-8'), encoding='utf-8')
print('ilçesi bilinen kadro', var, 'adında yazmayan', yok)

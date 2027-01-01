# Alım haritasının verisini kurar: site/dosya/harita.json. Kaynaklar: site/dosya/tercih.json (ÖSYM yerleştirmeleri), rehber/<ilan>.json (bu alım), il.json (kira, fiyat, ekonomi), harita-cizim.json.
# il.json yenilenince ya da rehbere yeni kadro listesi gelince çalıştır: python3 site/veri/harita.py
import json, pathlib
K = pathlib.Path(__file__).resolve().parents[2]
oku = lambda f: json.loads((K / f).read_text(encoding='utf-8'))
ILAN, DONEM = 'saglik-2026-3', [[20255, 'Ekim 2025', 15247], [20254, 'Mayıs 2025', 15342], [20245, 'Mart 2024', 27000]]
# Adlar, ÖSYM'nin sonucu açıkladığı aydır: KPSS-2025/5, 2025/4 ve 2024/5.
DUZEY = ['Lise', 'Önlisans', 'Lisans']
t, r, e, c = oku('site/dosya/tercih.json'), oku(f'rehber/{ILAN}.json'), oku('site/veri/il.json'), oku('site/veri/harita-cizim.json')
il = t['il']
# ÖSYM'nin açıkladığı toplamlarla karşılaştırılır; tutmuyorsa veri eksiktir.
for d, ad, n in DONEM: assert sum(x[5] for x in t['liste'] if x[0] == d) == n, ad
unvan = []
for u in r['unvanlar']:
    d = DUZEY.index(u['duzey']); g = {}
    for x in t['liste']:
        ad = t['unvan'][x[4]]
        if x[0] in [y[0] for y in DONEM] and x[1] == d and (ad == u['tam'] or ad.startswith(u['tam'] + ' (')):
            k = ([y[0] for y in DONEM].index(x[0]), x[3]); a = g.get(k, [0, 999]); g[k] = [a[0] + x[5], min(a[1], x[6])]
    bu = None
    if 'yer' in u:
        bu = {}
        for y in u['yer']: bu[il.index(y[3])] = bu.get(il.index(y[3]), 0) + y[4]
        assert sum(bu.values()) == u['kadro'], u['tam']
    # Satır: dönem sırası, il (-1 merkez), yerleşen kişi, en düşük puan
    unvan.append({'d': d, 'ad': u['ad'], 'tam': u['tam'], 'kadro': u['kadro'], 'bu': bu and [[k, v] for k, v in sorted(bu.items())], 'g': [[*k, *v] for k, v in sorted(g.items())]})
o = {'ilan': ILAN, 'donem': r['donem'].replace('KPSS-', ''), 'eski': [x[1] for x in DONEM], 'il': il, 'kaynak': {k: e[k] for k in ('kira', 'fiyat', 'gelir')}, 'veri': [e['il'][i] for i in il], 'kutu': c['kutu'], 'cizim': [c['il'][i] for i in il], 'unvan': unvan}
(K / 'site/dosya/harita.json').write_text(json.dumps(o, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print(len(unvan), 'unvan, yerleşen', [sum(x[2] for u in unvan for x in u['g'] if x[0] == k) for k in range(3)])

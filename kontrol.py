"""ilanlar.json dosyasını yayından önce denetler: python3 kontrol.py"""
import json
from datetime import datetime
from urllib.parse import urlsplit

# Uygulama da aynı kuralı uygular (memur-alarmi/src/kural.js). Başka bir siteye giden link yayına çıkmaz.
RESMI = (".gov.tr", ".bel.tr", ".edu.tr", ".pol.tr")
HABER = ("www.memurlar.net", "ilan.memurlar.net", "www.aa.com.tr", "www.yenisafak.com")
def resmi(u):
    p = urlsplit(u)
    return p.scheme == "https" and p.netloc == (p.hostname or "") and p.hostname.endswith(RESMI)
def kaynak_uygun(u):
    return resmi(u) or (urlsplit(u).scheme == "https" and urlsplit(u).netloc in HABER)
v = json.load(open("ilanlar.json", encoding="utf-8"))
datetime.fromisoformat(v["guncelleme"])
idler = set()
for i in v["ilanlar"]:
    ad = i["id"]
    assert ad not in idler, f"{ad}: aynı id iki kez var"
    idler.add(ad)
    datetime.strptime(i.get("eklenme", ""), "%Y-%m-%d")  # listeye ilk eklendiği gün, YYYY-AA-GG; sonradan değişmez
    assert i["kadro"] > 0 and sum(d[1] for d in i["dagilim"]) == i["kadro"], f"{ad}: dağılım toplamı kadroya eşit değil"
    assert datetime.fromisoformat(i["bas"]) < datetime.fromisoformat(i["son"]), f"{ad}: tarihler hatalı"
    assert i["seviye"] and set(i["seviye"]) <= {"Lise", "Önlisans", "Lisans"}, f"{ad}: öğrenim düzeyi hatalı"
    assert len(i["adim"]) == 3 and i["sart"], f"{ad}: adım veya şart eksik"
    assert resmi(i["basvuru"]), f"{ad}: başvuru linki resmi site değil"
    assert kaynak_uygun(i["kaynak"]), f"{ad}: kaynak linki izinli sitelerden değil"
    assert all(i[k] for k in ("kurum", "unvan", "statu", "kpss", "kaynakAd")) and i["min"] >= 0, f"{ad}: eksik alan"
print(len(idler), "ilan denetlendi, sorun yok")

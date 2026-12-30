"""ilanlar.json dosyasını yayından önce denetler: python3 kontrol.py"""
import json
from datetime import datetime
v = json.load(open("ilanlar.json", encoding="utf-8"))
datetime.fromisoformat(v["guncelleme"])
idler = set()
for i in v["ilanlar"]:
    ad = i["id"]
    assert ad not in idler, f"{ad}: aynı id iki kez var"
    idler.add(ad)
    assert i["kadro"] > 0 and sum(d[1] for d in i["dagilim"]) == i["kadro"], f"{ad}: dağılım toplamı kadroya eşit değil"
    assert datetime.fromisoformat(i["bas"]) < datetime.fromisoformat(i["son"]), f"{ad}: tarihler hatalı"
    assert i["seviye"] and set(i["seviye"]) <= {"Lise", "Önlisans", "Lisans"}, f"{ad}: öğrenim düzeyi hatalı"
    assert len(i["adim"]) == 3 and i["sart"], f"{ad}: adım veya şart eksik"
    assert all(i[k].startswith("https://") for k in ("basvuru", "kaynak")), f"{ad}: link https değil"
    assert all(i[k] for k in ("kurum", "unvan", "statu", "kpss", "kaynakAd")) and i["min"] >= 0, f"{ad}: eksik alan"
print(len(idler), "ilan denetlendi, sorun yok")

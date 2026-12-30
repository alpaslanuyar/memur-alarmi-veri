"""ilanlar.json dosyasını yayından önce denetler: python3 kontrol.py"""
import json
from datetime import date, datetime
from urllib.parse import urlsplit

# Uygulama da aynı kuralı uygular (memur-alarmi/src/kural.js). Başka bir siteye giden link yayına çıkmaz.
RESMI = (".gov.tr", ".bel.tr", ".edu.tr", ".pol.tr")
HABER = ("www.memurlar.net", "ilan.memurlar.net", "www.aa.com.tr", "www.yenisafak.com")
def resmi(u):
    p = urlsplit(u)
    return p.scheme == "https" and p.netloc == (p.hostname or "") and p.hostname.endswith(RESMI)
def kaynak_uygun(u):
    return resmi(u) or (urlsplit(u).scheme == "https" and urlsplit(u).netloc in HABER)
ILLER = set("""Adana Adıyaman Afyonkarahisar Ağrı Aksaray Amasya Ankara Antalya Ardahan Artvin Aydın Balıkesir Bartın Batman Bayburt Bilecik Bingöl Bitlis Bolu Burdur Bursa Çanakkale Çankırı Çorum Denizli Diyarbakır Düzce Edirne Elazığ Erzincan Erzurum Eskişehir Gaziantep Giresun Gümüşhane Hakkari Hatay Iğdır Isparta İstanbul İzmir Kahramanmaraş Karabük Karaman Kars Kastamonu Kayseri Kilis Kırıkkale Kırklareli Kırşehir Kocaeli Konya Kütahya Malatya Manisa Mardin Mersin Muğla Muş Nevşehir Niğde Ordu Osmaniye Rize Sakarya Samsun Şanlıurfa Siirt Sinop Şırnak Sivas Tekirdağ Tokat Trabzon Tunceli Uşak Van Yalova Yozgat Zonguldak""".split())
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
    # İsteğe bağlı eşleştirme alanları. Bilinmeyen alan hiç yazılmaz, uygulama "resmi ilandan kontrol et" der.
    if "iller" in i:
        assert i["iller"] and set(i["iller"]) <= ILLER | {"Türkiye geneli"}, f"{ad}: il adı hatalı"
    if "grup" in i:
        assert {g["seviye"] for g in i["grup"]} == set(i["seviye"]), f"{ad}: grup öğrenim düzeyleri seviye alanıyla aynı değil"
    for g in i.get("grup", []):
        assert set(g) <= {"seviye", "min", "ad", "bolum", "cinsiyet", "dogum", "ehliyet", "ek"}, f"{ad}: grupta bilinmeyen alan"
        assert g["min"] >= 0 and g.get("bolum", ["*"]) and g.get("cinsiyet", "Erkek") in ("Erkek", "Kadın"), f"{ad}: grup hatalı"
        assert set(g.get("ehliyet", [])) <= {"A2", "B", "C", "CE", "D"}, f"{ad}: ehliyet hatalı"
        d = g.get("dogum", [None, None])
        assert len(d) == 2 and [date.fromisoformat(x) for x in d if x] is not None, f"{ad}: doğum tarihi hatalı"
t = json.load(open("takvim.json", encoding="utf-8"))
assert t["kaynak"].startswith("https://www.osym.gov.tr/")
for s in t["sinavlar"]:
    for a, b, c in s["asama"]:
        assert date.fromisoformat(b) <= date.fromisoformat(c), f'{s["id"]}: {a} tarihi hatalı'
print(len(idler), "ilan denetlendi, sorun yok")

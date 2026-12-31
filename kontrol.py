"""ilanlar.json dosyasını yayından önce denetler: python3 kontrol.py"""
import json
import re
from datetime import date, datetime
from pathlib import Path
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

# Uygulama da aynı kuralı uygular (memur-alarmi/src/kural.js). Başka bir siteye giden link yayına çıkmaz.
RESMI = (".gov.tr", ".bel.tr", ".edu.tr", ".pol.tr")
HABER = ("www.memurlar.net", "ilan.memurlar.net", "www.aa.com.tr", "www.yenisafak.com")
def resmi(u):
    p = urlsplit(u)
    return p.scheme == "https" and p.netloc == (p.hostname or "") and p.hostname.endswith(RESMI)
def kaynak_uygun(u):
    return resmi(u) or (urlsplit(u).scheme == "https" and urlsplit(u).netloc in HABER)
ILLER = set("""Adana Adıyaman Afyonkarahisar Ağrı Aksaray Amasya Ankara Antalya Ardahan Artvin Aydın Balıkesir Bartın Batman Bayburt Bilecik Bingöl Bitlis Bolu Burdur Bursa Çanakkale Çankırı Çorum Denizli Diyarbakır Düzce Edirne Elazığ Erzincan Erzurum Eskişehir Gaziantep Giresun Gümüşhane Hakkari Hatay Iğdır Isparta İstanbul İzmir Kahramanmaraş Karabük Karaman Kars Kastamonu Kayseri Kilis Kırıkkale Kırklareli Kırşehir Kocaeli Konya Kütahya Malatya Manisa Mardin Mersin Muğla Muş Nevşehir Niğde Ordu Osmaniye Rize Sakarya Samsun Şanlıurfa Siirt Sinop Şırnak Sivas Tekirdağ Tokat Trabzon Tunceli Uşak Van Yalova Yozgat Zonguldak""".split())
# beden: {"boy": cm ya da {"Erkek": cm, "Kadın": cm}, "fark": [eksi kg, artı kg] ya da "vki": [en az, en çok]}. Kilo kuralı bilinmiyorsa ikisi de yazılmaz.
def beden_uygun(b):
    boy = b["boy"].values() if isinstance(b["boy"], dict) else [b["boy"]]
    aralik = lambda x, a, c: len(x) == 2 and a <= x[0] < x[1] <= c
    return (set(b) <= {"boy", "fark", "vki"} and not {"fark", "vki"} <= set(b) and boy and all(140 <= x <= 200 for x in boy)
        and (not isinstance(b["boy"], dict) or set(b["boy"]) <= {"Erkek", "Kadın"})
        and aralik(b.get("fark", [-10, 10]), -30, 30) and aralik(b.get("vki", [18, 27]), 15, 35))
v = json.load(open("ilanlar.json", encoding="utf-8"))
datetime.fromisoformat(v["guncelleme"])
idler = set()
for i in v["ilanlar"]:
    ad = i["id"]
    assert ad not in idler, f"{ad}: aynı id iki kez var"
    idler.add(ad)
    datetime.strptime(i.get("eklenme", ""), "%Y-%m-%d")  # listeye ilk eklendiği gün, YYYY-AA-GG; sonradan değişmez
    assert re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", i.get("eklenmeSaat", "")), f"{ad}: eklenmeSaat eksik. İlanın listeye girdiği İstanbul saatini SS:DD yaz, şu an {datetime.now(ZoneInfo('Europe/Istanbul')):%H:%M}"
    assert i["kadro"] > 0 and sum(d[1] for d in i["dagilim"]) == i["kadro"], f"{ad}: dağılım toplamı kadroya eşit değil"
    assert datetime.fromisoformat(i["bas"]) < datetime.fromisoformat(i["son"]), f"{ad}: tarihler hatalı"
    assert i["seviye"] and set(i["seviye"]) <= {"İlköğretim", "Lise", "Önlisans", "Lisans"}, f"{ad}: öğrenim düzeyi hatalı"
    # tur: "iskur" İŞKUR üzerinden alınan işçilerdir, uygulamada ayrı bölümde durur. Alan yoksa devlet ilanıdır.
    assert i.get("tur", "iskur") == "iskur", f"{ad}: tur yalnızca iskur olabilir, devlet ilanında yazılmaz"
    assert i["kpss"] != "istenmiyor" or (i.get("tur") == "iskur" and i["min"] == 0), f"{ad}: KPSS istenmiyor yalnızca İŞKUR ilanında yazılır"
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
        assert set(g) <= {"seviye", "min", "ad", "bolum", "cinsiyet", "dogum", "ehliyet", "guvenlik", "sertifika", "ek", "beden"}, f"{ad}: grupta bilinmeyen alan"
        assert "beden" not in g or beden_uygun(g["beden"]), f"{ad}: boy ve kilo kuralı hatalı"
        assert g["min"] >= 0 and g.get("bolum", ["*"]) and g.get("cinsiyet", "Erkek") in ("Erkek", "Kadın"), f"{ad}: grup hatalı"
        assert set(g.get("ehliyet", [])) <= {"A1", "A2", "A", "B", "BE", "C1", "C", "CE", "D1", "D", "DE", "G"}, f"{ad}: ehliyet hatalı"
        assert "sertifika" not in g or (g["sertifika"] and all(isinstance(x, str) and 3 <= len(x) <= 60 for x in g["sertifika"])), f"{ad}: sertifika hatalı"
        assert "guvenlik" not in g or (g["guvenlik"] and set(g["guvenlik"]) <= {"Silahlı", "Silahsız"}), f"{ad}: güvenlik kartı hatalı"
        d = g.get("dogum", [None, None])
        assert len(d) == 2 and [date.fromisoformat(x) for x in d if x] is not None, f"{ad}: doğum tarihi hatalı"
# İsteğe bağlı: sinav (sınav günü), iptal, taban (geçen merkezi yerleştirmenin resmi en düşük puanları).
for i in v["ilanlar"]:
    assert re.fullmatch(r"[a-zA-Z0-9-]{3,100}", i["id"]), f'{i["id"]}: id yalnızca harf, rakam ve tire olabilir'
    assert "sinav" not in i or date.fromisoformat(i["sinav"]), f'{i["id"]}: sınav günü hatalı'
    assert i.get("iptal", True) is True, f'{i["id"]}: iptal yalnızca true olabilir'
    if "taban" in i:
        t = i["taban"]
        assert t["donem"] and t["tarih"] and resmi(t["kaynak"]) and t["liste"] and all(x[0] in ("Lise", "Önlisans", "Lisans") and x[1] and 40 <= x[2] <= 100 for x in t["liste"]), f'{i["id"]}: taban puanlar hatalı'
# beklenen: ilanı henüz çıkmamış alımlar. İlan çıkınca "ilan" alanına listedeki id yazılır, bekleyenlere bildirim gider.
for b in v.get("beklenen", []):
    assert all(b[k] for k in ("id", "ad", "kisa", "kurum", "gecen")) and resmi(b["sayfa"]) and date.fromisoformat(b["bakildi"]), f'{b["id"]}: beklenen alım hatalı'
    assert "ilan" not in b or b["ilan"] in idler, f'{b["id"]}: bağlanan ilan listede yok'
    assert "beden" not in b or beden_uygun(b["beden"]), f'{b["id"]}: boy ve kilo kuralı hatalı'
# sonuclar: açıklanan sınav sonuçları; ilan listeden kalkmış olabilir.
for s in v.get("sonuclar", []):
    assert s["id"] and s["kurum"] and resmi(s["url"]) and date.fromisoformat(s["tarih"]), f'{s["id"]}: sonuç kaydı hatalı'
assert len({s["id"] for s in v.get("sonuclar", [])}) == len(v.get("sonuclar", [])), "bir sonuç iki kez var"
# Listeden kalkan ilanlar silinmez, arsiv.json içinde durur. Uygulama bu dosyayı okumaz.
arsiv = [i["id"] for i in json.load(open("arsiv.json", encoding="utf-8"))["ilanlar"]]
assert len(arsiv) == len(set(arsiv)) and not idler & set(arsiv), "bir ilan arşivde iki kez ya da hem listede hem arşivde"
# Tercih rehberi: rehber/<ilan id>.json. Ünvan toplamları tutmuyorsa yayına çıkmaz.
for i in v["ilanlar"]:
    if "rehber" not in i:
        continue
    assert i["rehber"] is True and Path(f'rehber/{i["id"]}.json').exists(), f'{i["id"]}: rehber dosyası yok'
for yol in sorted(Path("rehber").glob("*.json")):
    r = json.loads(yol.read_text(encoding="utf-8"))
    assert r["ilan"] == yol.stem and resmi(r["kaynak"]) and resmi(r["site"]) and datetime.fromisoformat(r["guncelleme"]), f"{yol}: üst alanlar hatalı"
    ilan = next((i for i in v["ilanlar"] if i["id"] == yol.stem), None)
    if ilan:
        assert sum(u["kadro"] for u in r["unvanlar"]) == ilan["kadro"], f"{yol}: kadro toplamı ilanla aynı değil"
    kodlar = [y[0] for u in r["unvanlar"] for y in u.get("yer", [])]
    assert len(kodlar) == len(set(kodlar)), f"{yol}: aynı ÖSYM kodu iki kez var"
    assert len({(u["duzey"], u["tam"]) for u in r["unvanlar"]}) == len(r["unvanlar"]), f"{yol}: ünvan iki kez var"
    for u in r["unvanlar"]:
        if "yer" in u:
            assert sum(y[4] for y in u["yer"]) == u["kadro"], f'{yol}: {u["tam"]} toplamı tutmuyor'
            assert {y[3] for y in u["yer"]} <= ILLER, f'{yol}: {u["tam"]} il adı hatalı'
t = json.load(open("takvim.json", encoding="utf-8"))
assert t["kaynak"].startswith("https://www.osym.gov.tr/")
for s in t["sinavlar"]:
    for a, b, c in s["asama"]:
        assert date.fromisoformat(b) <= date.fromisoformat(c), f'{s["id"]}: {a} tarihi hatalı'
print(len(idler), "ilan denetlendi, sorun yok")

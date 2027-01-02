#!/bin/sh
# Cloudflare derleme adımı: liste hatalıysa yayın durur, telefonlar son doğru listeyi görmeye devam eder.
set -e
python3 kontrol.py
mkdir -p yayin/rehber
cp ilanlar.json duyuru.json takvim.json osym.json memurlar.json _headers yayin/
cp rehber/*.json yayin/rehber/
cp gizlilik.html yayin/
# Web sitesi de aynı listelerden kurulur. Hata verse bile uygulamanın listeleri yayınlanır.
node site/yap.mjs yayin || echo "UYARI: web sitesi kurulamadı, yalnızca listeler yayınlanıyor"

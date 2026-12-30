#!/bin/sh
# Cloudflare derleme adımı: liste hatalıysa yayın durur, telefonlar son doğru listeyi görmeye devam eder.
set -e
python3 kontrol.py
mkdir -p yayin
cp ilanlar.json takvim.json _headers yayin/

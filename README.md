# Memur Alarmı ilan listesi

`ilanlar.json`, Memur Alarmı uygulamasının okuduğu kamu personel alımı listesidir.
Bilgiler özet niteliğindedir. Başvurmadan önce her ilanın `kaynak` alanındaki ilan metnini okuyun.
`ilanlar.json` değişince yeni ilanlar uygulamaya bildirim olarak gider (`bildir.mjs`).
Robot (`robot.mjs`), Kariyer Kapısı'nın resmî akışına 10 dakikada bir bakar; yeni duyurulan alımları `duyuru.json` dosyasına yazar ve bildirir.
Cloudflare'deki zamanlayıcı (`yedek.mjs`), robot geç kalırsa onu uyandırır.

Bu depo resmi bir kurum deposu değildir.

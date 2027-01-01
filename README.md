# Memur Alarmı ilan listesi

`ilanlar.json`, Memur Alarmı uygulamasının okuduğu kamu personel alımı listesidir.
Bilgiler özet niteliğindedir. Başvurmadan önce her ilanın `kaynak` alanındaki ilan metnini okuyun.
`ilanlar.json` değişince yeni ilanlar uygulamaya bildirim olarak gider (`bildir.mjs`).
Robot (`robot.mjs`), Kariyer Kapısı'nın resmî akışına 10 dakikada bir bakar; yeni duyurulan alımları `duyuru.json` dosyasına yazar ve bildirir.
Aynı robot (`iskur.mjs`) İŞKUR'un açık iş ilanlarından kamu işçi alımlarını okur, listede olmayanları `ilanlar.json` dosyasına ekler.
Web sitesi (`site/yap.mjs`) aynı listelerden kurulur ve her yayında yenilenir. Kurallar (`site/dosya/kural/`) uygulamadaki dosyaların kopyasıdır. Yazı tipi Figtree, lisansı `site/dosya/figtree-lisans.txt`.
Cloudflare'deki zamanlayıcı (`yedek.mjs`), robot geç kalırsa onu uyandırır.

Bu depo resmi bir kurum deposu değildir.

Yönetim paneli (`panel/`) sitenin `/panel` adresindedir. `admin` kullanıcısının şifresi Cloudflare'deki `PANEL_SIFRE` gizli değeridir; diğer kullanıcılar panelden eklenir ve Cloudflare'de (Durable Object `Uyeler`) saklanır. Değişikliği `ilanlar.json` dosyasına kayıt olarak yazar; kayıt mesajında `[sessiz]` varsa bildirim gitmez. Siteye dış betik (reklam gibi) eklenmeden önce panel ayrı bir alt adrese taşınmalıdır.

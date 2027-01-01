// Başvuru süreciyle ilgili sık sorulan sorular. Uygulama ve web sitesi aynı listeyi kullanır (memur-alarmi-veri/site/dosya/kural/sss.js bunun kopyasıdır).
// Kaynaklar: 2026-KPSS kılavuzları madde 1.11 (geçerlilik), İŞKUR sıkça sorulan sorular (5 gün, kura, ikamet, tek ilan), kurumların 4/B ilan metinleri.
const KARIYER = ['Kariyer Kapısı', 'https://kariyerkapisi.gov.tr/'], ISKUR = ['İŞKUR e-Şube', 'https://esube.iskur.gov.tr/'], OSYM = ['ÖSYM sonuç sayfası', 'https://sonuc.osym.gov.tr/'];
// [soru, cevap, sırayla yapılacaklar, link]
export const SORULAR = [
  ['Başvurudan önce', 'check', [
    ['Başvuruyu nereden yapacağım?', 'Alımın türüne göre değişir. İlanı açıp "Nasıl başvurulur?" düğmesine bas, o ilanın adımları ve resmî sayfası orada.', ['Bakanlık, üniversite ve çoğu kurum: Kariyer Kapısı', 'Merkezi yerleştirme: ÖSYM tercih ekranı', 'Belediye memur alımı: belediyenin formu, şahsen ya da postayla', 'İşçi alımı: İŞKUR']],
    ['Hangi belgeleri hazırlamalıyım?', 'Çoğu alımda bunlar istenir. Bazı ilanlar ek belge ister, ilanı oku.', ['Kimlik', 'KPSS sonuç belgesi', 'Diploma ya da e-Devlet mezuniyet belgesi', 'Adli sicil kaydı', 'Erkek adaylarda askerlik durum belgesi', 'İlanda yazıyorsa sertifika, ehliyet, hizmet dökümü']],
    ['KPSS puanım kaç yıl geçerli?', 'Sonucun açıklandığı günden başlayarak iki yıl. İki yıl dolduğunda yeni sınav yapılamamışsa, sıradaki sınavın sonucu açıklanana kadar sürer. Bazı ilanlar yalnız belli bir yılın puanını kabul eder.', null, OSYM],
    ['Hangi KPSS puanıma bakılır?', 'Memur ve sözleşmeli alımlarının çoğunda lisans için P3, önlisans için P93, lise için P94 kullanılır. Uzman ve müfettiş yardımcılığında bölümüne göre başka puan türleri istenir.'],
    ["KPSS'siz başvurabilir miyim?", "Evet, İŞKUR işçi alımlarının bir kısmında puan istenmez. Uygulamada İŞKUR İşçi Alımı sekmesinde KPSS'siz filtresini seç."],
  ]],
  ['Başvururken', 'send', [
    ["Kariyer Kapısı'nda nasıl başvururum?", 'Başvuru bitince başvuru numaranı gör, ekran görüntüsünü al.', ['e-Devlet ile giriş yap', 'İlanı bul, şartları sonuna kadar oku', 'Mezuniyet, KPSS ve iletişim bilgilerini kontrol et', 'İstenen belgeleri yükle', 'Onayla ve "Başvurularım" bölümünde göründüğüne bak'], KARIYER],
    ['Puanım ya da diplomam görünmüyor, ne yapayım?', 'Son günü bekleme, düzelmesi zaman alabilir.', ['Önce ÖSYM ve e-Devlet sayfalarında bilginin doğru olduğuna bak', 'Diploma eksikse üniversitenin öğrenci işlerini, lisede okulunu ara', 'Bilgi doğruysa ama başvuruda çıkmıyorsa ilanı veren kurumu ara', 'Hata ekranının görüntüsünü sakla'], OSYM],
    ['Birden fazla ilana başvurabilir miyim?', 'Farklı kurumların ilanlarına başvurabilirsin. Aynı ilanda ise çoğu kurum tek kadroya izin verir, ikinci başvuru hepsini geçersiz yapabilir. İŞKUR\'da aynı kurumun tarihleri çakışan ilanlarından yalnız birine başvurulur.'],
    ['İŞKUR işçi alımına nasıl başvururum?', 'İlanlar genelde 5 gün açık kalır. Adres şartında e-Devlet\'teki ikametine bakılır.', ["İŞKUR e-Şube'ye e-Devlet ile gir, Alo 170'i ara ya da İŞKUR'a git", 'Açık işlerde işyeri türünü Kamu seç', 'İlanın il ya da ilçe şartına bak', 'Başvur, başvurunun listende göründüğünü kontrol et'], ISKUR],
    ['Başvuru ücretli mi?', 'Kariyer Kapısı ve İŞKUR başvurusu ücretsizdir. ÖSYM sınav ve tercih ücretleri ayrıdır, yalnız ÖSYM\'nin gösterdiği yoldan ödenir. Bir kişinin hesabına para isteyen olursa gönderme, dolandırıcıdır.'],
    ['Yanlış başvurdum, değiştirebilir miyim?', 'Birçok ilanda süre bitmeden iptal edip yeniden başvurabilirsin. Süre dolunca değişiklik yapılamaz. Bilerek yanlış bilgi verme, atansan bile iptal edilir.'],
  ]],
  ['Başvurudan sonra', 'clock', [
    ['Sonuç nerede açıklanır?', 'Kurumun kendi sitesindeki duyurularda, Kariyer Kapısı başvurularında da "Başvurularım" bölümünde. Çoğu kurum tek tek haber vermez, duyuruyu senin takip etmen gerekir.'],
    ['Kazandım, şimdi ne yapacağım?', 'Süre ilanda ya da sonuç duyurusunda yazar. Geç kalırsan hakkın yedek adaya geçer.', ['Sonuç duyurusundaki belge listesini indir', 'Belgelerin aslını ve fotokopisini hazırla', 'Sağlık raporu isteniyorsa hemen randevu al', 'Süre dolmadan kuruma teslim et, teslim kaydını sakla']],
    ['Yedek kaldım, ne demek?', 'Kazananlardan vazgeçen ya da belgesi uymayan olursa sıra yedeklere gelir. Kurumun sitesine bakmaya devam et, yedeklere verilen süre de kısadır.'],
    ['İşçi alımında kura nasıl yapılır?', 'Kura noter önünde çekilir. Yeri ve saati ilanda ya da kurumun duyurusunda yazar. Kurada çıkmak işe girmek demek değildir, sonrasında belge kontrolü ve çoğu alımda sözlü ya da uygulamalı sınav vardır.'],
    ['Haksızlık olduğunu düşünüyorum, itiraz edebilir miyim?', 'Evet. İtiraz süresi ve yolu sonuç duyurusunda yazar, çoğu kez birkaç gündür. Dilekçeni yazılı ver ve kayıt numarasını al.'],
  ]],
];

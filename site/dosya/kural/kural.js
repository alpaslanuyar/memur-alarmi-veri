// Ekrandan bağımsız kurallar: tarih, durum, uygunluk, liste denetimi. Testleri test/ klasöründe.
export const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const GUN = 864e5;
// Türkiye yıl boyu UTC+3 kullanır; telefonun saat dilimi ne olursa olsun tarihler Türkiye saatiyle gösterilir.
const ist = (d) => new Date(new Date(d).getTime() + 3 * 36e5);
const gunNo = (d) => Math.floor(ist(d).getTime() / GUN);
const iki = (n) => String(n).padStart(2, '0');

export const sayi = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const tarih = (d) => { const t = ist(d); return `${t.getUTCDate()} ${AYLAR[t.getUTCMonth()]} ${t.getUTCFullYear()}`; };
export const saat = (d) => { const t = ist(d); return `${iki(t.getUTCHours())}.${iki(t.getUTCMinutes())}`; };

export function durum(i, simdi = Date.now()) {
  const bas = new Date(i.bas).getTime(), son = new Date(i.son).getTime();
  if (i.iptal) return { k: 'bitti', t: 'İptal edildi' };
  if (simdi > son) return { k: 'bitti', t: 'Süresi doldu' };
  if (simdi < bas) {
    const g = gunNo(bas) - gunNo(simdi);
    return g < 1 ? { k: 'acik', etiket: 'Bugün başlıyor', t: `Bugün ${saat(bas)} başlıyor` } : { k: 'yakin', t: `${g} gün sonra başlıyor` };
  }
  const g = gunNo(son) - gunNo(simdi);
  return { k: 'acik', etiket: g <= 3 ? 'Son günler' : 'Başvuru açık', t: g < 1 ? `Bugün ${saat(son)} son` : `${g} gün kaldı` };
}

export const kucuk = (s) => s.toLocaleLowerCase('tr');
export const sade = (s) => kucuk(s).replace(/\(.*?\)/g, ' ').replace(/[^a-zçğıöşü0-9]+/g, ' ').trim();
export const ILLER = ["Adana", "Adıyaman", "Afyonkarahisar", "Ağrı", "Aksaray", "Amasya", "Ankara", "Antalya", "Ardahan", "Artvin", "Aydın", "Balıkesir", "Bartın", "Batman", "Bayburt", "Bilecik", "Bingöl", "Bitlis", "Bolu", "Burdur", "Bursa", "Çanakkale", "Çankırı", "Çorum", "Denizli", "Diyarbakır", "Düzce", "Edirne", "Elazığ", "Erzincan", "Erzurum", "Eskişehir", "Gaziantep", "Giresun", "Gümüşhane", "Hakkari", "Hatay", "Iğdır", "Isparta", "İstanbul", "İzmir", "Kahramanmaraş", "Karabük", "Karaman", "Kars", "Kastamonu", "Kayseri", "Kilis", "Kırıkkale", "Kırklareli", "Kırşehir", "Kocaeli", "Konya", "Kütahya", "Malatya", "Manisa", "Mardin", "Mersin", "Muğla", "Muş", "Nevşehir", "Niğde", "Ordu", "Osmaniye", "Rize", "Sakarya", "Samsun", "Şanlıurfa", "Siirt", "Sinop", "Şırnak", "Sivas", "Tekirdağ", "Tokat", "Trabzon", "Tunceli", "Uşak", "Van", "Yalova", "Yozgat", "Zonguldak"];

// Her şart üç durumdan biridir: 'evet', 'hayir', 'sor'. İlanda veya profilde bilgi yoksa tahmin edilmez, 'sor' olur.
function bolumSarti(g, p) {
  const ad = 'Bölüm';
  if (!g.bolum) return { ad, d: 'sor', t: 'Resmi ilandan kontrol et' };
  if (g.bolum[0] === '*') return { ad, d: 'evet', t: `Her ${kucuk(g.seviye)} mezunu başvurabilir` };
  const b = sade(p.bolum || '');
  if (!b) return { ad, d: 'sor', t: 'Profiline bölümünü yaz' };
  const l = g.bolum.map(sade);
  if (l.includes(b)) return { ad, d: 'evet', t: `${p.bolum.trim()} listede var` };
  const yakin = g.bolum.find((x, n) => b.length > 3 && (` ${l[n]} `.includes(` ${b} `) || ` ${b} `.includes(` ${l[n]} `)));
  return yakin ? { ad, d: 'sor', t: `Listede ${yakin} var, resmi ilandan kontrol et` } : { ad, d: 'hayir', t: 'Bölümün listede yok, adı farklı yazılmışsa ilana bak' };
}
function yasSarti(g, p) {
  const ad = 'Yaş';
  if (!g.dogum) return { ad, d: 'sor', t: 'Resmi ilandan kontrol et' };
  const [ilk, son] = g.dogum;
  if (!ilk && !son) return { ad, d: 'evet', t: 'İlanda özel yaş sınırı yok' };
  const t = [ilk && `${tarih(ilk)} ve sonrası`, son && `${tarih(son)} ve öncesi`].filter(Boolean).join(', ') + ' doğumlular';
  const y = /^(19|20)\d\d$/.test(p.dogum || '') ? +p.dogum : 0;
  if (!y) return { ad, d: 'sor', t };
  // Yalnız doğum yılı bilinir. Yılın tamamı sınırın içindeyse evet, tamamı dışındaysa hayır, sınır yılıysa sor.
  if ((ilk && `${y}-12-31` < ilk) || (son && `${y}-01-01` > son)) return { ad, d: 'hayir', t };
  return { ad, d: (!ilk || `${y}-01-01` >= ilk) && (!son || `${y}-12-31` <= son) ? 'evet' : 'sor', t };
}
export const EHLIYET = ['A1', 'A2', 'A', 'B', 'BE', 'C1', 'C', 'CE', 'D1', 'D', 'DE', 'G'];
// Üst sınıf ehliyet, almak için şart olan alt sınıfları da kapsar.
const KAPSAR = { A2: ['A1'], A: ['A1', 'A2'], BE: ['B'], C1: ['B'], C: ['B', 'C1'], CE: ['B', 'BE', 'C1', 'C'], D1: ['B'], D: ['B', 'D1'], DE: ['B', 'BE', 'D1', 'D'] };
export const SIK_SERTIFIKA = ['Bilgisayar işletmenliği', 'F klavye, on parmak', 'Yabancı dil belgesi', 'İlk yardım', 'Hijyen eğitimi', 'Pedagojik formasyon', 'SRC belgesi', 'Ustalık belgesi'];
const SERTIFIKA = [...SIK_SERTIFIKA, 'Acil bakım hemşireliği', 'Aile danışmanlığı', 'Ameliyathane hemşireliği', 'Antrenörlük belgesi', 'Arama kurtarma', 'Arşivcilik', 'Asansör bakım onarım', 'Aşçılık belgesi', 'AutoCAD', 'Bilgisayar programcılığı', 'Bilgisayarlı muhasebe', 'Boyacılık belgesi', 'Cankurtaranlık', 'Çağrı merkezi', 'Çocuk bakımı', 'Çocuk gelişimi', 'Diksiyon', 'Diyaliz hemşireliği', 'Doğalgaz tesisatçılığı', 'Elektrik tesisatçılığı', 'Forklift operatörlüğü', 'Garsonluk', 'Grafik tasarım', 'Hasta kabul', 'Hasta ve yaşlı bakımı', 'İHA pilotluğu', 'İş güvenliği uzmanlığı', 'İş makinesi operatörlüğü', 'İşaret dili', 'İtfaiyecilik eğitimi', 'Kalfalık belgesi', 'Kalorifer ateşçiliği', 'Kaynakçılık belgesi', 'Klima ve soğutma', 'MYK mesleki yeterlilik belgesi', 'Ön muhasebe', 'Pastacılık', 'Psikoteknik belgesi', 'Radyasyondan korunma', 'Sıhhi tesisatçılık', 'Telsiz operatörlüğü', 'Temizlik görevlisi', 'Tıbbi sekreterlik', 'Usta öğreticilik', 'Vinç operatörlüğü', 'Web tasarımı', 'Yoğun bakım hemşireliği', 'Yüksekte çalışma'];
// Aynı belge farklı yazılabilir: "sertifikası" gibi ekler atılır, bilinen yazımlar tek ada bağlanır.
const EKLER = ['sertifika', 'sertifikası', 'belge', 'belgesi', 'eğitimi', 'kursu', 'mesleki'];
const AYNI = { 'bilgisayar işletmenliği': ['bilgisayar işletmeciliği', 'bilgisayar işletmeni', 'bilgisayar işletmenlik', 'bilgisayar işletmecilik'], 'f klavye on parmak': ['f klavye', 'f klavye kullanma', 'f klavye kullanımı', 'f klavye hızlı kullanma', 'f klavye hızlı yazma', 'hızlı klavye', 'hızlı klavye kullanma', 'on parmak', '10 parmak', 'on parmak klavye', 'on parmak f klavye', '10 parmak f klavye', 'f klavye 10 parmak'], 'yabancı dil': ['yds', 'yökdil', 'yabancı dil bilgisi'], 'ilk yardım': ['ilkyardım', 'ilk yardımcı'], 'iha pilotluğu': ['drone', 'drone pilotluğu'], hijyen: ['gıda hijyeni'] };
const ANA = Object.fromEntries(Object.entries(AYNI).flatMap(([ad, l]) => l.map((x) => [x, ad])));
const ozHesapla = (x) => { const s = sade(x).split(' ').filter((y) => !EKLER.includes(y)).join(' ') || sade(x); return ANA[s] || (/(^| )(f klavye|on parmak|10 parmak)( |$)/.test(s) ? 'f klavye on parmak' : s); };
// Türkçe harf çevirme telefonda yavaştır; her belge adı bir kez hesaplanıp saklanır.
const OZ = new Map();
export const sertifikaOzu = (x) => { let o = OZ.get(x); if (o === undefined) { o = ozHesapla(x); if (OZ.size > 500) OZ.clear(); OZ.set(x, o); } return o; };
export const sertifikaVar = (l, x) => (l || []).some((y) => sertifikaOzu(y) === sertifikaOzu(x));
const BELGELER = new WeakMap(); // aynı ilan listesi için bir kez hazırlanır, Profil her açılışta beklemez
export function sertifikalar(ilanlar) {
  if (BELGELER.has(ilanlar)) return BELGELER.get(ilanlar);
  const l = [], var_ = new Set();
  for (const x of [...SERTIFIKA, ...ilanlar.flatMap((i) => (i.grup || []).flatMap((g) => g.sertifika || []))]) { const o = sertifikaOzu(x); if (!var_.has(o)) { var_.add(o); l.push(x); } }
  l.sort((a, b) => a.localeCompare(b, 'tr')); BELGELER.set(ilanlar, l);
  return l;
}
// Yazılan metne uyan belgeler; tam karşılığı yoksa kişinin yazdığı ad da eklenebilir.
export function sertifikaBul(tum, ara, secili) {
  const q = sade(ara), o = sertifikaOzu(ara);
  if (!q) return { oneri: [], yeni: null };
  const tam = tum.find((x) => sertifikaOzu(x) === o), oneri = tum.filter((x) => x === tam || q.split(' ').every((w) => sade(x).includes(w))).sort((a, b) => (b === tam) - (a === tam)).filter((x) => !sertifikaVar(secili, x)).slice(0, 8);
  const ad = ara.trim().replace(/\s+/g, ' ').slice(0, 60);
  return { oneri, yeni: tam || q.length < 3 || sertifikaVar(secili, ara) ? null : ad.charAt(0).toLocaleUpperCase('tr') + ad.slice(1) };
}
function ehliyetSarti(g, p) {
  const ad = 'Ehliyet';
  if (!g.ehliyet) return { ad, d: 'sor', t: 'Resmi ilandan kontrol et' };
  if (!g.ehliyet.length) return { ad, d: 'evet', t: 'İlanda ehliyet istenmiyor' };
  const t = `${g.ehliyet.join(' veya ')} sınıfı`, e = p.ehliyet || [];
  if (!e.length) return { ad, d: 'sor', t };
  const var_ = e.some((x) => g.ehliyet.includes(x) || KAPSAR[x]?.some((y) => g.ehliyet.includes(y)));
  return { ad, d: var_ ? 'evet' : 'hayir', t };
}
// beden: { boy: cm ya da { Erkek, Kadın }, fark: [eksi, artı] (kilo ile boyun 1 metreden fazlası arasındaki kg), vki: [en az, en çok] }
const metre = (cm) => `${(cm / 100).toFixed(2).replace('.', ',')} m`, ondalik = (x) => String(Math.round(x * 10) / 10).replace('.', ',');
const olcu = (x, ilk, son) => { const n = parseFloat(String(x || '').replace(',', '.')); return n >= ilk && n <= son ? n : 0; };
export const boyu = (p) => olcu(p?.boy, 120, 230), kilosu = (p) => olcu(p?.kilo, 30, 250);
// Bu boy için kabul edilen kilo aralığı; kural yoksa null.
export const kiloAraligi = (b, boy) => (b.fark ? [boy - 100 + b.fark[0], boy - 100 + b.fark[1]] : b.vki ? [Math.ceil(b.vki[0] * (boy / 100) ** 2 * 10 - 1e-9) / 10, Math.floor(b.vki[1] * (boy / 100) ** 2 * 10 + 1e-9) / 10] : null);
export const boyYazi = (b) => (typeof b.boy === 'number' ? `En az ${metre(b.boy)}` : Object.entries(b.boy).map(([c, x], n) => `${n ? c.toLocaleLowerCase('tr') : c} en az ${metre(x)}`).join(', '));
export const kiloYazi = (b) => (b.fark ? (-b.fark[0] === b.fark[1] ? `Boyunun 1 metreden fazlası ile kilon arasında en çok ${b.fark[1]} kg fark` : `Boyunun son iki rakamından en çok ${-b.fark[0]} kg az, ${b.fark[1]} kg fazla`) : b.vki ? `Beden kitle endeksi ${b.vki[0]} ile ${b.vki[1]} arası` : 'Kilo kuralını resmi ilandan kontrol et');
export function bedenSarti(b, p, cinsiyet) {
  const boy = boyu(p), kilo = kilosu(p), en = typeof b.boy === 'number' ? b.boy : b.boy[cinsiyet || p?.cinsiyet], a = boy ? kiloAraligi(b, boy) : null;
  return [
    { ad: 'Boy', d: !boy || !en ? 'sor' : boy >= en ? 'evet' : 'hayir', t: `${en ? `En az ${metre(en)}` : boyYazi(b)}${boy ? `, senin boyun ${metre(boy)}` : ''}` },
    { ad: 'Kilo', d: !a || !kilo ? 'sor' : kilo >= a[0] && kilo <= a[1] ? 'evet' : 'hayir', t: a ? `${metre(boy)} boya ${ondalik(a[0])}-${ondalik(a[1])} kg arası${kilo ? `, senin kilon ${ondalik(kilo)} kg` : ''}` : kiloYazi(b) },
  ];
}
const bedenGecerli = (b) => !!b && (b.boy > 0 || (!!b.boy && typeof b.boy === 'object' && Object.keys(b.boy).length > 0 && Object.entries(b.boy).every(([c, x]) => ['Erkek', 'Kadın'].includes(c) && x > 0))) && [b.fark, b.vki].every((x) => x === undefined || (Array.isArray(x) && x.length === 2 && x.every((y) => typeof y === 'number') && x[0] < x[1]));
// İlandaki farklı boy ve kilo kuralları, tekrarsız.
export const bedenler = (i) => [...new Map((i.grup || []).filter((g) => g.beden).map((g) => [JSON.stringify([g.beden, typeof g.beden.boy === 'number' ? g.cinsiyet : 0]), { ad: g.ad, beden: g.beden, cinsiyet: typeof g.beden.boy === 'number' ? g.cinsiyet : undefined }])).values()];
// guvenlik: ilanın kabul ettiği kart türleri. Silahlı kartı olan silahsız kart istenen işe de başvurabilir.
export const kartUyar = (kabul, kart) => kabul.includes(kart) || (kart === 'Silahlı' && kabul.includes('Silahsız'));
function guvenlikSarti(g, p) {
  const t = g.guvenlik.length > 1 ? 'Silahlı veya silahsız, geçerli kart' : `${g.guvenlik[0]} kart, geçerli olmalı`;
  return { ad: 'Güvenlik kartı', d: !p.guvenlik ? 'sor' : kartUyar(g.guvenlik, p.guvenlik) ? 'evet' : 'hayir', t };
}
// tur: 'iskur' olanlar İŞKUR üzerinden alınan işçiler, alan yoksa devlet ilanıdır.
export const iskurMu = (i) => i.tur === 'iskur';
export const kpssYok = (i) => i.kpss === 'istenmiyor';
export const guvenlikIlani = (i) => [...new Set((i.grup || []).flatMap((g) => g.guvenlik || []))];
function grupSartlari(i, g, p) {
  const puan = parseFloat(String(p.puan || '').replace(',', '.')), s = [bolumSarti(g, p)];
  s.push(kpssYok(i) ? { ad: 'KPSS', d: 'evet', t: 'KPSS puanı istenmiyor' } : !g.min ? { ad: 'KPSS', d: 'sor', t: 'Taban puan yok, sıralamaya göre' } : { ad: 'KPSS', d: !puan ? 'sor' : puan >= g.min ? 'evet' : 'hayir', t: `En az ${g.min}${puan ? `, senin puanın ${p.puan}` : ''}` });
  s.push(yasSarti(g, p), ehliyetSarti(g, p));
  if (g.cinsiyet) s.push({ ad: 'Cinsiyet', d: !p.cinsiyet ? 'sor' : p.cinsiyet === g.cinsiyet ? 'evet' : 'hayir', t: `${g.cinsiyet} adaylar` });
  if (g.beden) s.push(...bedenSarti(g.beden, p, g.cinsiyet));
  if (g.guvenlik) s.push(guvenlikSarti(g, p));
  // Profilde işaretli değilse "yok" sayılmaz, kişi eklemeyi unutmuş olabilir.
  for (const x of g.sertifika || []) s.push({ ad: 'Sertifika', d: sertifikaVar(p.sertifika, x) ? 'evet' : 'sor', t: sertifikaVar(p.sertifika, x) ? x : `${x} isteniyor, varsa profiline ekle` });
  for (const x of (g.ek || []).filter((y) => !g.beden || !/^Boy (en az|ve kilo şartı)/.test(y))) s.push({ ad: 'Ayrıca', d: 'sor', t: x });
  return s;
}
const say = (s, d) => s.filter((x) => x.d === d).length;
// Bir ilanda birden çok kadro grubu olabilir; profile en çok uyan grup gösterilir.
export function uyum(i, p) {
  if (!p?.seviye) return null;
  if (!i.seviye.includes(p.seviye)) return { uygun: false, t: `Yalnız ${i.seviye.join(', ')} mezunları için`, sartlar: [{ ad: 'Öğrenim', d: 'hayir', t: `${i.seviye.join(', ')} isteniyor, profilinde ${p.seviye} yazıyor` }] };
  const gruplar = i.grup?.filter((g) => g.seviye === p.seviye);
  const g = (gruplar?.length ? gruplar : [{ seviye: p.seviye, min: i.min }]).map((x) => ({ ad: x.ad, s: grupSartlari(i, x, p) }))
    .sort((a, b) => say(a.s, 'hayir') - say(b.s, 'hayir') || say(a.s, 'sor') - say(b.s, 'sor'))[0];
  const sartlar = [{ ad: 'Öğrenim', d: 'evet', t: p.seviye }, ...g.s], red = sartlar.find((x) => x.d === 'hayir' && x.ad !== 'Kilo'), kilo = sartlar.some((x) => x.d === 'hayir' && x.ad === 'Kilo'), sor = say(sartlar, 'sor');
  const RED = { 'Bölüm': 'Bölümün listede yok', KPSS: 'Puanın yetmiyor', 'Yaş': 'Yaş şartı uymuyor', Ehliyet: 'Ehliyetin uymuyor', Cinsiyet: 'Cinsiyet şartı uymuyor', Boy: 'Boy şartı uymuyor', 'Güvenlik kartı': 'Güvenlik kartın uymuyor' };
  return { uygun: !red, ad: g.ad, sartlar, sor: sor + (kilo ? 1 : 0), t: red ? RED[red.ad] : kilo ? 'Kilo şartına bak' : sor ? `${say(sartlar, 'evet')} şart uyuyor, ${sor} şarta bak` : 'Kontrol ettiğimiz şartlar uyuyor' };
}
export const ilYazi = (i) => (!i.iller ? 'Görev yeri ilanda' : i.iller.length > 2 ? `${i.iller.length} il` : i.iller.join(', '));
// İli yazılmamış ilanlar elenmez; aksi halde aday ilanı hiç göremez.
export const ildeMi = (i, iller) => !iller?.length || !i.iller || i.iller[0] === 'Türkiye geneli' || i.iller.some((x) => iller.includes(x));
export function eklendi(i, simdi = Date.now()) {
  if (!i.eklenme) return '';
  const g = gunNo(simdi) - gunNo(i.eklenme);
  const s = i.eklenmeSaat ? `, ${i.eklenmeSaat.replace(':', '.')}` : '';
  return g <= 0 ? `Bugün eklendi${s}` : g === 1 ? `Dün eklendi${s}` : `${kisaTarih(i.eklenme, i.eklenme)}${EK[AYLAR[ist(i.eklenme).getUTCMonth()]]} eklendi`;
}
const EK = { Ocak: "'ta", 'Şubat': "'ta", Mart: "'ta", Nisan: "'da", 'Mayıs': "'ta", Haziran: "'da", Temmuz: "'da", 'Ağustos': "'ta", 'Eylül': "'de", Ekim: "'de", 'Kasım': "'da", 'Aralık': "'ta" };
export function paylasMetni(i) {
  return `${i.kurum} ${sayi(i.kadro)} kadro: ${i.unvan}\n${i.seviye.join(', ')}, KPSS ${i.kpss}${i.min ? `, en az ${i.min}` : ''}\nSon başvuru: ${tarih(i.son)}, ${saat(i.son)}\n\n${resmiLink(i.kaynak) ? `Resmi ilan: ${i.kaynak}` : `Başvuru sayfası: ${i.basvuru}`}\nMemur Alarmı uygulamasından gönderildi`;
}

// Sınav takvimi. Tarihler YYYY-MM-DD, kaynak ÖSYM.
export const kisaTarih = (a, b, yil) => { const x = ist(a), y = ist(b), s = yil ? ` ${y.getUTCFullYear()}` : ''; return a === b ? `${x.getUTCDate()} ${AYLAR[x.getUTCMonth()]}${s}` : x.getUTCMonth() === y.getUTCMonth() ? `${x.getUTCDate()}-${y.getUTCDate()} ${AYLAR[x.getUTCMonth()]}${s}` : `${x.getUTCDate()} ${AYLAR[x.getUTCMonth()]} - ${y.getUTCDate()} ${AYLAR[y.getUTCMonth()]}${s}`; };
export function siradaki(s, simdi = Date.now()) {
  const g = gunNo(simdi), a = s.asama.find((x) => gunNo(x[2]) >= g);
  if (!a) return null;
  const kalan = gunNo(a[1]) - g;
  return kalan > 0 ? { asama: a, kalan, t: `Sıradaki: ${kucuk(a[0])}`, buyuk: `${kalan} gün` } : { asama: a, kalan: 0, t: a[0], buyuk: gunNo(a[2]) === g ? (a[1] === a[2] ? 'Bugün' : 'Bugün son gün') : 'Şimdi açık' };
}
export function sinavHatirlatmalar(s, simdi = Date.now()) {
  const an = (t, once, sa) => (gunNo(t) - once) * GUN + (sa - 3) * 36e5;
  return s.asama.flatMap(([ad, b, c]) => (/başvuru/i.test(ad)
    ? [{ zaman: an(b, 0, 10), baslik: `${s.ad}: ${kucuk(ad)} bugün başlıyor` }, ...(b === c ? [] : [{ zaman: an(c, 0, 9), baslik: `${s.ad}: ${kucuk(ad)} bugün bitiyor` }])]
    : [{ zaman: an(b, 1, 10), baslik: `${s.ad}: yarın ${kucuk(ad)}` }]).map((x) => ({ ...x, govde: `${ad}: ${kisaTarih(b, c, true)}. Saati ÖSYM sayfasından kontrol et.` })))
    .filter((h) => h.zaman > simdi);
}
const gunMu = (x) => /^\d{4}-\d\d-\d\d$/.test(x) && !isNaN(new Date(x));
export function takvimDenetle(v) {
  if (!v || isNaN(new Date(v.guncelleme)) || !resmiLink(v.kaynak) || !Array.isArray(v.sinavlar)) return null;
  const b = v.bekleyen;
  if (b && !(metin(b.ad) && metin(b.not) && b.yil > 2000 && Array.isArray(b.son) && b.son.every((x) => metin(x?.[0]) && gunMu(x[1])))) return null;
  const sinavlar = v.sinavlar.filter((s) => metin(s?.id) && metin(s.ad) && Array.isArray(s.seviye) && Array.isArray(s.asama) && s.asama.length && s.asama.every((a) => metin(a?.[0]) && gunMu(a[1]) && gunMu(a[2])));
  return sinavlar.length || b ? { ...v, sinavlar } : null;
}
// ÖSYM sonuç duyuruları: memur-alarmi-veri/osym.json
export function sonucDenetle(v) {
  if (!v || isNaN(new Date(v.guncelleme)) || !Array.isArray(v.sonuclar)) return null;
  return { guncelleme: v.guncelleme, sonuclar: v.sonuclar.filter((x) => metin(x?.id) && metin(x.ad) && gunMu(x.tarih) && typeof x.url === 'string' && x.url.startsWith('https://www.osym.gov.tr/') && (x.ek === undefined || metin(x.ek))).sort((a, b) => b.tarih.localeCompare(a.tarih)) };
}
export const tazeSonuc = (v, simdi = Date.now()) => (v?.sonuclar || []).filter((x) => { const g = gunNo(simdi) - gunNo(x.tarih); return g >= 0 && g < 3; });
export const sonucAdi = (x) => `${x.ad}${x.tur === 'yerlestirme' ? ' tercih sonucu' : ' sonucu'}`;
// Kullanıcı ayrıca seçmediyse yeni ilan bildirimi açık olana ÖSYM sonuçları da gelir.
export const osymAcik = (kisi) => kisi.osym ?? kisi.yeni !== 'Kapalı';
// İlanın listeye girdiği an. Saat yazmıyorsa günün başı sayılır.
export const eklenmeAni = (i) => (i.eklenme ? new Date(`${i.eklenme}T${i.eklenmeSaat || '00:00'}:00+03:00`).getTime() : 0);
export const yeniMi = (i, simdi = Date.now()) => gunNo(eklenmeAni(i)) === gunNo(simdi); // bugün eklenen
const SIRA = {
  yeni: (a, b) => eklenmeAni(b) - eklenmeAni(a),
  son: (a, b, simdi) => (durum(a, simdi).k === 'yakin') - (durum(b, simdi).k === 'yakin') || new Date(a.son) - new Date(b.son),
  kisi: (a, b, simdi) => (durum(a, simdi).k === 'yakin') - (durum(b, simdi).k === 'yakin'),
};
export function suz(ilanlar, { filtre, ara, profil, iller, kart, tur, sirala = 'kisi' }, simdi = Date.now()) {
  const q = kucuk(ara.trim());
  return ilanlar
    .filter((i) => durum(i, simdi).k !== 'bitti')
    .filter((i) => !tur || iskurMu(i) === (tur === 'iskur'))
    .filter((i) => filtre === 'Tümü' || (filtre === "KPSS'siz" && kpssYok(i)) || (filtre === 'Bana uygun' ? uyum(i, profil)?.uygun : filtre === 'Güvenlik' ? guvenlikIlani(i).length && (!kart || kartUyar(guvenlikIlani(i), kart)) : i.seviye.includes(filtre)))
    .filter((i) => kucuk([i.kurum, i.unvan, ...i.dagilim.map((d) => d[0]), ...(i.iller || []), ...(i.grup || []).flatMap((g) => [...(g.bolum || []), ...(g.sertifika || [])])].join(' ')).includes(q))
    .filter((i) => ildeMi(i, iller))
    .sort((a, b) => SIRA[sirala](a, b, simdi) || b.kadro - a.kadro);
}
// Kariyer Kapısı'nda duyurulan ama ayrıntısı daha listeye girmemiş alımlar. Dosyayı memur-alarmi-veri/robot.mjs yazar.
const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/;
export function duyuruDenetle(v) {
  if (!v || isNaN(new Date(v.guncelleme)) || !Array.isArray(v.duyurular)) return null;
  return { guncelleme: v.guncelleme, duyurular: v.duyurular.filter((x) => !!x && x.goster === true && UUID.test(x.id) && metin(x.kurum) && metin(x.ad) && !isNaN(new Date(x.bas)) && !isNaN(new Date(x.goruldu))) };
}
// Son 7 günde eklenen açık ilanlar ve yeni duyurular, en yenisi üstte.
export function yeniler(liste, duyuru, simdi = Date.now()) {
  const l = [
    ...liste.ilanlar.filter((i) => durum(i, simdi).k !== 'bitti').map((i) => ({ id: i.id, i, kurum: i.kurum, ad: i.unvan, an: eklenmeAni(i), kadro: i.kadro })),
    ...(duyuru?.duyurular || []).map((x) => ({ id: x.id, kurum: x.kurum, ad: x.ad, bas: x.bas, an: new Date(x.goruldu).getTime(), kadro: 0, url: `https://kariyerkapisi.gov.tr/IlanDetay?i=${x.id}` })),
  ];
  return l.filter((x) => simdi - x.an < 7 * GUN).map((x) => ({ ...x, yeni: gunNo(x.an) === gunNo(simdi) })).sort((a, b) => b.an - a.an || b.kadro - a.kadro);
}
export function yeniGunleri(l, simdi = Date.now()) {
  const g = new Map();
  for (const x of l) { const f = gunNo(simdi) - gunNo(x.an), ad = f < 1 ? 'Bugün' : f === 1 ? 'Dün' : kisaTarih(x.an, x.an); g.set(ad, [...(g.get(ad) || []), x]); }
  return [...g];
}

// Yalnızca bu sitelere link açılır. Liste ele geçirilse bile sahte bir siteye yönlendiremez.
// Aynı kural memur-alarmi-veri/kontrol.py içinde de var, birlikte değiştirilmeli.
const RESMI = ['.gov.tr', '.bel.tr', '.edu.tr', '.pol.tr'];
const HABER = ['www.memurlar.net', 'ilan.memurlar.net', 'www.aa.com.tr', 'www.yenisafak.com'];
const alan = (u) => (typeof u === 'string' && /^https:\/\/([a-z0-9.-]+)(?:[/?#][^\s\\]*)?$/.exec(u)?.[1]) || '';
export const resmiLink = (u) => RESMI.some((r) => alan(u).endsWith(r));
export const izinliLink = (u) => resmiLink(u) || HABER.includes(alan(u));
// Başvurudan önce bir kez bakılacaklar. Kimlikler kayıtta tutulur, değiştirilmez.
const EDEVLET = 'https://www.turkiye.gov.tr/', KARIYER = 'https://kariyerkapisi.gov.tr/';
export const hazirlik = (p) => [
  { id: 'kpss', ad: 'KPSS puanım Kariyer Kapısı\'nda görünüyor', nasil: 'e-Devlet ile gir, puanın listede mi bak. KPSS\'siz işçi alımları için gerekmez.', yer: 'Kariyer Kapısı', url: KARIYER, yoksa: 'Önce ÖSYM sonuç sayfasında puanının doğru olduğuna bak. Doğruysa ilanı veren kurumu ara ve ekran görüntüsünü sakla. Son günü bekleme, düzelmesi zaman alabilir.' },
  { id: 'diploma', ad: 'Mezuniyet bilgim e-Devlet\'te doğru', nasil: 'Okul, bölüm ve mezuniyet tarihi diplomandakiyle aynı olmalı.', yer: 'e-Devlet', url: EDEVLET + (p?.seviye === 'İlköğretim' ? '' : p?.seviye === 'Lise' ? 'milli-egitim-lise-mezuniyet-belgesi-sorgulama' : 'yuksekogretim-mezun-belgesi-sorgulama'),
    yoksa: p?.seviye === 'İlköğretim' ? 'Mezun olduğun okula ya da İl Milli Eğitim Müdürlüğü\'ne başvur.' : p?.seviye === 'Lise' ? 'e-Devlet yalnız 2008 sonrası lise mezunlarına belge veriyor. Daha eskiysen diplomanı hazır tut. Yeniysen okuluna ya da İl Milli Eğitim Müdürlüğü\'ne başvur.' : 'Üniversitenin öğrenci işlerine başvur, kaydını onlar düzeltir.' },
  { id: 'sicil', ad: 'Adli sicil kaydımı alabiliyorum', nasil: 'Resmî kuruma verilmek üzere belge oluştur.', yer: 'e-Devlet', url: EDEVLET + 'adli-sicil-kaydi' },
  p?.cinsiyet === 'Kadın' ? null : { id: 'asker', ad: 'Askerlik durumum doğru görünüyor', nasil: 'Erkek adaylar için. Yapıldı, tecilli ya da muaf yazmalı.', yer: 'e-Devlet', url: EDEVLET + 'mill-savunma-askerligim', yoksa: 'Askerlik şubene başvur.' },
  { id: 'iletisim', ad: 'Telefonum ve e-postam güncel', nasil: 'Kurum sana buradan ulaşır, eski numara sınavı kaçırtır.', yer: 'e-Devlet', url: EDEVLET },
  { id: 'foto', ad: 'Vesikalık fotoğrafım telefonumda', nasil: 'Son 6 ayda çekilmiş, düz zeminde. Bazı ilanlar yüklemeni ister.' },
].filter(Boolean);
export const hazirSayisi = (kisi) => hazirlik(kisi.profil).filter((x) => kisi.hazir.includes(x.id)).length;
const dizi = (x) => Array.isArray(x) && x.every(metin);
// Eşleştirme alanları isteğe bağlıdır. Biri bozuksa ilan silinmez, yalnızca o alan atılır.
const grupGecerli = (g) => !!g && metin(g.seviye) && typeof g.min === 'number' && [g.bolum, g.ehliyet, g.ek, g.guvenlik, g.sertifika].every((x) => x === undefined || dizi(x)) && g.guvenlik?.length !== 0 && g.bolum?.length !== 0
  && [g.ad, g.cinsiyet].every((x) => x === undefined || metin(x)) && (g.beden === undefined || bedenGecerli(g.beden)) && (g.dogum === undefined || (Array.isArray(g.dogum) && g.dogum.length === 2 && g.dogum.every((x) => x === null || gunMu(x))));
const temizle = ({ grup, iller, eklenme, eklenmeSaat, tur, sinav, taban, iptal, ...i }) => ({ ...i, ...(gunMu(sinav) ? { sinav } : {}), ...(iptal === true ? { iptal } : {}), ...(tabanGecerli(taban) ? { taban } : {}), ...(tur === 'iskur' ? { tur } : {}), ...(dizi(iller) && iller.length ? { iller } : {}), ...(gunMu(eklenme) ? { eklenme, ...(/^([01]\d|2[0-3]):[0-5]\d$/.test(eklenmeSaat) ? { eklenmeSaat } : {}) } : {}), ...(Array.isArray(grup) && grup.length && grup.every(grupGecerli) ? { grup } : {}) });
const tabanGecerli = (t) => !!t && metin(t.donem) && metin(t.tarih) && resmiLink(t.kaynak) && Array.isArray(t.liste) && t.liste.length > 0 && t.liste.every((x) => Array.isArray(x) && metin(x[0]) && metin(x[1]) && x[2] >= 40 && x[2] <= 100);
const metin = (s) => typeof s === 'string' && s.length > 0;
function gecerli(i) {
  return !!i && [i.id, i.kurum, i.unvan, i.statu, i.kpss, i.kaynakAd].every(metin) && i.kadro > 0 && typeof i.min === 'number'
    && !isNaN(new Date(i.bas)) && !isNaN(new Date(i.son)) && resmiLink(i.basvuru) && izinliLink(i.kaynak)
    && [i.seviye, i.dagilim, i.sart, i.adim].every(Array.isArray) && i.seviye.every(metin) && i.sart.every(metin) && i.adim.every(metin)
    && i.dagilim.every((d) => Array.isArray(d) && metin(d[0]) && d[1] > 0);
}
// Bozuk bir kayıt tüm uygulamayı düşürmesin: geçersiz ilan atlanır, hiç geçerli ilan yoksa null döner.
export function denetle(v) {
  if (!v || !Array.isArray(v.ilanlar) || isNaN(new Date(v.guncelleme))) return null;
  const ilanlar = v.ilanlar.filter(gecerli).map(temizle);
  const beklenen = (Array.isArray(v.beklenen) ? v.beklenen : []).filter(beklenenGecerli);
  // Açıklanan sonuçlar: ilan listeden kalksa da başvuran kişi görür.
  const sonuclar = (Array.isArray(v.sonuclar) ? v.sonuclar : []).filter((x) => !!x && [x.id, x.kurum].every(metin) && resmiLink(x.url) && gunMu(x.tarih));
  return ilanlar.length ? { guncelleme: v.guncelleme, ilanlar, ...(beklenen.length ? { beklenen } : {}), ...(sonuclar.length ? { sonuclar } : {}) } : null;
}
// Henüz ilanı çıkmamış alımlar. ilan: ilan çıkınca listedeki kimliği yazılır.
const beklenenGecerli = (x) => !!x && [x.id, x.ad, x.kisa, x.kurum, x.gecen].every(metin) && resmiLink(x.sayfa) && gunMu(x.bakildi) && (x.beden === undefined || bedenGecerli(x.beden)) && (x.ilan === undefined || metin(x.ilan));
// İlanı çıkıp süresi biten veya listeden kalkan satır gösterilmez.
export const beklenenler = (liste, simdi = Date.now()) => (liste.beklenen || []).map((x) => {
  if (!x.ilan) return x;
  const i = liste.ilanlar.find((y) => y.id === x.ilan);
  return i && durum(i, simdi).k !== 'bitti' ? { ...x, cikti: true } : null;
}).filter(Boolean);

// Telefonun abone olacağı Firebase konusu. Gönderen taraf: memur-alarmi-veri/bildir.mjs
const KONU = { 'İlköğretim': 'ilan-ilkogretim', Lise: 'ilan-lise', 'Önlisans': 'ilan-onlisans', Lisans: 'ilan-lisans' };
export const konu = (secim, profil) => (secim === 'Kapalı' ? null : (secim === 'Bana uygun' && KONU[profil?.seviye]) || 'ilan-hepsi');

// Telefonun katılacağı bütün konular: yeni ilan (en çok biri), beklenen alımlar, takip edilen ve başvurulan ilanlar.
export function konular(kisi, liste, simdi = Date.now()) {
  const ilk = konu(kisi.yeni, kisi.profil), bitmemis = new Set((liste?.ilanlar || []).filter((i) => durum(i, simdi).k !== 'bitti').map((i) => i.id));
  const ilan = [...new Set([...kisi.basvuru.filter((id) => !kisi.surec[id]?.bitti), ...kisi.takip.filter((id) => bitmemis.has(id))])].slice(-100);
  return [...(ilk ? [ilk] : []), ...(osymAcik(kisi) ? ['osym-sonuc'] : []), ...kisi.beklenen.map((id) => `beklenen-${id}`), ...ilan.map((id) => `takip-${id}`)].filter((x) => /^[a-zA-Z0-9-]{1,120}$/.test(x)).sort();
}

// Takip edilen ilan için hatırlatma zamanları: 3 gün ve 1 gün önce saat 10.00, son gün saat 09.00.
// Süre 15.00 ya da sonrasında doluyorsa son 3 saatte de. Son dakikada takibe alınana son 1 saatte haber verilir, yoksa hiç hatırlatma kalmazdı.
export function hatirlatmalar(i, simdi = Date.now()) {
  const gunBasi = gunNo(i.son) * GUN - 3 * 36e5, bitis = new Date(i.son).getTime();
  const l = [[3, 10, 'Son 3 gün'], [1, 10, 'Yarın son gün'], [0, 9, 'Bugün son gün']]
    .map(([once, s, baslik]) => [gunBasi - once * GUN + s * 36e5, baslik])
    .concat(i.rehber || bitis - gunBasi >= 15 * 36e5 ? [[bitis - 3 * 36e5, i.rehber ? 'Tercih için son 3 saat' : 'Son 3 saat']] : [])
    .concat([[bitis - 36e5, 'Son 1 saat']])
    .map(([zaman, baslik]) => ({ zaman, baslik: `${baslik}: ${i.kurum}`, govde: `${i.unvan} başvurusu ${tarih(i.son)} saat ${saat(i.son)} itibarıyla bitiyor.` }))
    .filter((h) => h.zaman > simdi && h.zaman < bitis);
  return l.length > 1 ? l.slice(0, -1) : l;
}
// Telefonda kurulu hatırlatmaları istenenlerle karşılaştırır. Aynı olana dokunulmaz.
// Android hatırlatmayı geciktirebilir: saati yeni geçmiş ama henüz çıkmamış olan silinmez, yoksa uygulamayı açmak onu yok ederdi.
// sahip: takipteki ilan ve sınavların kimlikleri.
export const hatirlatKimlik = (x) => `h|${x.id}|${x.zaman}`;
export function kurulumFarki(mevcut, istenen, sahip, simdi = Date.now()) {
  const ist = new Map(istenen.map((x) => [hatirlatKimlik(x), x]));
  const gecikti = (k) => { const [t, id, z] = k.split('|'), g = simdi - Number(z); return t === 'h' && g >= 0 && g < 12 * 36e5 && sahip.includes(id); };
  return { sil: mevcut.filter((k) => !k.startsWith('deneme') && !ist.has(k) && !gecikti(k)), kur: [...ist].filter(([k]) => !mevcut.includes(k)).map(([kimlik, x]) => ({ ...x, kimlik })) };
}
const saatli = (t) => { const d = new Date(t).toISOString(); return `${tarih(d)}, ${saat(d)}`; };
export const ilkHatirlatma = (i, simdi = Date.now()) => { const h = hatirlatmalar(i, simdi); return h.length ? saatli(Math.min(...h.map((x) => x.zaman))) : null; };

// Tercih rehberi yalnızca ilan açıkken görünür. Kişinin yaptığı liste telefonda kalır.
export const rehberAcik = (i, simdi = Date.now()) => i?.rehber === true && /^[a-z0-9-]+$/.test(i.id) && durum(i, simdi).k !== 'bitti';

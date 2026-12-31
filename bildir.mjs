// Listeye yeni eklenen ilanlar için telefonlara bildirim gönderir. .github/workflows/bildir.yml çalıştırır.
// Kullanım: node bildir.mjs eski.json yeni.json
//   node bildir.mjs --songun ilanlar.json   |   node bildir.mjs --haftalik ilanlar.json   |   node bildir.mjs --deneme herkes   |   BASLIK=.. METIN=.. node bildir.mjs --kendi lise
import { createSign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const PROJE = 'memur-alarmi';
const KONU = { 'ilan-hepsi': null, 'ilan-ilkogretim': 'İlköğretim', 'ilan-lise': 'Lise', 'ilan-onlisans': 'Önlisans', 'ilan-lisans': 'Lisans' };
const sayi = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const gun = (d) => new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'long' }).format(new Date(d));

// Her konuya en fazla bir bildirim gider; aynı sabah gelen ilanlar tek bildirimde toplanır.
export function mesajlar(eski, yeni, simdi = Date.now()) {
  const var_ = new Set(eski.ilanlar.map((i) => i.id));
  const ilk = yeni.ilanlar.filter((i) => !var_.has(i.id) && new Date(i.son).getTime() > simdi).sort((a, b) => b.kadro - a.kadro);
  if (ilk.length > 20) throw new Error(`${ilk.length} yeni ilan görünüyor, bu olağan dışı. Bildirim gönderilmedi, listeyi kontrol et.`);
  return Object.entries(KONU).flatMap(([konu, seviye]) => {
    const l = ilk.filter((i) => !seviye || i.seviye.includes(seviye));
    if (!l.length) return [];
    if (l.length === 1) {
      const i = l[0];
      return [{ konu, baslik: `Yeni ilan: ${i.kurum}`, govde: `${sayi(i.kadro)} kadro, ${i.unvan}. Başvuru ${gun(i.bas)} - ${gun(i.son)}.`, id: i.id }];
    }
    const ad = l.slice(0, 3).map((i) => `${i.kurum} (${sayi(i.kadro)})`).join(', ');
    return [{ konu, sayfa: 'yeni', baslik: `${l.length} yeni ilan var`, govde: ad + (l.length > 3 ? ` ve ${l.length - 3} ilan daha` : '') }];
  });
}
// Yarın başvurusu biten ilanlar. Herkes kendi öğrenim konusundan, tek bildirim alır.
const gunNo = (d) => new Date(d).toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
export function sonGun(liste, simdi = Date.now()) {
  const yarin = gunNo(simdi + 86400000);
  const biten = liste.ilanlar.filter((i) => gunNo(i.son) === yarin && new Date(i.bas).getTime() <= simdi).sort((a, b) => b.kadro - a.kadro);
  return Object.entries(KONU).flatMap(([konu, seviye]) => {
    const l = biten.filter((i) => !seviye || i.seviye.includes(seviye));
    if (!l.length) return [];
    if (l.length === 1) return [{ konu, baslik: `Yarın son gün: ${l[0].kurum}`, govde: `${sayi(l[0].kadro)} kadro, ${l[0].unvan}. Başvurmadıysan geç kalma.`, id: l[0].id }];
    const ad = l.slice(0, 3).map((i) => `${i.kurum} (${sayi(i.kadro)})`).join(', ');
    return [{ konu, sayfa: 'son', baslik: `Yarın son gün: ${l.length} ilan, ${sayi(l.reduce((t, i) => t + i.kadro, 0))} kadro`, govde: ad + (l.length > 3 ? ` ve ${l.length - 3} ilan daha` : '') }];
  });
}
// Beklenen bir alımın ilanı çıkınca, takip edilen ilan değişince ve sonuç açıklanınca yalnızca bunu isteyen telefonlara gider.
const an = (d) => { const s = new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit' }).format(new Date(d)).replace(':', '.'); return `${gun(d)}, ${s}`; };
export function ozelMesajlar(eski, yeni, simdi = Date.now()) {
  const bul = (l, id) => (l || []).find((x) => x.id === id), acik = (i) => new Date(i.son).getTime() > simdi, l = [];
  for (const b of yeni.beklenen || []) {
    const i = b.ilan && b.ilan !== bul(eski.beklenen, b.id)?.ilan ? bul(yeni.ilanlar, b.ilan) : null;
    if (i && acik(i)) l.push({ konu: `beklenen-${b.id}`, baslik: `${b.kisa} ilanı çıktı`, govde: `${i.kurum}, ${sayi(i.kadro)} kadro. Başvuru ${gun(i.bas)} - ${gun(i.son)}.`, id: i.id });
  }
  const degisen = yeni.ilanlar.flatMap((i) => {
    const e = bul(eski.ilanlar, i.id), d = [];
    if (!e || (!acik(i) && !acik(e))) return [];
    if (i.iptal && !e.iptal) return [{ konu: `takip-${i.id}`, baslik: `İlan iptal edildi: ${i.kurum}`, govde: `${i.unvan}. Resmi sayfadan kontrol et.`, id: i.id }];
    if (new Date(i.son).getTime() !== new Date(e.son).getTime()) d.push(`Son gün ${new Date(i.son) > new Date(e.son) ? 'uzadı' : 'öne alındı'}: ${an(i.son)}`);
    if (new Date(i.bas).getTime() !== new Date(e.bas).getTime()) d.push(`Başlangıç: ${an(i.bas)}`);
    if (i.kadro !== e.kadro) d.push(`Alınacak kişi ${sayi(e.kadro)} iken ${sayi(i.kadro)} oldu`);
    if (i.min !== e.min) d.push(`En az puan ${e.min} iken ${i.min} oldu`);
    return d.length ? [{ konu: `takip-${i.id}`, baslik: `İlan değişti: ${i.kurum}`, govde: d.join('. '), id: i.id }] : [];
  });
  if (degisen.length > 10) console.log(`::warning::${degisen.length} ilan birden değişmiş, bu olağan dışı. Değişiklik bildirimi gönderilmedi.`);
  else l.push(...degisen);
  for (const s of yeni.sonuclar || []) if (!bul(eski.sonuclar, s.id)) l.push({ konu: `takip-${s.id}`, baslik: `Sonuç açıklandı: ${s.kurum}`, govde: 'Sonuca bakmak için dokun.', id: s.id });
  return l;
}
// Pazar akşamı: son 7 günde eklenip hâlâ açık olanlar.
export function haftalik(liste, simdi = Date.now()) {
  const ilk = gunNo(simdi - 6 * 86400000), hafta = liste.ilanlar.filter((i) => i.eklenme >= ilk && !i.iptal && new Date(i.son).getTime() > simdi).sort((a, b) => b.kadro - a.kadro);
  return Object.entries(KONU).flatMap(([konu, seviye]) => {
    const l = hafta.filter((i) => !seviye || i.seviye.includes(seviye));
    return l.length < 2 ? [] : [{ konu, sayfa: 'yeni', baslik: `Bu hafta ${l.length} yeni ilan, ${sayi(l.reduce((t, i) => t + i.kadro, 0))} kadro`, govde: `En büyüğü ${l[0].kurum}, ${sayi(l[0].kadro)} kişi. Sana uyanlara bak.` }];
  });
}
// Elle yazılan bildirim. Her telefon tek "ilan-" konusuna abone olduğu için "herkes" bütün konulara birer kez gönderir.
export function kendi(kime, baslik, metin) {
  const temiz = (x) => String(x ?? '').replace(/\s+/g, ' ').trim();
  const [b, g] = [temiz(baslik), temiz(metin)];
  if (!b || !g) throw new Error('Başlık ve mesaj boş olamaz. Bildirim gönderilmedi.');
  if (b.length > 60) throw new Error(`Başlık ${b.length} harf, en fazla 60 olabilir. Bildirim gönderilmedi.`);
  if (g.length > 240) throw new Error(`Mesaj ${g.length} harf, en fazla 240 olabilir. Bildirim gönderilmedi.`);
  const l = kime === 'herkes' ? Object.keys(KONU) : [`ilan-${kime}`];
  if (!l.every((k) => k in KONU)) throw new Error('Bilinmeyen kişi grubu. Bildirim gönderilmedi.');
  return l.map((konu) => ({ konu, baslik: b, govde: g }));
}
// Yalnızca "data" gönderilir: bildirimi uygulama gösterir. Dokununca id varsa o ilan, sayfa varsa o ekran açılır (1.2.0 ve sonrası).
export const govdeYap = (m) => ({
  message: {
    topic: m.konu,
    data: { title: m.baslik, message: m.govde, channelId: 'yeni-ilan', body: JSON.stringify(m.id ? { id: m.id } : m.sayfa ? { sayfa: m.sayfa } : {}) },
    android: { priority: 'HIGH', ttl: '86400s' },
  },
});

const b64 = (x) => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url');
export function jwt(a, simdi = Math.floor(Date.now() / 1000)) {
  const g = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: a.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: simdi, exp: simdi + 600 })}`;
  return `${g}.${createSign('RSA-SHA256').update(g).sign(a.private_key, 'base64url')}`;
}
export async function gonder(liste) {
  const a = JSON.parse(process.env.FIREBASE_ANAHTAR);
  if (a.project_id !== PROJE) throw new Error('Anahtar başka bir projeye ait');
  const t = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt(a) }) });
  if (!t.ok) throw new Error(`Google girişi olmadı: HTTP ${t.status}`);
  const { access_token } = await t.json();
  let hata = 0;
  for (const m of liste) {
    const r = await fetch(`https://fcm.googleapis.com/v1/projects/${PROJE}/messages:send`, { method: 'POST', headers: { authorization: `Bearer ${access_token}`, 'content-type': 'application/json' }, body: JSON.stringify(govdeYap(m)) });
    if (r.ok) console.log(`Gönderildi: ${m.konu}: ${m.baslik}`);
    else { hata++; console.error(`Gönderilemedi: ${m.konu}: HTTP ${r.status} ${(await r.json().catch(() => ({}))).error?.status ?? ''}`); }
  }
  if (hata) process.exitCode = 1;
}
// Telefonların okuduğu adres güncellenmeden bildirim gitmesin, yoksa dokunan kişi ilanı bulamaz.
async function yayinBekle(guncelleme) {
  for (let k = 0; k < 24; k++) {
    const v = await fetch(`https://memur-alarmi-veri.alpaslanuyar.workers.dev/ilanlar.json?t=${Date.now()}`).then((r) => r.json()).catch(() => null);
    if (v && new Date(v.guncelleme) >= new Date(guncelleme)) return;
    await new Promise((r) => setTimeout(r, 20000));
  }
  console.log('::warning::Yayındaki liste gecikti, bildirim yine de gönderiliyor');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [x, y] = process.argv.slice(2);
  const oku = (f) => JSON.parse(readFileSync(f, 'utf8'));
  const yeni = x.startsWith('--') ? null : oku(y);
  const eski = yeni ? oku(x) : null;
  const liste = yeni ? [...ozelMesajlar(eski, yeni), ...mesajlar(eski, yeni)] : x === '--haftalik' ? haftalik(oku(y)) : x === '--songun' ? sonGun(oku(y)) : x === '--kendi' ? kendi(y, process.env.BASLIK, process.env.METIN) : kendi(y, 'Deneme bildirimi', 'Memur Alarmı bildirimleri çalışıyor.');
  if (!liste.length) console.log('Bildirilecek ilan yok');
  else if (!process.env.FIREBASE_ANAHTAR) console.log('::warning::FIREBASE_ANAHTAR tanımlı değil, bildirim gönderilmedi');
  else { if (yeni) await yayinBekle(yeni.guncelleme); await gonder(liste); }
}

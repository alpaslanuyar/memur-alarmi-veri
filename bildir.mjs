// Listeye yeni eklenen ilanlar için telefonlara bildirim gönderir. .github/workflows/bildir.yml çalıştırır.
// Kullanım: node bildir.mjs eski.json yeni.json
//   node bildir.mjs --songun ilanlar.json   |   node bildir.mjs --deneme herkes   |   BASLIK=.. METIN=.. node bildir.mjs --kendi lise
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
    return [{ konu, baslik: `${l.length} yeni ilan var`, govde: ad + (l.length > 3 ? ` ve ${l.length - 3} ilan daha` : '') }];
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
    return [{ konu, baslik: `Yarın son gün: ${l.length} ilan, ${sayi(l.reduce((t, i) => t + i.kadro, 0))} kadro`, govde: ad + (l.length > 3 ? ` ve ${l.length - 3} ilan daha` : '') }];
  });
}
// Elle yazılan bildirim. Her telefon tek konuya abone olduğu için "herkes" bütün konulara birer kez gönderir.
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
// Yalnızca "data" gönderilir: bildirimi uygulama gösterir, dokununca doğru ilan açılır.
export const govdeYap = (m) => ({
  message: {
    topic: m.konu,
    data: { title: m.baslik, message: m.govde, channelId: 'yeni-ilan', body: JSON.stringify(m.id ? { id: m.id } : {}) },
    android: { priority: 'HIGH', ttl: '86400s' },
  },
});

const b64 = (x) => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url');
export function jwt(a, simdi = Math.floor(Date.now() / 1000)) {
  const g = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: a.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: simdi, exp: simdi + 600 })}`;
  return `${g}.${createSign('RSA-SHA256').update(g).sign(a.private_key, 'base64url')}`;
}
async function gonder(liste) {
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
  const liste = yeni ? mesajlar(oku(x), yeni) : x === '--songun' ? sonGun(oku(y)) : x === '--kendi' ? kendi(y, process.env.BASLIK, process.env.METIN) : kendi(y, 'Deneme bildirimi', 'Memur Alarmı bildirimleri çalışıyor.');
  if (!liste.length) console.log('Bildirilecek ilan yok');
  else if (!process.env.FIREBASE_ANAHTAR) console.log('::warning::FIREBASE_ANAHTAR tanımlı değil, bildirim gönderilmedi');
  else { if (yeni) await yayinBekle(yeni.guncelleme); await gonder(liste); }
}

// Site üyeleri: Google ile giren kişiler, tercih robotu hakları ve havale ödemeleri. Cloudflare deposunda durur, GitHub'a yazılmaz.
// Kayıtlar: "m:" üye, "o:" ödeme, "z:" hesabını silmiş ama ücretsiz hakkını almış kişinin özeti, "uyelik-ayar" fiyat ve havale bilgileri.
export const AYAR = { acik: false, hediye: 1, paketler: [], alici: '', iban: '', banka: '' };
const H = 'ABCDEFGHJKLMNPRSTUVYZ23456789'; // karışan harfler (O 0, I 1) yok
const duz = (x, n) => String(x ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const ozet = async (x) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('memur-alarmi-uye ' + x)))].map((b) => b.toString(16).padStart(2, '0')).join('');
export const ibanDuz = (x) => String(x ?? '').replace(/\s/g, '').toUpperCase();
export function ibanDogru(x) {
  x = ibanDuz(x); if (!/^TR\d{24}$/.test(x)) return false;
  let k = 0; for (const c of x.slice(4) + '2927' + x.slice(2, 4)) k = (k * 10 + +c) % 97; return k === 1;
}
const sayiOk = (n, en) => Number.isInteger(n) && n >= en && n <= 100;
const kodUret = () => { let s = ''; while (s.length < 5) for (const b of crypto.getRandomValues(new Uint8Array(16))) if (b < 232 && s.length < 5) s += H[b % 29]; return 'MA' + s; };

export class UyeDefteri {
  constructor(d) { this.d = d; }
  async ayar() { return { ...AYAR, ...(await this.d.get('uyelik-ayar')) }; }
  // Üyenin kendi ödemeleri kaydındaki kodlardan bulunur; bütün ödemeler yalnızca panelde okunur.
  async #odemeler(id) {
    if (!id) return [...(await this.d.list({ prefix: 'o:' })).values()].sort((a, b) => b.t - a.t);
    const l = []; for (const k of (await this.d.get('m:' + id))?.kodlar ?? []) { const o = await this.d.get('o:' + k); if (o) l.push(o); } return l.sort((a, b) => b.t - a.t);
  }
  // Google'ın doğruladığı kimlikle gelinir. İlk girişte ücretsiz hak bir kez verilir; hesabını silip yeniden açana tekrar verilmez.
  async giris({ id, ad, eposta }, t) {
    const e = await this.d.get('m:' + id);
    const m = e ?? { id, t, hak: (await this.d.get('z:' + (await ozet(id)))) ? 0 : (await this.ayar()).hediye, liste: [], odenen: 0, kodlar: [] };
    await this.d.put('m:' + id, { ...m, ad: duz(ad, 80), eposta: duz(eposta, 120), giris: t }); return this.ben(id);
  }
  // Üyenin kendi göreceği her şey. Havale bilgisi yalnızca giriş yapana verilir.
  async ben(id) {
    const a = await this.ayar(), m = id && (await this.d.get('m:' + id)); if (!m) return { ben: null, odeme: [], ayar: { acik: a.acik, paketler: a.paketler, hediye: a.hediye } };
    return { ben: { ad: m.ad, eposta: m.eposta, t: m.t, hak: m.hak, liste: m.liste }, odeme: (await this.#odemeler(id)).slice(0, 10).map(({ kod, durum, tutar, paket, hak, t, gonderen }) => ({ kod, durum, tutar, paket, hak, t, gonderen })), ayar: a };
  }
  // Hak, aynı alım, kadro ve puan için bir kez düşer; o liste sonra hep açık kalır.
  async kullan(id, g, t) {
    const m = await this.d.get('m:' + id); if (!m) return { hata: 'Önce giriş yap.' };
    const x = { ilan: duz(g.ilan, 80), kadro: duz(g.kadro, 160), ad: duz(g.ad, 120), puan: Number(g.puan) };
    if (!x.ilan || !x.kadro || !(x.puan >= 50 && x.puan <= 100)) return { hata: 'Bölümünü ve puanını kontrol et.' };
    if (m.liste.some((y) => y.ilan === x.ilan && y.kadro === x.kadro && y.puan === x.puan)) return this.ben(id);
    if (m.hak < 1) return { hata: 'Tercih robotu hakkın kalmadı.' };
    await this.d.put('m:' + id, { ...m, hak: m.hak - 1, liste: [{ ...x, t }, ...m.liste].slice(0, 50) }); return this.ben(id);
  }
  // Kişi paket seçince kendine ait açıklama kodu oluşur. Aynı anda tek açık ödeme olur, paketi değiştirirse kodu aynı kalır.
  async odemeAc(id, { hak }, t) {
    const a = await this.ayar(); if (!(await this.d.get('m:' + id))) return { hata: 'Önce giriş yap.' }; if (!a.acik) return { hata: 'Hak satışı şu an kapalı.' };
    const p = a.paketler.find((x) => x.hak === hak); if (!p) return { hata: 'Bu paket değişmiş. Yeniden seç.' };
    const l = await this.#odemeler(id), e = l.find((o) => o.durum === 'acik' || o.durum === 'bekliyor');
    if (!e && l.filter((o) => o.durum === 'yok' && t - o.t < 864e5).length >= 3) return { hata: 'Bugün çok fazla bildirim yaptın. Yarın yeniden dene.' };
    if (!e) { let kod; do kod = kodUret(); while (await this.d.get('o:' + kod)); await this.d.put('o:' + kod, { kod, id, tutar: p.fiyat, paket: p.hak, t, durum: 'acik' }); const m = await this.d.get('m:' + id); await this.d.put('m:' + id, { ...m, kodlar: [kod, ...(m.kodlar ?? [])].slice(0, 50) }); }
    else if (e.durum === 'acik') await this.d.put('o:' + e.kod, { ...e, tutar: p.fiyat, paket: p.hak });
    return this.ben(id);
  }
  async gonderdim(id, { gonderen }, t) {
    const o = (await this.#odemeler(id)).find((x) => x.durum === 'acik'); if (!o) return { hata: 'Bekleyen ödemen zaten var.' };
    gonderen = duz(gonderen, 80); if (gonderen.length < 5 || !gonderen.includes(' ')) return { hata: 'Parayı gönderen hesabın sahibini ad ve soyad olarak yaz.' };
    await this.d.put('o:' + o.kod, { ...o, gonderen, durum: 'bekliyor', t }); return this.ben(id);
  }
  async sil(id) {
    const m = await this.d.get('m:' + id); if (!m) return { hata: 'Hesap bulunamadı.' };
    const l = await this.#odemeler(id); if (l.some((o) => o.durum === 'bekliyor')) return { hata: 'Kontrol edilen bir ödemen var. Sonuçlanınca hesabını silebilirsin.' };
    for (const o of l) if (o.durum === 'acik') await this.d.delete('o:' + o.kod);
    await this.d.put('z:' + (await ozet(id)), 1); await this.d.delete('m:' + id); return this.ben(null);
  }

  // ---- Panel
  async panel() {
    const m = [...(await this.d.list({ prefix: 'm:' })).values()].sort((a, b) => b.t - a.t), ad = new Map(m.map((x) => [x.id, x]));
    return { uyeler: m.map(({ id, ad, eposta, t, hak, liste, odenen }) => ({ id, ad, eposta, t, hak, kullandi: liste.length, odenen })), odemeler: (await this.#odemeler()).filter((o) => o.durum !== 'acik').map((o) => ({ ...o, ad: ad.get(o.id)?.ad ?? 'Hesabını silmiş üye', eposta: ad.get(o.id)?.eposta ?? '' })), ayar: await this.ayar() };
  }
  // Aynı ödeme iki kez onaylanamaz; düğmeye iki kez basılsa da hak bir kez verilir. Kaç kullanımlık hak verileceğini onaylayan yazar.
  async onay({ kod, geldi, sayi }, kim, t) {
    if (geldi === true && !sayiOk(sayi, 1)) return { hata: 'Hak sayısını 1 ile 100 arasında yaz.' };
    const o = await this.d.get('o:' + kod); if (!o || o.durum !== 'bekliyor') return { hata: 'Bu ödeme zaten sonuçlanmış. Sayfayı yenile.' };
    const m = await this.d.get('m:' + o.id); if (!m) return { hata: 'Bu üye bulunamadı.' };
    await this.d.put('o:' + kod, { ...o, ...(geldi === true ? { durum: 'onay', hak: sayi } : { durum: 'yok' }), kim, bitti: t });
    if (geldi === true) await this.d.put('m:' + o.id, { ...m, hak: m.hak + sayi, odenen: (m.odenen || 0) + 1 });
    return { ad: m.ad };
  }
  // Üyenin kalan hakkı doğrudan yazılır.
  async hak({ id, sayi }) {
    const m = await this.d.get('m:' + id); if (!m) return { hata: 'Bu üye bulunamadı.' }; if (!sayiOk(sayi, 0)) return { hata: 'Hak sayısını 0 ile 100 arasında yaz.' };
    await this.d.put('m:' + id, { ...m, hak: sayi }); return { ad: m.ad, hak: sayi };
  }
  async ayarYaz(g) {
    const a = { acik: g.acik === true, hediye: Number(g.hediye), paketler: (Array.isArray(g.paketler) ? g.paketler : []).map((p) => ({ hak: Number(p.hak), fiyat: Math.round(Number(String(p.fiyat).trim().replace(',', '.') || NaN) * 100) / 100 })).sort((x, y) => x.hak - y.hak), alici: duz(g.alici, 80), iban: ibanDuz(g.iban), banka: duz(g.banka, 60) };
    if (!Number.isInteger(a.hediye) || a.hediye < 0 || a.hediye > 5) return { hata: 'Ücretsiz hak 0 ile 5 arasında olmalı.' };
    if (a.paketler.length > 6) return { hata: 'En fazla 6 paket olabilir.' };
    if (a.paketler.some((p) => !sayiOk(p.hak, 1))) return { hata: 'Paketteki kullanım sayısı 1 ile 100 arasında olmalı.' };
    if (a.paketler.some((p) => !(p.fiyat > 0 && p.fiyat <= 5000))) return { hata: 'Paket fiyatını rakamla yaz, örneğin 49,99.' };
    if (new Set(a.paketler.map((p) => p.hak)).size < a.paketler.length) return { hata: 'Aynı kullanım sayısıyla iki paket olamaz.' };
    if (a.iban && !ibanDogru(a.iban)) return { hata: 'IBAN yanlış görünüyor. TR ile başlar, 26 karakterdir.' };
    if (a.acik && !(a.paketler.length && a.alici && a.iban)) return { hata: 'Satışı açmak için en az bir paket ekle, hesap sahibini ve IBAN\'ı yaz.' };
    await this.d.put('uyelik-ayar', a); return { ayar: a };
  }
}

// Panel kullanıcıları. Cloudflare'in kendi deposunda (Durable Object) durur, GitHub'a yazılmaz. Şifrenin kendisi saklanmaz, yalnızca tuzlu özeti.
// "admin" burada yoktur: şifresi Cloudflare'deki PANEL_SIFRE'dir, silinemez, şifre unutulursa oradan değiştirilir.
export const ROLLER = ['yonetici', 'editor'];
const bayt = (x) => new TextEncoder().encode(x), hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
export const esit = (a, b) => { let f = a.length ^ b.length; for (let k = 0; k < a.length; k++) f |= a.charCodeAt(k) ^ (b.charCodeAt(k) || 0); return f === 0; };
export const sifreUygun = (s, en = 16) => typeof s === 'string' && s.length >= en && s.length <= 200 && /\p{L}/u.test(s) && /\d/.test(s) && new Set(s).size >= 7;
export const adDuzelt = (x) => String(x ?? '').trim().toLowerCase();
async function ozet(sifre, tuz) {
  const k = await crypto.subtle.importKey('raw', bayt(sifre), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bayt(tuz), iterations: 100000 }, k, 256));
}
const rasgele = () => crypto.randomUUID() + crypto.randomUUID();
// Karıştırılan harfler (0 o, 1 l i) yok. 31 harften 16 tane, tahmin edilemez.
export function sifreUret() {
  const H = 'abcdefghjkmnpqrstuvwxyz23456789';
  for (;;) { const s = []; while (s.length < 16) for (const x of crypto.getRandomValues(new Uint8Array(32))) if (x < 248 && s.length < 16) s.push(H[x % 31]); const y = s.join('').replace(/(.{4})(?=.)/g, '$1-'); if (sifreUygun(y)) return y; }
}
const PENCERE = 9e5, EN_COK = 10; // aynı adresten 15 dakikada 10 deneme

// d: Durable Object deposu (get, put, delete, list). Hatalar { hata } olarak döner.
export class Defter {
  constructor(d) { this.d = d; }
  // Deneme, şifreye bakılmadan önce sayılır; aynı anda gönderilen istekler sınırı aşamaz.
  async dene(ip, t) {
    for (const [k, l] of await this.d.list({ prefix: 'd:' })) if (l.at(-1) <= t - PENCERE) await this.d.delete(k);
    const l = ((await this.d.get('d:' + ip)) ?? []).filter((x) => x > t - PENCERE);
    if (l.length >= EN_COK) return false;
    await this.d.put('d:' + ip, [...l, t]); return true;
  }
  async girdi(ad, ip, t) { await this.d.delete('d:' + ip); const u = await this.d.get('u:' + ad); if (u) await this.d.put('u:' + ad, { ...u, giris: t }); }
  async dogru(ad, sifre) {
    const u = await this.d.get('u:' + ad), o = await ozet(String(sifre).slice(0, 200), u?.tuz ?? 'yok'); // kullanıcı yoksa da aynı süre geçer
    return u && esit(o, u.ozet) ? { rol: u.rol, surum: u.surum } : null;
  }
  // Her istekte sorulur: silinen ya da şifresi yenilenen kullanıcının açık oturumu hemen kapanır.
  async rol(ad, surum) { const u = await this.d.get('u:' + ad); return u && u.surum === surum ? u.rol : null; }
  async ekle({ ad, rol, sifre }, t) {
    ad = adDuzelt(ad);
    if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(ad)) return { hata: 'Kullanıcı adı 3-30 karakter olmalı. Küçük harf, rakam, nokta ve tire kullan, Türkçe harf olmasın.' };
    if (ad === 'admin' || (await this.d.get('u:' + ad))) return { hata: 'Bu kullanıcı adı zaten var.' };
    if (!ROLLER.includes(rol)) return { hata: 'Yetki seçilmedi.' };
    if ((await this.d.list({ prefix: 'u:' })).size >= 20) return { hata: 'En fazla 20 kullanıcı eklenebilir.' };
    if (sifre && !sifreUygun(sifre, 12)) return { hata: 'Şifre en az 12 karakter olmalı, içinde harf ve rakam bulunmalı. Boş bırakırsan panel üretir.' };
    const s = sifre || sifreUret(), tuz = rasgele();
    await this.d.put('u:' + ad, { rol, tuz, ozet: await ozet(s, tuz), surum: rasgele().slice(0, 8), eklendi: t }); return { ad, sifre: s };
  }
  async yenile({ ad }) {
    const u = await this.d.get('u:' + ad); if (!u) return { hata: 'Bu kullanıcı yok, sayfayı yenile.' };
    const s = sifreUret(), tuz = rasgele(); await this.d.put('u:' + ad, { ...u, tuz, ozet: await ozet(s, tuz), surum: rasgele().slice(0, 8) }); return { ad, sifre: s };
  }
  async sil({ ad }, ben) {
    if (ad === ben) return { hata: 'Kendi hesabını silemezsin.' };
    return (await this.d.delete('u:' + ad)) ? { ad } : { hata: 'Bu kullanıcı yok, sayfayı yenile.' };
  }
  async yaz(ad, is, t) {
    await this.d.put(`k:${String(t).padStart(15, '0')}:${rasgele().slice(0, 4)}`, { ad, is: String(is).slice(0, 200), t });
    const l = [...(await this.d.list({ prefix: 'k:' })).keys()]; for (const k of l.slice(0, Math.max(0, l.length - 100))) await this.d.delete(k);
  }
  async liste() {
    const u = await this.d.list({ prefix: 'u:' }), k = await this.d.list({ prefix: 'k:' });
    return { kisiler: [...u].map(([ad, x]) => ({ ad: ad.slice(2), rol: x.rol, eklendi: x.eklendi, giris: x.giris })), kayit: [...k.values()].reverse().slice(0, 30) };
  }
}

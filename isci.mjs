// Cloudflare Worker girişi (wrangler.jsonc). Siteyi ve listeleri Cloudflare dosya olarak dağıtır; buraya yalnızca /panel, /uye ve zamanlayıcı gelir.
import { DurableObject } from 'cloudflare:workers';
import yedek from './yedek.mjs';
import { haberVer } from './indexnow.mjs';
import { panel } from './panel/panel.mjs';
import { Defter } from './panel/uyeler.mjs';
import { UyeDefteri } from './panel/uyelik.mjs';
import { uye } from './panel/uye.mjs';
import sayfa from './panel/sayfa.html';
import giris from './panel/giris.html';

// İki ayrı kopyası vardır: "ana" panel kullanıcıları, "uye" site üyeleri ve ödemeler. Birbirinin kayıtlarını görmezler. Sınıfın adı değişmez, değişirse kullanıcılar kaybolur.
export class Uyeler extends DurableObject {
  #d = new Defter(this.ctx.storage);
  dene(...x) { return this.#d.dene(...x); }
  girdi(...x) { return this.#d.girdi(...x); }
  dogru(...x) { return this.#d.dogru(...x); }
  rol(...x) { return this.#d.rol(...x); }
  ekle(...x) { return this.#d.ekle(...x); }
  yenile(...x) { return this.#d.yenile(...x); }
  sil(...x) { return this.#d.sil(...x); }
  yaz(...x) { return this.#d.yaz(...x); }
  liste() { return this.#d.liste(); }
  // Site üyeleri. İşler sıraya girer, aynı hak iki kez harcanamaz.
  #sira = Promise.resolve();
  uyelik(ne, ...x) { const is = () => (['giris', 'ben', 'kullan', 'odemeAc', 'gonderdim', 'sil', 'panel', 'onay', 'hak', 'ayarYaz'].includes(ne) ? new UyeDefteri(this.ctx.storage)[ne](...x) : { hata: 'Böyle bir iş yok.' }), s = this.#sira.then(is); this.#sira = s.catch(() => {}); return s; }
  // Bing ve Yandex'e en son bildirilen sayfalar. Kullanıcı kayıtlarından ayrı durur ("ara:").
  aramaOku(m) { return this.ctx.storage.get('ara:' + m); }
  aramaYaz(m, v) { return this.ctx.storage.put('ara:' + m, v); }
}
const site = (env) => (...x) => env.UYELER.get(env.UYELER.idFromName('uye')).uyelik(...x);
export default {
  // Arama motoru bildirimi başarısız olursa robotu uyandırma işi etkilenmez; hata Cloudflare kaydında görünür.
  async scheduled(o, env, c) {
    const u = env.UYELER.get(env.UYELER.idFromName('ana'));
    c.waitUntil(haberVer(() => env.ASSETS.fetch('https://site/indexnow.json'), { oku: (m) => u.aramaOku(m), yaz: (m, v) => u.aramaYaz(m, v) }).then(console.log, (e) => console.error('Arama motoru bildirimi:', e)));
    await yedek.scheduled(o, env);
  },
  fetch: (istek, env) => {
    const yol = new URL(istek.url).pathname;
    return /^\/panel(\/|$)/.test(yol) ? panel(istek, env, { sayfa, giris }, env.UYELER.get(env.UYELER.idFromName('ana')), Date.now(), site(env)) : yol.startsWith('/uye/') ? uye(istek, env, site(env)) : yedek.fetch();
  },
};

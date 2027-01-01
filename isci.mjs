// Cloudflare Worker girişi (wrangler.jsonc). Siteyi ve listeleri Cloudflare dosya olarak dağıtır; buraya yalnızca /panel ve zamanlayıcı gelir.
import { DurableObject } from 'cloudflare:workers';
import yedek from './yedek.mjs';
import { haberVer } from './indexnow.mjs';
import { panel } from './panel/panel.mjs';
import { Defter } from './panel/uyeler.mjs';
import sayfa from './panel/sayfa.html';
import giris from './panel/giris.html';

// Panel kullanıcılarının durduğu depo. Tek bir kopyası vardır ("ana"). Sınıfın adı değişmez, değişirse kullanıcılar kaybolur.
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
  // Bing ve Yandex'e en son bildirilen sayfalar. Kullanıcı kayıtlarından ayrı durur ("ara:").
  aramaOku(m) { return this.ctx.storage.get('ara:' + m); }
  aramaYaz(m, v) { return this.ctx.storage.put('ara:' + m, v); }
}
export default {
  // Arama motoru bildirimi başarısız olursa robotu uyandırma işi etkilenmez; hata Cloudflare kaydında görünür.
  async scheduled(o, env, c) {
    const u = env.UYELER.get(env.UYELER.idFromName('ana'));
    c.waitUntil(haberVer(() => env.ASSETS.fetch('https://site/indexnow.json'), { oku: (m) => u.aramaOku(m), yaz: (m, v) => u.aramaYaz(m, v) }).then(console.log, (e) => console.error('Arama motoru bildirimi:', e)));
    await yedek.scheduled(o, env);
  },
  fetch: (istek, env) => (/^\/panel(\/|$)/.test(new URL(istek.url).pathname) ? panel(istek, env, { sayfa, giris }, env.UYELER.get(env.UYELER.idFromName('ana'))) : yedek.fetch()),
};

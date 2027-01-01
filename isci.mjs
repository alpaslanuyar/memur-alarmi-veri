// Cloudflare Worker girişi (wrangler.jsonc). Siteyi ve listeleri Cloudflare dosya olarak dağıtır; buraya yalnızca /panel ve zamanlayıcı gelir.
import { DurableObject } from 'cloudflare:workers';
import yedek from './yedek.mjs';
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
}
export default {
  scheduled: yedek.scheduled,
  fetch: (istek, env) => (/^\/panel(\/|$)/.test(new URL(istek.url).pathname) ? panel(istek, env, { sayfa, giris }, env.UYELER.get(env.UYELER.idFromName('ana'))) : yedek.fetch()),
};

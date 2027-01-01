// Blog yazıları: denetim ve yazıyı HTML'e çevirme. Site, panel ve testler aynı dosyayı kullanır.
import { izinliLink } from './kural/kural.js';
export const KONULAR = ['KPSS', 'İşçi alımı', 'Memurluk', 'Güvenlik', 'Duyuru'];
const metin = (s, n) => typeof s === 'string' && s.trim().length > 0 && s.length <= n;
const gun = (s) => /^20\d\d-\d\d-\d\d$/.test(s ?? '') && !isNaN(new Date(s));
export const yaziGecerli = (y) => !!y && /^[a-z0-9-]{3,90}$/.test(y.id ?? '') && metin(y.baslik, 110) && metin(y.ozet, 220) && KONULAR.includes(y.konu) && gun(y.tarih) && (y.saat === undefined || /^([01]\d|2[0-3]):[0-5]\d$/.test(y.saat)) && (y.guncel === undefined || gun(y.guncel)) && metin(y.govde, 20000) && (y.yapay === undefined || y.yapay === true);
// saat: yazının eklendiği İstanbul saati, "SS:DD". Eski yazılarda olmayabilir.
const an = (y) => y.tarih + (y.saat ?? '');
// Bozuk yazı atlanır, diğerleri görünür. Yeni olan üstte; aynı anda eklenenlerde dosyadaki sıra korunur.
export const yaziDenetle = (v) => (Array.isArray(v?.yazilar) ? v.yazilar : []).filter((y, k, l) => yaziGecerli(y) && l.findIndex((x) => x?.id === y.id) === k).sort((a, b) => (an(a) < an(b) ? 1 : an(a) > an(b) ? -1 : 0));
const E = (x) => String(x).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const linkUygun = (u) => /^\/(?!\/)[\w/?=&-]*$/.test(u) || izinliLink(u);
// Yazım: "## Ara başlık", "- madde", "1. madde", **kalın**, [yazı](link). Başka HTML çalışmaz; izinsiz link düz yazı kalır.
const satir = (s) => s.split(/(\[[^\]\n]+\]\([^\s()]+\))/).map((p) => {
  const m = /^\[([^\]]+)\]\(([^\s()]+)\)$/.exec(p);
  if (m) return linkUygun(m[2]) ? `<a href="${E(m[2])}"${m[2][0] === '/' ? '' : ' target="_blank" rel="noopener"'}>${E(m[1])}</a>` : E(m[1]);
  return E(p).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
}).join('');
export function govdeHtml(g) {
  return String(g ?? '').replace(/\r/g, '').split(/\n{2,}/).map((b) => b.trim()).filter(Boolean).map((b) => {
    const l = b.split('\n').map((x) => x.trim()).filter(Boolean);
    if (l.every((x) => /^- /.test(x))) return `<ul>${l.map((x) => `<li>${satir(x.slice(2))}</li>`).join('')}</ul>`;
    if (l.every((x) => /^\d+\. /.test(x))) return `<ol>${l.map((x) => `<li>${satir(x.replace(/^\d+\. /, ''))}</li>`).join('')}</ol>`;
    if (/^## /.test(l[0])) return `<h2>${satir(l[0].slice(3))}</h2>${l.length > 1 ? `<p>${l.slice(1).map(satir).join('<br>')}</p>` : ''}`;
    return `<p>${l.map(satir).join('<br>')}</p>`;
  }).join('');
}
// İçinde açılmayacak link varsa adını döndürür; panel yazıyı kaydetmeden uyarır.
export const kotuLink = (g) => [...String(g).matchAll(/\[[^\]\n]+\]\(([^()\n]*)\)/g)].map((m) => m[1]).find((u) => !linkUygun(u));

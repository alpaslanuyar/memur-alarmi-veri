// Ana sayfa: sayfa hazır gelir, burası süzmeyi çalıştırır ve listeyi o anki saate göre yeniler.
import { anaSayfa, BOS, fark } from './ortak.js';
const $ = (i) => document.getElementById(i);
let ilanlar = null, d = { ...BOS };

function ciz() {
  if (!ilanlar) return;
  const p = anaSayfa(ilanlar, d, Date.now()), x = $('cub').parentNode.scrollLeft;
  $('bas').textContent = p.baslik; $('duzey').innerHTML = p.duzey; $('cub').innerHTML = p.gunler;
  $('cub').parentNode.scrollLeft = x; $('say').textContent = p.sayi; $('temiz').hidden = !p.suzuldu; $('liste').innerHTML = p.liste;
}
function degis(y) { d = { ...d, ...y }; ciz(); }
// Yeniden çizince basılan düğme kaybolur, klavye kullanan yerini kaybetmesin.
const odak = (s) => document.querySelector(s)?.focus({ preventScroll: true });

$('ara').addEventListener('input', () => degis({ ara: $('ara').value, gun: '' }));
$('il').addEventListener('change', () => degis({ il: $('il').value, gun: '' }));
$('duzey').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { degis({ duzey: b.textContent, gun: '' }); odak('#duzey [aria-pressed=true]'); } });
$('cub').addEventListener('click', (e) => { const g = e.target.closest('button')?.dataset.g; if (g) { degis({ gun: d.gun === g ? '' : g }); odak(`[data-g="${g}"]`); } });
$('temiz').addEventListener('click', () => { $('ara').value = ''; $('il').value = ''; degis({ ...BOS }); odak('#ara'); });
for (const x of document.querySelectorAll('[data-bitis]')) x.classList.toggle('gec', fark(x.dataset.bitis, Date.now()) < 0);

fetch('/ilanlar.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then((v) => { ilanlar = v.ilanlar; d = { ...d, ara: $('ara').value, il: $('il').value }; ciz(); })
  .catch(() => { $('say').textContent += '. Süzme şu an çalışmıyor, sayfayı yenile.'; });

// Tercih robotu: puanı ÖSYM'nin geçmiş yerleştirmelerindeki en düşük puanlarla karşılaştırır. Yazılan puan hiçbir yere gönderilmez.
import { E, K, S } from './ortak.js';
const $ = (i) => document.getElementById(i);
const iki = (x) => x.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const donem = (r) => Math.floor(r / 10) + '/' + r % 10;
let T = null, kac = 30;

// Satır: [dönem, öğrenim, kurum, il, unvan, yerleşen, en düşük puan], yeniden eskiye.
function ciz() {
  if (!T) return;
  const p = parseFloat($('t-puan').value.replace(',', '.')), duz = +$('t-duz').value, q = K($('t-ara').value.trim()), il = $('t-il').value;
  if (!(p >= 40 && p <= 100)) {
    $('t-oz').innerHTML = '<p>Puanını 40 ile 100 arasında yaz, örneğin 78,5.</p>'; $('t-liste').innerHTML = ''; $('t-cok').hidden = true;
    return;
  }
  const M = new Map();
  for (const r of T.liste) {
    if (r[1] !== duz || (il !== '' && r[3] !== +il) || (q && !T.unvanK[r[4]].includes(q) && !T.kurumK[r[2]].includes(q))) continue;
    const k = r[2] + '|' + r[3] + '|' + r[4], g = M.get(k);
    if (g) g.push(r); else M.set(k, [r]);
  }
  const A = [...M.values()].map((g) => ({ r: g[0], eski: g[1], f: p - g[0][6] }));
  const yeten = A.filter((x) => x.f >= 0).sort((a, b) => a.f - b.f), az = A.filter((x) => x.f < 0 && x.f >= -2).sort((a, b) => b.f - a.f);
  const sat = (x) => `<div class="ts"><div><strong>${E(T.unvan[x.r[4]])}</strong><span>${E(T.kurum[x.r[2]])}${x.r[3] >= 0 ? ', ' + E(T.il[x.r[3]]) : ''}, ${S(x.r[5])} kişi</span></div><div><b>${iki(x.r[6])}</b><span>${donem(x.r[0])}</span></div><div><b class="${x.f >= 0 ? 'r' : 'k'}">${x.f >= 0 ? x.f < 0.05 ? 'tam sınırda' : iki(x.f) + ' üstünde' : iki(-x.f) + ' eksik'}</b><span>${x.eski ? 'önceki ' + iki(x.eski[6]) : 'tek dönem'}</span></div></div>`;
  $('t-oz').innerHTML = `<span><b>${S(yeten.length)}</b>kadroya yetiyordu</span><span><b>${S(yeten.reduce((t, x) => t + x.r[5], 0))}</b>kişi yerleşmiş</span><span><b>${S(az.length)}</b>kadroyu en çok 2 puanla kaçırıyordun</span>`;
  $('t-liste').innerHTML = (yeten.length ? `<h2>Puanının yettiği en yüksek kadrolar</h2>${yeten.slice(0, kac).map(sat).join('')}` : '<h2>Bu seçimde puanının yettiği kadro yok</h2><p>Başka il seç ya da unvanı sil.</p>')
    + (az.length ? `<h2 style="margin-top:44px">Az farkla kaçırdıkların</h2>${az.slice(0, 8).map(sat).join('')}` : '');
  $('t-cok').hidden = yeten.length <= kac;
}
for (const x of ['t-puan', 't-duz', 't-ara', 't-il']) $(x).addEventListener('input', () => { kac = 30; ciz(); });
$('t-cok').addEventListener('click', () => { kac += 30; ciz(); });
fetch('/s/tercih.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((v) => {
  T = { ...v, unvanK: v.unvan.map(K), kurumK: v.kurum.map(K) };
  $('t-il').insertAdjacentHTML('beforeend', v.il.map((x, k) => `<option value="${k}">${E(x)}</option>`).join(''));
  $('t-l').innerHTML = v.unvan.map((x) => `<option value="${E(x)}">`).join('');
  ciz();
}).catch(() => { $('t-liste').textContent = 'Puanlar yüklenemedi. Sayfayı yenile.'; });

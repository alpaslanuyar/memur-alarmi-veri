// İlan sayfası: kalan günü o anki saate göre yazar, paylaşma düğmesini çalıştırır.
import { kalan } from './ortak.js';
for (const x of document.querySelectorAll('[data-son]')) x.textContent = kalan(x.dataset.son, Date.now());
const doldu = document.querySelector('.doldu[data-bitis]');
if (doldu && new Date(doldu.dataset.bitis) <= Date.now()) doldu.hidden = false;
const b = document.getElementById('paylas');
b.hidden = false;
b.addEventListener('click', async () => {
  const url = location.origin + location.pathname;
  try {
    if (navigator.share) return await navigator.share({ title: document.title, url });
    await navigator.clipboard.writeText(url);
    b.textContent = 'Link kopyalandı';
  } catch (e) { if (e.name !== 'AbortError') b.textContent = 'Kopyalanamadı, adresi elle kopyala'; }
});

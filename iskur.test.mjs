import test from 'node:test';
import assert from 'node:assert/strict';
import { ayrinti, form, grupla, ilanYap, satirlar, sec, yaz } from './iskur.mjs';
const T = Date.parse('2026-12-31T12:00:00+03:00');
const sp = (k, v) => `<span id="ctl04_x_ctl02_${k}">${v}</span>`;
const satirHtml = ({ uid = 'AbC%2f12345678%3d', meslek = 'Tren Makinisti(Demiryolu)', kurum = 'TCDD TAŞIMACILIK A.Ş GENEL MÜDÜRLÜĞÜ', sure = 'Daimi', kadro = 8, alan = 'Ülke', yer = 'EDİRNE / EDİRNE MERKEZ', no = '00009952473', son = '4.01.2027', ozel = '' } = {}) =>
  `<a onclick="PopupJobDetails(&#39;/Istihdam/AcikIsIlanDetay.aspx?uiID=${uid}&#39;,&#39;Kamu&#39;,&#39;0&#39;);" style="x">\n ${meslek}</a>&nbsp;${ozel ? `<img src="../Images/${ozel}.gif" />` : ''}${sp('ctlIsverenDL', kurum)}${sp('ctlIsverenTurDL', 'Kamu')}${sp('ctlCalismaPeriyotDL', sure)}${sp('Label9', kadro)}${sp('ctlCalismaYeriDL', `${alan} Geneli Başvuru (Çalışma Yeri: ${yer})`)}<a onclick="PopupJobDetails(&#39;/Istihdam/AcikIsIlanDetay.aspx?uiID=${uid}&#39;);">${no}</a>${sp('ctlSonBasvuruTarihi', son)}`;
const detay = ({ baslik = 'Kura ve Kurum Sınavına Tabi Talebe İlişkin', ozel = 'Şartlar.', az = 'İlköğretim', fazla = 'Önlisans', yil = '', bolum } = {}) => `<h3>Genel Hususlar ve Özel Şartlar</h3> TALEBE: A) ${baslik} Genel Hususlar 1) KPSS’ye tabi ilanlar vb. yasal işlem yapma hakları saklıdır. ${ozel} <b>Nitelik ve Beceriler</b> Meslek Deneyim Aşçı ${yil} Yıl &nbsp Öğrenim ` +
  (bolum ? bolum.map(([b, s], k) => `<span id="a_repeaterOgrGenelFakulte_ctl0${k}_ctlGenelBolumAdiLabel">${b}</span><span id="a_repeaterOgrGenelFakulte_ctl0${k}_ctlGenelOgrenimSeviyesiLabel">${s}</span>`).join('') : `En Az Öğrenim Seviyesi : ${az} En Fazla Öğrenim Seviyesi : ${fazla} ×`) + ' İlan Geri Bildirim Formu';
const S = (o, d) => { const [x] = satirlar(satirHtml(o)); if (d) x.d = ayrinti(detay(d)); return x; };

test('arama satırı', () => assert.deepEqual(S({ ozel: 'eskihukumlu' }), { uid: 'AbC%2f12345678%3d', meslek: 'Tren Makinisti(Demiryolu)', kurum: 'TCDD TAŞIMACILIK A.Ş GENEL MÜDÜRLÜĞÜ', tur: 'Kamu', sure: 'Daimi', kadro: 8, alan: 'Ülke', il: 'Edirne', ozel: 'eskihukumlu', no: '00009952473', son: '2027-01-04' }));
test('form alanları', () => assert.deepEqual(form('<input type="hidden" name="a" value="x&amp;y" /><input type="radio" name="r" value="1"><select name="s"><option value="">Tümü</option><option selected="selected" value="3">c</option></select>'), { a: 'x&y', s: '3' }));
test('KPSS başlıktan anlaşılır, genel hususlarda geçmesi sayılmaz', () => {
  assert.match(ayrinti(detay()).kura, /^KPSS yok, noter kurası ve/); assert.match(ayrinti(detay({ baslik: 'Doğrudan Kuraya Tabi Talebe İlişkn' })).kura, /doğrudan/);
  const s = ayrinti(detay({ baslik: 'Sınava Tabi Talebe İlişkin' })); assert.equal(s.kura, ''); assert.equal(s.sinav, true); assert.equal(ayrinti('<p>bakım</p>'), null);
});
test('öğrenim: aralık, üst sınırsız, bölüm listesi, farketmez', () => {
  assert.deepEqual(Object.keys(ayrinti(detay()).seviye), ['İlköğretim', 'Lise', 'Önlisans']); assert.deepEqual(Object.keys(ayrinti(detay({ az: 'Ortaöğretim (Lise ve Dengi)', fazla: '' })).seviye), ['Lise', 'Önlisans', 'Lisans']);
  assert.deepEqual(ayrinti(detay({ bolum: [['MAKİNE', 'Önlisans'], ['ELEKTRİK', 'Önlisans']] })).seviye, { 'Önlisans': ['Makine', 'Elektrik'] }); assert.deepEqual(ayrinti(detay({ bolum: [['Farketmez', 'Ortaöğretim (Lise ve Dengi)']] })).seviye, { Lise: ['*'] });
  assert.equal(ayrinti(detay({ az: 'Bilinmeyen' })), null);
});
test('şartlar metinden', () => {
  const a = ayrinti(detay({ ozel: 'Medeni haklarını kullanma ehliyetine sahip olmak, 18 yaşını tamamlamış olmak, B sınıfı ehliyeti olan, 18 – 50 yaş aralığında. Sadece erkek adaylar başvuracaktır.', yil: 1 }));
  assert.deepEqual(a.ek, ['İlanda 18-50 yaş şartı var', 'En az 1 yıl deneyim', 'B sınıfı ehliyet']); assert.equal(a.cinsiyet, 'Erkek'); assert.equal(a.ehliyetsiz, false); assert.equal(a.acikBolum, true);
  const b = ayrinti(detay({ ozel: 'Medeni haklarını kullanma ehliyetine sahip olmak. Ziraat bölümünden mezun olmak. Bayan personel tercih edilecektir. 18 yaşını doldurmuş olmak.' }));
  assert.deepEqual(b.ek, ['Bölüm şartını ilandan kontrol et', 'Cinsiyet şartını ilandan kontrol et']); assert.equal(b.ehliyetsiz, true); assert.equal(b.acikBolum, false); assert.equal(b.cinsiyet, undefined);
  assert.deepEqual(ayrinti(detay({ ozel: '18 yaşını tamamlamış olmak ve 36 yaşından gün almamış olmak.' })).ek, ['İlanda üst yaş sınırı var: 36']); assert.deepEqual(ayrinti(detay({ ozel: 'Yaş sınırı 35 olarak uygulanır.' })).ek, ['Yaş şartını ilandan kontrol et']);
});
test('aynı kurumun kayıtları tek ilan olur', () => {
  const l = [S({ no: '00000000001' }, { baslik: 'Sınava Tabi', bolum: [['MAKİNE', 'Önlisans']] }), S({ no: '00000000002', kadro: 20, yer: 'MERSİN / AKDENİZ' }, { baslik: 'Sınava Tabi', bolum: [['MAKİNE', 'Önlisans']] }), S({ no: '00000000003', ozel: 'eskihukumlu' }, {})], g = grupla(l);
  assert.deepEqual(g.map((x) => x.length), [2, 1]);
  const i = ilanYap(g[0], T); assert.deepEqual([i.id, i.kurum, i.unvan, i.kadro, i.kpss, i.eklenmeSaat, i.son], ['iskur-tcdd-tasimacilik-20270104-kpss', 'TCDD Taşımacılık', 'Tren Makinisti (Demiryolu)', 28, 'P93', '12:00', '2027-01-04T23:59:00+03:00']);
  assert.deepEqual(i.dagilim, [['Mersin', 20], ['Edirne', 8]]); assert.deepEqual(i.grup, [{ seviye: 'Önlisans', min: 0, bolum: ['Makine'], ehliyet: [] }]);
  const h = ilanYap(g[1], T); assert.match(h.id, /-eski-hukumlu$/); assert.equal(h.kpss, 'istenmiyor'); assert.ok(h.sart.includes('Yalnızca eski hükümlü adaylar başvurabilir'));
  assert.equal(ilanYap(g[0], T + 9e7, { ...i, eklenme: '2026-12-01' }).eklenme, '2026-12-01');
});
test('hangi ilan eklenir', () => {
  const g = grupla([S()]), elle = { id: 'tcdd-1', tur: 'iskur', kurum: 'TCDD Taşımacılık', son: '2027-01-04T23:59:00+03:00', kadro: 8 };
  assert.equal(sec(g, [], {}).ekle.length, 1); assert.equal(sec(g, [], { '00009952473': '2027-01-04' }).ekle.length, 0);
  const e = sec(g, [elle], {}); assert.deepEqual([e.ekle.length, e.tamam.length, e.uyari.length], [0, 1, 0]); assert.equal(sec(g, [{ ...elle, kadro: 3 }], {}).uyari.length, 1);
  assert.equal(sec(g, [{ ...elle, id: 'iskur-tcdd-tasimacilik-20270104' }], {}).ekle.length, 1); assert.equal(sec(g, [{ ...elle, son: '2027-02-04T23:59:00+03:00' }], {}).ekle.length, 1);
});
test('listede her ilan tek satırdadır', () => { const v = { guncelleme: 'x', beklenen: [], ilanlar: [{ id: 'a' }, { id: 'b' }] }; assert.equal(yaz(v), '{"guncelleme":"x","beklenen":[],"ilanlar":[\n{"id":"a"},\n{"id":"b"}\n]}\n'); assert.deepEqual(JSON.parse(yaz(v)), v); });

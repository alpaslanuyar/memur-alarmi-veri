import { satirlar, form, ayrinti } from './iskur.mjs';
import { coz } from './robot.mjs';
const B='https://esube.iskur.gov.tr/Istihdam/', A=B+'AcikIsIlanAra.aspx'; let c={};
const al=async(u,v)=>{await new Promise(r=>setTimeout(r,600));const r=await fetch(u,{method:v?'POST':'GET',body:v&&new URLSearchParams(v),headers:{cookie:Object.entries(c).map(x=>x.join('=')).join('; ')}});for(const x of r.headers.getSetCookie()){const[a,...d]=x.split(';')[0].split('=');c[a]=d.join('=')}return r.text()};
let t=await al(A);const f=(t,h)=>al(A,{...form(t),ctl04$IsyeriTuruRadios:'kamuRadio',__EVENTTARGET:h,__EVENTARGUMENT:''});
t=await f(t,'ctl04$ctlAcikIsPageCommand$CommandItem_Search');let l=satirlar(t);
for(let i=0;i<8;i++){t=await f(t,'ctl04$ctlDataPagerDetay$btnNext');l.push(...satirlar(t))}
const gor=new Set();
for(const x of l){const k=x.kurum+x.meslek+x.ozel;if(gor.has(k)||/TCDD/.test(x.kurum))continue;gor.add(k);
 const h=await al(B+'AcikIsIlanDetay.aspx?uiID='+x.uid),d=coz(h.replace(/<(script|style)[\s\S]*?<\/\1>|<[^>]+>/g,' ')),g=d.indexOf('Genel Hususlar ve Özel'),n=d.indexOf('Nitelik ve Beceriler',g);
 console.log('G',x.kurum.slice(0,20),'|',x.meslek,'|',x.ozel,'|',!!ayrinti(h),'|',d.slice(g+32,g+190));
 console.log('  N',d.slice(n,n+520).split('İlan Geri')[0]);
 console.log('  I',[...new Set([...h.matchAll(/id="ctl01_ctlIsIlanBilgileri_([^"]*(?:Ogr|ogr|Alan|Dal|Bolum)[^"]*)"/g)].map(m=>m[1].replace(/ctl\d+/,'#')))].join(' '));
}

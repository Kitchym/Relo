/* Price Suggestion: a lookup in PRC_DATA (js/pricedata.js). No server, no AI. */
const PRC_MIN=5;
const PRCT={en:{btn:'Price Suggestion',pick:'Choose a brand to see a price suggestion.',none:'Not enough price data for this brand and type yet.',
range:'Similar items were usually listed at ฿{a}–{b}',use:'Use ฿{m}',from:'Middle price of {n} Thai listings collected {d}. These are asking prices, not sale prices. Condition is not taken into account.',
vint:'Vintage or rare pieces can be worth far more.'},
th:{btn:'แนะนำราคา',pick:'เลือกแบรนด์เพื่อดูราคาแนะนำ',none:'ยังมีข้อมูลราคาของแบรนด์และประเภทนี้ไม่พอ',
range:'สินค้าใกล้เคียงมักตั้งราคา ฿{a}–{b}',use:'ใช้ ฿{m}',from:'ราคากลางจาก {n} ประกาศในไทย (เก็บข้อมูลเมื่อ {d}) เป็นราคาที่ผู้ขายตั้ง ไม่ใช่ราคาที่ขายได้จริง และไม่ได้คิดตามสภาพสินค้า',
vint:'ของวินเทจหรือของหายากอาจมีราคาสูงกว่ามาก'}};
const prcKey=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
// middle price and the middle half of the listings, rounded to 10 baht
function prcFind(cat,brand){const v=PRC_DATA.filter(r=>r[0]===cat&&r[1]===prcKey(brand)).map(r=>r[2]).sort((a,b)=>a-b);
if(v.length<PRC_MIN)return null;
const q=p=>{const x=(v.length-1)*p,i=Math.floor(x),j=Math.ceil(x);return Math.round((v[i]+(v[j]-v[i])*(x-i))/10)*10};
return {n:v.length,low:q(.25),mid:q(.5),high:q(.75)}}
function prcHtml(f){const T=PRCT[L];if(!f.prc)return '';
if(!prcKey(f.brand))return `<div class="sub">${T.pick}</div>`;
const r=prcFind(f.cat,f.brand);if(!r)return `<div class="sub">${T.none}</div>`;
return `<b>${T.range.replace('{a}',r.low.toLocaleString('en-US')).replace('{b}',r.high.toLocaleString('en-US'))}</b>
<div class="sub">${T.from.replace('{n}',r.n).replace('{d}',PRC_DATE[L])} ${T.vint}</div>
<button type="button" class="mzauto amgo" data-a="prcuse" data-v="${r.mid}">${T.use.replace('{m}',r.mid.toLocaleString('en-US'))}</button>`}
const prcBtn=f=>`<button type="button" class="mzauto amgo" data-a="prcsug" aria-expanded="${!!f.prc}">💡 ${PRCT[L].btn}</button>`;
const prcBox=f=>`<div id="prcbox" class="prcbox" aria-live="polite"${f.prc?'':' hidden'}>${prcHtml(f)}</div>`;
document.addEventListener('click',e=>{const el=e.target.closest('[data-a=prcsug],[data-a=prcuse]');if(!el)return;e.preventDefault();
if(el.dataset.a==='prcuse')S.f.price=el.dataset.v;else S.f.prc=!S.f.prc;
const y=scrollY;render();scrollTo(0,y)});
// the brand is typed without redrawing the form, so refresh the box as it changes
document.addEventListener('input',e=>{if(e.target.id!=='brin'&&e.target.id!=='brot')return;const b=document.getElementById('prcbox');if(b&&S.f.prc)b.innerHTML=prcHtml(S.f)});

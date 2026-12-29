/* Fees and boosted listings. Needs upgrade-fees.sql.
   The numbers live in the database table "fees" (Supabase > Table Editor > fees), so the team can change them without touching code.
   Until that table exists, no fees are added (so checkout keeps working with the old database). */
const FE={en:{prot:'Buyer protection ({p}%)',fixed:'Transaction fee',fees:'Buyer protection and fees',comm:'SaiMai commission ({p}%)',
boosted:'Boosted',boost:'Boost',boostQ:'Boost "{t}" for {h} hours for {p}? It shows first in Browse with a "Boosted" tag.\n\nTest version: no money is charged yet.',
boostMore:'Add {h} more hours for {p}?\n\nTest version: no money is charged yet.',boostOk:'Boosted until {d}',left:'{n}h left',leftM:'under 1h left',
boostSql:'Boosting needs a database update: run upgrade-fees.sql in Supabase.',boostLong:'This item is already boosted for a long time.'},
th:{prot:'ค่าคุ้มครองผู้ซื้อ ({p}%)',fixed:'ค่าธรรมเนียมรายการ',fees:'ค่าคุ้มครองผู้ซื้อและค่าธรรมเนียม',comm:'ค่าคอมมิชชัน SaiMai ({p}%)',
boosted:'โปรโมต',boost:'โปรโมต',boostQ:'โปรโมต "{t}" {h} ชั่วโมง ราคา {p}? สินค้าจะขึ้นก่อนในหน้าดูสินค้า พร้อมป้าย "โปรโมต"\n\nเวอร์ชันทดลอง: ยังไม่มีการเก็บเงินจริง',
boostMore:'เพิ่มอีก {h} ชั่วโมง ราคา {p}?\n\nเวอร์ชันทดลอง: ยังไม่มีการเก็บเงินจริง',boostOk:'โปรโมตถึง {d}',left:'เหลือ {n} ชม.',leftM:'เหลือไม่ถึง 1 ชม.',
boostSql:'ต้องอัปเดตฐานข้อมูลก่อน: รัน upgrade-fees.sql ใน Supabase',boostLong:'สินค้านี้โปรโมตไว้นานแล้ว'}};
const fe=k=>FE[L][k];

/* ---------- the numbers ---------- */
// run f once every script has loaded (a quick answer from the database can come back before main.js has run)
const whenReady=f=>document.readyState==='loading'?document.addEventListener('DOMContentLoaded',()=>f()):f();
S.fees={pct:0,fixed:0,spct:0,boost:30,hours:48,ok:false};
const FEE_KEYS={buyer_protection_pct:'pct',transaction_fee:'fixed',seller_commission_pct:'spct',boost_price:'boost',boost_hours:'hours'};
const feeP=!sb?Promise.resolve():sb.from('fees').select('key,value').then(r=>{if(r.error||!r.data)return;
r.data.forEach(x=>{const k=FEE_KEYS[x.key];if(k)S.fees[k]=+x.value});S.fees.ok=true;whenReady(render)},()=>{});
// fees for a checkout: one group per seller ({rows:[{price}]}); the same sums as place_orders() in the database
function feesFor(gs){const f=S.fees;if(!f.ok||!gs.length)return {prot:0,fixed:0,all:0};
const prot=gs.reduce((s,g)=>s+Math.floor(g.rows.reduce((a,r)=>a+r.price,0)*f.pct/100+0.5),0),fixed=Math.round(f.fixed);return {prot,fixed,all:prot+fixed}}
// the fee lines under the shipping line
const feeLines=x=>(x.prot?`<div class="tot"><span>${fe('prot').replace('{p}',S.fees.pct)}</span><span>${baht(x.prot)}</span></div>`:'')+(x.fixed?`<div class="tot"><span>${fe('fixed')}</span><span>${baht(x.fixed)}</span></div>`:'');
// what the seller gets from an order
const sellerGets=o=>o.total-(o.buyer_fee||0)-(o.seller_fee||0);

/* ---------- boosts ---------- */
S.bo={}; // listing (database id) -> when its boost ends (ms)
function boLoad(){if(!sb)return;return sb.from('boosts').select('listing,ends_at').gt('ends_at',new Date().toISOString()).then(r=>{if(r.error)return;const m={};
(r.data||[]).forEach(b=>{const t=Date.parse(b.ends_at);if(t>(m[b.listing]||0))m[b.listing]=t});S.bo=m;render()},()=>{})}
const loadDb0=loadDb;
loadDb=function(){return loadDb0().then(boLoad)};
const isBoost=i=>!!(i.db&&!i.sold&&S.bo[i.db]>Date.now());
const boLeft=i=>{const h=Math.floor((S.bo[i.db]-Date.now())/36e5);return h<1?fe('leftM'):fe('left').replace('{n}',h)};
const boostTag=i=>isBoost(i)?`<span class="bsttag">🚀 ${fe('boosted')}</span>`:'';
// My listings: boost button, or how long the boost has left (tap to add more time)
const boostChip=i=>!i.db||i.sold?'':`<button class="chip${isBoost(i)?' bston':''}" data-a="boost" data-id="${i.id}">🚀 ${isBoost(i)?fe('boosted')+' · '+boLeft(i):fe('boost')+' '+baht(S.fees.boost)}</button>`;
async function boostGo(i){const f=S.fees,on=isBoost(i),q=(on?fe('boostMore'):fe('boostQ')).replace('{t}',nm(i)).replace('{h}',f.hours).replace('{p}',baht(f.boost));
if(!confirm(q))return;const r=await sb.rpc('boost_listing',{lid:i.db});
if(r.error){const m=r.error.message+' '+(r.error.code||'');toast(/schema cache|PGRST20|does not exist/i.test(m)?fe('boostSql'):/TOO_LONG/.test(m)?fe('boostLong'):/SOLD/.test(m)?my('soldNote'):r.error.message);return}
S.bo[i.db]=Date.parse(r.data);render();toast(fe('boostOk').replace('{d}',new Date(r.data).toLocaleString(L==='th'?'th-TH':'en-GB',{weekday:'short',hour:'2-digit',minute:'2-digit'})))}
document.addEventListener('click',e=>{const el=e.target.closest('[data-a=boost]');if(!el)return;const i=items.find(x=>x.id===+el.dataset.id);if(i&&isMine(i))boostGo(i)});
setInterval(()=>{if(Object.values(S.bo).some(t=>t<Date.now())){Object.keys(S.bo).forEach(k=>{if(S.bo[k]<Date.now())delete S.bo[k]});if(S.v==='browse'||S.v==='mine')render()}},60000); // boosts run out

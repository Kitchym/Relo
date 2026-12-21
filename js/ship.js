/* Shipping prices by parcel size. The seller picks a size when listing; the buyer pays the courier's price for that size.
   One parcel per seller: several items from the same seller are packed together, so the parcel can move up a size.
   CHANGE PRICES in Supabase: Table Editor > ship_prices (loaded by shLoad() in problems.js; the database uses the same table).
   The prices below are only used until that has loaded. Baht for a parcel up to 1 kg (s), 3 kg (m), 5 kg (l), 10 kg (xl).
   Flat, approximate prices: the real price + at least 5 baht, rounded up to the next 5, so small changes don't leave sellers short.
   Real prices on 21 Dec 2026 (Bangkok to another province, with fuel surcharge where shown):
   - Flash 38/48/63/118: flashexpress.co.th/fle/check-price (boxes up to 40 / 60 / 80 / 105 cm, width+length+height)
   - KEX (used to be Kerry) 46/56/76/141: th.kex-express.com/th/services/price-estimation (by weight only)
   - Thailand Post EMS 70/140/220/490: NOT from the official site. Third-party 2025 table (67/137/217/487) + 3 baht fuel surcharge.
   Within Bangkok is cheaper (KEX: 35/45/65/130). Remote areas and islands cost extra; that isn't added here. */
const SH=[['Flash',{s:45,m:55,l:70,xl:125}],['KEX (Kerry)',{s:55,m:65,l:85,xl:150}],['ไปรษณีย์ไทย EMS / Thailand Post EMS',{s:75,m:145,l:225,xl:495}]];
const PS=['s','m','l'],PSW={s:1,m:3,l:6}; // how much room each size takes: 3 small = 1 medium, 2 medium = 1 large
const PC={en:{ps:'Parcel size',psHint:'The size once it\'s packed. The buyer pays the shipping.',s:'Small',m:'Medium',l:'Large',xl:'Extra large',sS:'Up to 1 kg',mS:'Up to 3 kg',lS:'Up to 5 kg',sE:'T-shirt, dress, shorts',mE:'Jeans, shoes, jacket',lE:'Heavy coat, boots, a set',from:'Shipping from {p}',parcel:'{s} parcel'},
th:{ps:'ขนาดพัสดุ',psHint:'ขนาดหลังแพ็กแล้ว ผู้ซื้อเป็นคนจ่ายค่าส่ง',s:'เล็ก',m:'กลาง',l:'ใหญ่',xl:'ใหญ่พิเศษ',sS:'ไม่เกิน 1 กก.',mS:'ไม่เกิน 3 กก.',lS:'ไม่เกิน 5 กก.',sE:'เสื้อยืด เดรส ขาสั้น',mE:'ยีนส์ รองเท้า แจ็คเก็ต',lE:'โค้ทหนา บูต หลายชิ้น',from:'ค่าส่งเริ่มต้น {p}',parcel:'พัสดุขนาด{s}'}};
const pc=k=>PC[L][k];
// usual size for a category (older listings have no size saved)
const psDef=cat=>['outerwear','pants','shoes','bags'].includes(cat)?'m':'s';
const psOf=i=>PS.includes(i.ps)?i.ps:psDef(i.cat);
// the size of one parcel holding all these items
function psPack(list){const w=list.reduce((n,i)=>n+PSW[psOf(i)],0);return w<=1?'s':w<=3?'m':w<=6?'l':'xl'}
const shFee=(list,k=S.ship)=>SH[k][1][psPack(list)];
const psName=s=>pc('parcel').replace('{s}',pc(s));
const psTag=i=>`<div class="sub">📦 ${psName(psOf(i))} · ${pc('from').replace('{p}',baht(Math.min(...SH.map((_,k)=>shFee([i],k)))))}</div>`;
// checkout: pick a courier; groups = one list of items per seller
const shipPick=gs=>`<div class="sub">${t('ship')}</div><div class="ship">${SH.map((s,k)=>`<button class="${k===S.ship?'on':''}" data-a="ship" data-id="${k}">${s[0]}<br><b>${baht(gs.reduce((n,g)=>n+shFee(g,k),0))}</b></button>`).join('')}</div>`;
// sell form: pick a size (starts on the usual size for the category)
const psPick=f=>{const cur=psOf(f);return `<div><div class="pslab">${pc('ps')}</div><div class="pspick" role="radiogroup" aria-label="${pc('ps')}">${PS.map(s=>`<button type="button" role="radio" aria-checked="${s===cur}" class="${s===cur?'on':''}" data-a="pspick" data-id="${s}"><b>${pc(s)}</b><span>${pc(s+'S')}</span><small>${pc(s+'E')}</small></button>`).join('')}</div><div class="sub" style="margin-top:6px">${pc('psHint')} ${pc('from').replace('{p}',baht(Math.min(...SH.map(c=>c[1][cur]))))}</div></div>`};
document.addEventListener('click',e=>{const el=e.target.closest('[data-a=pspick]');if(el){S.f.ps=el.dataset.id;render()}});

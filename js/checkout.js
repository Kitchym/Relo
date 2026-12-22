/* Checkout page, used by "Buy now" and by basket checkout.
   Step 1 Review: items (grouped by seller: one parcel and one shipping fee per seller), deliver-to address, courier.
   Step 2 Pay: PromptPay QR (demo).  Step 3 Done.
   This is where real orders, real payment and real shipping will plug in later. */
const CO={en:{co:'Checkout',stRev:'Review',stPay:'Pay',stDone:'Done',items:'Items',from:'From',cont:'Continue to payment',needAddr:'Add a delivery address first.',needLogin:'Log in to check out.',
payTo:'Scan to pay',shipTo2:'Shipping to',paid:'I\'ve paid',back2:'Back',doneT:'Order placed!',doneS:'The seller will ship your order. Follow it in My orders. (Demo: no real payment was made.)',keep:'Keep shopping',parcel:'parcel',parcels:'parcels',seller:'Seller'},
th:{co:'ชำระเงิน',stRev:'ตรวจสอบ',stPay:'ชำระเงิน',stDone:'เสร็จสิ้น',items:'สินค้า',from:'จาก',cont:'ไปหน้าชำระเงิน',needAddr:'เพิ่มที่อยู่จัดส่งก่อน',needLogin:'เข้าสู่ระบบเพื่อชำระเงิน',
payTo:'สแกนเพื่อชำระเงิน',shipTo2:'จัดส่งที่',paid:'ชำระเงินแล้ว',back2:'ย้อนกลับ',doneT:'สั่งซื้อเรียบร้อย!',doneS:'ผู้ขายจะจัดส่งสินค้าให้คุณ ติดตามได้ที่คำสั่งซื้อของฉัน (เดโม: ยังไม่มีการชำระเงินจริง)',keep:'ช้อปต่อ',parcel:'พัสดุ',parcels:'พัสดุ',seller:'ผู้ขาย'}};
const co=k=>CO[L][k];
S.co=null; // {items:[{id,price}], src:'buy'|'basket', bk, step:'review'|'pay'|'done', back:{v,d}}

function coStart(list,src,bk){S.co={items:list,src,bk,step:'review',back:{v:S.v,d:S.d&&{id:S.d.id,m:'view'}}};S.d=null;S.v='checkout';render();scrollTo(0,0)}
// the items with their details, grouped by seller
function coGroups(){const g=new Map();(S.co.items||[]).forEach(x=>{const i=items.find(y=>y.id===x.id);if(!i)return;const k=i.sellerId||i.sel;
if(!g.has(k))g.set(k,{name:(i.sellerId&&S.names[i.sellerId])||i.sel,rows:[]});g.get(k).rows.push({i,price:i.db?buyPrice(i):x.price||i.price})});return [...g.values()]}
function coTotals(gs){const n=gs.reduce((s,g)=>s+g.rows.length,0),sub=gs.reduce((s,g)=>s+g.rows.reduce((a,r)=>a+r.price,0),0),ship=gs.reduce((s,g)=>s+shFee(g.rows.map(r=>r.i)),0);const f=feesFor(gs);return {n,sub,ship,prot:f.prot,fixed:f.fixed,tot:sub+ship+f.all,par:gs.length}}
const coSum=x=>`<div class="tot"><span>${t('itemP')} (${x.n})</span><span>${baht(x.sub)}</span></div><div class="tot"><span>${t('shipP')} (${SH[S.ship][0]} · ${x.par} ${x.par>1?co('parcels'):co('parcel')})</span><span>${baht(x.ship)}</span></div>${feeLines(x)}<div class="tot"><b>${t('tot')}</b><b class="pr">${baht(x.tot)}</b></div>`;
const coSteps=st=>`<ol class="costeps">${[['review',co('stRev')],['pay',co('stPay')],['done',co('stDone')]].map(([k,l],n)=>`<li class="${k===st?'on':''}${['review','pay','done'].indexOf(st)>n?' ok':''}">${l}</li>`).join('')}</ol>`;
const coAddr=()=>S.ads&&S.ads.find(a=>a.id===S.adSel);

function checkoutHTML(){const c=S.co;if(!c)return `<div class="empty">${co('co')}</div>`;const gs=coGroups(),x=coTotals(gs);
if(!gs.length){S.co=null;S.v='browse';return gridHTML()}
if(c.step==='done')return `${coSteps('done')}<div class="codone"><div class="cobig">✓</div><h2>${co('doneT')}</h2><div class="sub">${co('doneS')}</div><div class="cobox">${coSum(c.final)}</div>${S.u?`<button class="btn" data-a="acgo" data-id="orders">🧾 ${od('view')}</button>`:''}<button class="btn o" data-a="nav" data-id="browse">${co('keep')}</button></div>`;
const back=`<button class="btn o" data-a="coback">${t('back')}</button>`;
if(c.step==='pay'){const a=coAddr();return `${back}${coSteps('pay')}<h2>${t('pay')}</h2>
<div class="cobox" style="text-align:center"><div class="sub">${co('payTo')}</div><div style="display:grid;place-items:center">${qr()}</div><b class="pr" style="font-size:26px">${baht(x.tot)}</b></div>
${a?`<div class="cobox"><div class="sub">${co('shipTo2')} · ${SH[S.ship][0]}</div><b>${esc(a.name)} · ${esc(a.phone)}</b><div class="sub">${adText(a)}</div></div>`:''}
<div class="cobox">${coSum(x)}</div><div class="sub">${t('demo')}</div><button class="btn" style="width:100%" data-a="copaid">${co('paid')}</button>`}
return `${back}${coSteps('review')}<h2>${co('co')}</h2>
<div class="cosec"><h3>${co('items')}</h3>${gs.map(g=>`<div class="cobox"><div class="bksel"><div class="av">${esc((g.name||'?')[0].toUpperCase())}</div>${co('seller')} <b>${esc(g.name)}</b><span class="stc psz">📦 ${psName(psPack(g.rows.map(r=>r.i)))} · ${baht(shFee(g.rows.map(r=>r.i)))}</span></div>${g.rows.map(r=>`<div class="bkrow"><div class="bkph">${pic(r.i)}</div><div class="bkinfo"><span class="nm">${esc(nm(r.i))}</span><span class="sub">${esc(r.i.brand)} · ${t('g_'+r.i.g)} ${isz(r.i)}</span></div><div class="bkpr">${r.price<r.i.price?`<s>${baht(r.i.price)}</s>`:''}<b>${baht(r.price)}</b></div></div>`).join('')}</div>`).join('')}</div>
<div class="cosec">${shipTo()}</div>
<div class="cosec">${shipPick(gs.map(g=>g.rows.map(r=>r.i)))}</div>
${finalBox()}<div class="cobox">${coSum(x)}</div><button class="btn" style="width:100%" data-a="copay">${co('cont')} · ${baht(x.tot)}</button>`}

document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(!el)return;const a=el.dataset.a,c=S.co;
if(a==='buy'){const i=items.find(x=>x.id===+el.dataset.id);if(i)coStart([{id:i.id,price:i.price}],'buy')}
else if(a==='bkpay'){const b=curBk();coStart(b.items.map(x=>({id:x.id,price:x.price})),'basket',b.id)}
else if(!c)return;
else if(a==='coback'){if(c.step==='pay'){c.step='review';render();return}S.co=null;S.v=c.back.v;S.d=c.back.d;render()}
else if(a==='copay'){if(!S.u){toast(co('needLogin'));return}if(!coAddr()){toast(co('needAddr'));return}
if(c.items.some(x=>{const i=items.find(y=>y.id===x.id);return i&&!i.db})){coDrop(i=>!i.db);render();toast(pb('sample'));return} // demo items
c.step='pay';render();scrollTo(0,0)}
else if(a==='copaid'){if(el.disabled)return;const gs=coGroups();el.disabled=true;const fin=coTotals(gs);ordPlace(gs,coAddr()).then(err=>{if(err){render();toast(err);return}c.final=fin;const ids=c.items.map(x=>x.id);
S.bks.forEach(b=>b.items=b.items.filter(x=>!ids.includes(x.id)));bkSave(); // bought: out of every basket
c.step='done';render();scrollTo(0,0)})}});

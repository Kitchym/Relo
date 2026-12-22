/* My orders (buyer): every checkout saves one order per seller (one parcel each).
   Tabs: To ship (paid, waiting for the seller) · On the way (shipped) · Past (received / cancelled).
   Needs upgrade-orders.sql. */
const OR={en:{orders:'My orders',ordN:'{n} orders',ordNone:'No orders yet.',up:'To ship',now:'On the way',past:'Past',
upNone:'Nothing waiting to ship.',nowNone:'Nothing on the way right now.',pastNone:'No past orders yet.',
st_paid:'Paid · waiting to ship',st_shipped:'On the way',st_delivered:'Received',st_cancelled:'Cancelled',st_refunded:'Refund approved',
more:'+{n} more',order:'Order',placed:'Ordered',shipped:'Shipped',delivered:'Received',track:'Tracking number',copy:'Copy',copied:'Copied',
noTrack:'The seller will add a tracking number when they send it.',got:'I got my order',gotQ:'Mark this order as received? Only do this once the parcel has arrived.',gotDone:'Marked as received',
from:'From',to:'Delivering to',view:'View my orders',needSql:'Orders need a database update: run upgrade-orders.sql, then upgrade-safe-orders.sql in Supabase.',onWay:'{n} on the way'},
th:{orders:'คำสั่งซื้อของฉัน',ordN:'{n} คำสั่งซื้อ',ordNone:'ยังไม่มีคำสั่งซื้อ',up:'รอจัดส่ง',now:'กำลังจัดส่ง',past:'ที่ผ่านมา',
upNone:'ไม่มีรายการรอจัดส่ง',nowNone:'ตอนนี้ไม่มีพัสดุกำลังจัดส่ง',pastNone:'ยังไม่มีคำสั่งซื้อที่ผ่านมา',
st_paid:'ชำระแล้ว · รอจัดส่ง',st_shipped:'กำลังจัดส่ง',st_delivered:'ได้รับแล้ว',st_cancelled:'ยกเลิก',st_refunded:'อนุมัติคืนเงินแล้ว',
more:'+อีก {n} ชิ้น',order:'คำสั่งซื้อ',placed:'สั่งซื้อ',shipped:'จัดส่งแล้ว',delivered:'ได้รับแล้ว',track:'เลขพัสดุ',copy:'คัดลอก',copied:'คัดลอกแล้ว',
noTrack:'ผู้ขายจะใส่เลขพัสดุเมื่อส่งของแล้ว',got:'ได้รับสินค้าแล้ว',gotQ:'ยืนยันว่าได้รับพัสดุแล้ว? กดเมื่อของถึงมือแล้วเท่านั้น',gotDone:'บันทึกว่าได้รับแล้ว',
from:'จาก',to:'จัดส่งถึง',view:'ดูคำสั่งซื้อของฉัน',needSql:'ต้องอัปเดตฐานข้อมูลก่อน: รัน upgrade-orders.sql แล้วตามด้วย upgrade-safe-orders.sql ใน Supabase',onWay:'กำลังส่ง {n}'}};
const od=k=>OR[L][k];
S.ord={list:null,err:'',tab:'up',open:null}; // list null = not loaded; open = order id shown
const ordErr=r=>/relation|does not exist|schema cache|PGRST20[25]/i.test(r.error.message+' '+(r.error.code||''))?od('needSql'):r.error.message;
async function ordLoad(){if(!sb||!S.u)return;const uid=S.u.id;S.ord.list=S.ord.list||[];
const r=await sb.from('orders').select('*').eq('buyer',uid).order('created_at',{ascending:false});if(!S.u||S.u.id!==uid)return;
if(!r.error)await pbLoad(r.data.map(o=>o.id));if(!S.u||S.u.id!==uid)return;S.ord.err=r.error?ordErr(r):'';S.ord.list=r.data||[];if(S.v==='account')render()}
const ordBucket=o=>o.status==='paid'?'up':o.status==='shipped'?'now':'past';
const ordDate=d=>d?new Date(d).toLocaleDateString(L==='th'?'th-TH':'en-GB',{day:'numeric',month:'short',year:'numeric'}):'';
const ordPic=x=>pic({photos:x.photo?[x.photo]:[],clr:x.clr,cat:x.cat||'tops',col:x.col||0});
const ordChip=o=>`<span class="stc st-o${o.status}">${od('st_'+o.status)}</span>`;

const ordSz=x=>x.raw?isz(x):x.size; // newer orders keep the plain size, older ones the text shown

// place the order (one per seller). The database works out the prices and checks that everything is still for sale:
// place_orders() in upgrade-safe-orders.sql. Returns an error message or ''
async function ordPlace(gs,a){if(!sb||!S.u)return '';
const lids=gs.flatMap(g=>g.rows.map(r=>r.i.db));
await feeP;const r=await sb.rpc('place_orders',{lids,cour:SH[S.ship][0],aid:a.id,shown:coTotals(gs).tot});if(r.error)return coRefused(r);
S.ord.list=null;loadDb();return ''}

/* ---------- list ---------- */
function myOrdersHTML(){if(S.ord.open!=null)return orderHTML();if(S.ord.list===null)ordLoad();
const all=S.ord.list||[],k=S.ord.tab,by={up:[],now:[],past:[]};all.forEach(o=>by[ordBucket(o)].push(o));
const tabs=`<div class="mystats" role="tablist">${['up','now','past'].map(b=>`<button role="tab" aria-selected="${k===b}" class="${k===b?'on':''}${b==='now'&&by.now.length?' hot':''}" data-a="ordtab" data-id="${b}"><b>${by[b].length}</b>${od(b)}</button>`).join('')}</div>`;
const list=by[k];
return `${acBack()}<h2 style="margin-top:12px">${od('orders')}</h2>${S.ord.err?`<div class="sub err">${esc(S.ord.err)}</div>`:''}${tabs}
${S.ord.list===null?`<div class="empty">…</div>`:list.length?`<div class="mylist">${list.map(ordRow).join('')}</div>`
:`<div class="empty">${od(k+'None')}${all.length?'':`<br><br><button class="btn" data-a="nav" data-id="browse">${ac('browse')}</button>`}</div>`}`}
const ordRow=o=>{const it=o.items||[],f=it[0]||{};
return `<button class="ordrow" data-a="ordopen" data-id="${o.id}"><span class="bkph">${ordPic(f)}</span><span class="lin"><b>${esc(f.title||od('order'))}${it.length>1?` <span class="sub">${od('more').replace('{n}',it.length-1)}</span>`:''}</b>
<span class="sub">${od('from')} ${esc(o.seller_name||'—')} · ${ordDate(o.created_at)}</span><span class="ordst">${ordChip(o)}${pbChip(o)}<b>${baht(o.total)}</b></span></span><span class="mygo" aria-hidden="true">›</span></button>`};

/* ---------- one order ---------- */
function orderHTML(){const o=(S.ord.list||[]).find(x=>x.id===S.ord.open);
const back=`<button class="btn o" data-a="ordback">${t('back')}</button>`;if(!o)return back;
const a=o.address||{},cx=['cancelled','refunded'].includes(o.status);
const steps=[['placed',o.created_at,true],['shipped',o.shipped_at,!!o.shipped_at],['delivered',o.delivered_at,o.status==='delivered']];
return `${back}<h2 style="margin-top:12px">${od('order')} #${o.id}</h2><div class="sub">${ordDate(o.created_at)} · ${ordChip(o)}</div>
${cx?'':`<ol class="otl">${steps.map(([k,d,ok],n)=>`<li class="${ok?'ok':''}${!ok&&(n===0||steps[n-1][2])?' next':''}"><b>${od(k)}</b><span class="sub">${ok?ordDate(d):''}</span></li>`).join('')}</ol>`}
<div class="cobox"><div class="sub">${od('track')} · ${esc(o.courier)}</div>${o.tracking?`<span class="unrow"><b class="trk">${esc(o.tracking)}</b><button class="btn o" data-a="ordcopy" data-id="${esc(o.tracking)}">${od('copy')}</button></span>`:`<span class="sub">${od('noTrack')}</span>`}
${o.status==='shipped'?`<button class="btn" data-a="ordgot" data-id="${o.id}">✓ ${od('got')}</button>`:''}</div>
${pbBuyer(o)}${rvBox(o)}
<div class="cobox"><div class="bksel"><div class="av">${esc((o.seller_name||'?')[0].toUpperCase())}</div>${od('from')} <b>${esc(o.seller_name||'—')}</b></div>${ordMsgBtn(o)}
${(o.items||[]).map(x=>`<div class="bkrow"><div class="bkph">${ordPic(x)}</div><div class="bkinfo"><span class="nm">${esc(x.title)}</span><span class="sub">${esc(x.brand||'')}${ordSz(x)?' · '+esc(ordSz(x)):''}</span></div><div class="bkpr"><b>${baht(x.price)}</b></div></div>`).join('')}</div>
<div class="cobox"><div class="sub">${od('to')}</div><b>${esc(a.name||'')} · ${esc(a.phone||'')}</b><div class="sub">${a.line?adText(a):''}</div></div>
<div class="cobox"><div class="tot"><span>${t('itemP')} (${(o.items||[]).length})</span><span>${baht(o.item_total)}</span></div><div class="tot"><span>${t('shipP')} (${esc(o.courier)})</span><span>${baht(o.ship_fee)}</span></div>${o.buyer_fee?`<div class="tot"><span>${fe('fees')}</span><span>${baht(o.buyer_fee)}</span></div>`:''}<div class="tot"><b>${t('tot')}</b><b class="pr">${baht(o.total)}</b></div></div>`}

/* ---------- events ---------- */
document.addEventListener('click',e=>{const n=e.target.closest('[data-a=acgo][data-id=orders]');if(n){S.ord.open=null;S.ord.list=null}
if(e.target.closest('[data-a=logout]'))S.ord={list:null,err:'',tab:'up',open:null}},true);
document.addEventListener('click',async e=>{const el=e.target.closest('[data-a]');if(!el||!S.u)return;const a=el.dataset.a,id=el.dataset.id;
if(a==='ordtab'){S.ord.tab=id;render()}
else if(a==='ordopen'){S.ord.open=+id;render();scrollTo(0,0)}
else if(a==='ordback'){S.ord.open=null;render()}
else if(a==='ordcopy'){try{await navigator.clipboard.writeText(id);toast(od('copied'))}catch(_){}}
else if(a==='ordgot'){if(!confirm(od('gotQ')))return;const r=await sb.rpc('order_received',{oid:+id});if(r.error){toast(ordErr(r));return}
const o=S.ord.list.find(x=>x.id===+id);if(o){o.status='delivered';o.delivered_at=new Date().toISOString()}S.ord.tab='past';render();toast(od('gotDone'))}});

/* ---------- Seller side: orders people placed with you ----------
   Tabs: To ship (paid) · Shipped · Done (received / cancelled). Open an order to see the buyer's address
   and add the tracking number (order_ship). New orders: a toast / browser alert and a count on the Account tab. */
const SO={en:{sales:'Orders to ship',salesSub:'Orders people placed with you',salN:'{n} to ship',salNone:'No orders yet. When someone buys from you, it shows up here.',
toShip:'To ship',sent:'Shipped',done:'Done',upNone:'Nothing to ship right now.',sentNone:'Nothing on the way.',doneNone:'No finished orders yet.',
buyer:'Buyer',shipTo:'Ship to',copyAddr:'Copy address',addrCopied:'Address copied',courier:'Buyer chose',
how:'Pack the item, send it with any courier, then type the tracking number here.',trackPh:'Tracking number',markSent:'Mark as shipped',update:'Update tracking',
trackBad:'Enter the tracking number (4–40 characters).',sentOk:'Marked as shipped. The buyer can now track it.',youGet:'You get',
newOrd:'New order',newOrdB:'{b} bought {t}. Ship it in Account › Orders to ship.',st_paid:'To ship',st_shipped:'Shipped',st_delivered:'Received by buyer',st_cancelled:'Cancelled',st_refunded:'Refund approved'},
th:{sales:'คำสั่งซื้อที่ต้องส่ง',salesSub:'คำสั่งซื้อที่ลูกค้าสั่งจากคุณ',salN:'ต้องส่ง {n}',salNone:'ยังไม่มีคำสั่งซื้อ เมื่อมีคนซื้อของคุณจะแสดงที่นี่',
toShip:'ต้องส่ง',sent:'ส่งแล้ว',done:'เสร็จแล้ว',upNone:'ตอนนี้ไม่มีของที่ต้องส่ง',sentNone:'ไม่มีพัสดุระหว่างทาง',doneNone:'ยังไม่มีคำสั่งซื้อที่เสร็จแล้ว',
buyer:'ผู้ซื้อ',shipTo:'ส่งถึง',copyAddr:'คัดลอกที่อยู่',addrCopied:'คัดลอกที่อยู่แล้ว',courier:'ผู้ซื้อเลือก',
how:'แพ็กของ ส่งกับขนส่งเจ้าไหนก็ได้ แล้วใส่เลขพัสดุที่นี่',trackPh:'เลขพัสดุ',markSent:'ยืนยันว่าส่งแล้ว',update:'แก้ไขเลขพัสดุ',
trackBad:'ใส่เลขพัสดุ (4–40 ตัว)',sentOk:'บันทึกว่าส่งแล้ว ผู้ซื้อติดตามพัสดุได้แล้ว',youGet:'คุณได้รับ',
newOrd:'คำสั่งซื้อใหม่',newOrdB:'{b} ซื้อ {t} ส่งของได้ที่ บัญชี › คำสั่งซื้อที่ต้องส่ง',st_paid:'ต้องส่ง',st_shipped:'ส่งแล้ว',st_delivered:'ผู้ซื้อได้รับแล้ว',st_cancelled:'ยกเลิก',st_refunded:'อนุมัติคืนเงินแล้ว'}};
const so=k=>SO[L][k];
S.sal={list:null,err:'',tab:'up',open:null,uid:null,known:null,sig:''}; // known = order ids already seen (for new-order alerts)
const salToShip=()=>S.u&&S.sal.list?S.sal.list.filter(o=>o.status==='paid').length:0;
const salChip=o=>`<span class="stc st-o${o.status}">${so('st_'+o.status)}</span>`;
const buyerName=o=>S.names[o.buyer]||so('buyer');
async function salLoad(alert){if(!sb||!S.u)return;const uid=S.u.id;
const r=await sb.from('orders').select('*').eq('seller',uid).order('created_at',{ascending:false});if(!S.u||S.u.id!==uid)return;
if(r.error){S.sal.err=ordErr(r);S.sal.list=S.sal.list||[];return}
const list=r.data||[],ids=[...new Set(list.map(o=>o.buyer))].filter(id=>!(id in S.names));
if(ids.length){const p=await sb.from('profiles').select('id,name').in('id',ids);if(!p.error){ids.forEach(id=>S.names[id]='');(p.data||[]).forEach(x=>S.names[x.id]=x.name&&x.name!=='user'?x.name:'')}}
const fresh=S.sal.known?list.filter(o=>o.status==='paid'&&!S.sal.known.has(o.id)):[];
await pbLoad(list.map(o=>o.id));if(!S.u||S.u.id!==uid)return;S.sal.known=new Set(list.map(o=>o.id));S.sal.err='';S.sal.list=list;
if(alert)fresh.forEach(salAlert);
// keep what you're typing: only redraw the seller pages when no tracking box is in use
const sig=JSON.stringify(list.map(o=>[o.id,o.status,o.tracking,S.prb[o.id]&&[S.prb[o.id].status,S.prb[o.id].reply,S.prb[o.id].created_at]])),same=sig===S.sal.sig;S.sal.sig=sig;
if(!same&&S.v==='account'&&(S.as==='sales'||!S.as)&&!(document.activeElement&&/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)))render();else salPaint()}
function salAlert(o){const it=o.items||[],title=(it[0]||{}).title||'',more=it.length>1?' '+od('more').replace('{n}',it.length-1):'',
body=so('newOrdB').replace('{b}',buyerName(o)).replace('{t}',title+more);
if(document.hidden&&canNotify()&&Notification.permission==='granted'){const n=new Notification('📦 '+so('newOrd'),{body,tag:'relo-ord-'+o.id});
n.onclick=()=>{window.focus();setMode('sell',true);pgClose();S.v='account';S.as='sales';S.sal.open=o.id;render();n.close()}}else toast('📦 '+so('newOrd')+': '+body)}
// the count on the bottom Account tab, without redrawing the page
function salPaint(){navPaint()}
// log in / out: start fresh; then check for new orders every 15s
function salUser(){const id=S.u?S.u.id:null;if(id===S.sal.uid)return;S.sal={list:null,err:'',tab:'up',open:null,uid:id,known:null};if(id)salLoad(false);else salPaint()}
setInterval(()=>{salUser();if(S.sal.uid&&S.sal.known)salLoad(true)},15000);

function salesHTML(){if(S.sal.open!=null)return saleHTML();if(S.sal.list===null)salLoad(false);
const all=S.sal.list||[],k=S.sal.tab,by={up:[],now:[],past:[]};all.forEach(o=>by[ordBucket(o)].push(o));
const tabs=`<div class="mystats" role="tablist">${[['up','toShip'],['now','sent'],['past','done']].map(([b,l])=>`<button role="tab" aria-selected="${k===b}" class="${k===b?'on':''}${b==='up'&&by.up.length?' hot':''}" data-a="saltab" data-id="${b}"><b>${by[b].length}</b>${so(l)}</button>`).join('')}</div>`;
const list=by[k],none={up:'upNone',now:'sentNone',past:'doneNone'}[k];
return `${acBack()}<h2 style="margin-top:12px">${so('sales')}</h2>${S.sal.err?`<div class="sub err">${esc(S.sal.err)}</div>`:''}${tabs}
${S.sal.list===null?`<div class="empty">…</div>`:list.length?`<div class="mylist">${list.map(salRow).join('')}</div>`:`<div class="empty">${all.length?so(none):so('salNone')}</div>`}`}
const salRow=o=>{const it=o.items||[],f=it[0]||{},a=o.address||{};
return `<button class="ordrow" data-a="salopen" data-id="${o.id}"><span class="bkph">${ordPic(f)}</span><span class="lin"><b>${esc(f.title||od('order'))}${it.length>1?` <span class="sub">${od('more').replace('{n}',it.length-1)}</span>`:''}</b>
<span class="sub">${so('buyer')} ${esc(buyerName(o))} · ${esc(a.province||'')} · ${ordDate(o.created_at)}</span><span class="ordst">${salChip(o)}${pbChip(o)}<b>${baht(sellerGets(o))}</b></span></span><span class="mygo" aria-hidden="true">›</span></button>`};
const addrPlain=a=>`${a.name||''} ${a.phone||''}\n${a.line||''} ${a.subdistrict||''} ${a.district||''} ${a.province||''} ${a.postcode||''}`.replace(/ +/g,' ').trim();

function saleHTML(){const o=(S.sal.list||[]).find(x=>x.id===S.sal.open);
const back=`<button class="btn o" data-a="salback">${t('back')}</button>`;if(!o)return back;const a=o.address||{},cx=['cancelled','refunded'].includes(o.status);
const steps=[['placed',o.created_at,true],['shipped',o.shipped_at,!!o.shipped_at],['delivered',o.delivered_at,o.status==='delivered']];
const canShip=o.status==='paid'||o.status==='shipped';
return `${back}<h2 style="margin-top:12px">${od('order')} #${o.id}</h2><div class="sub">${so('buyer')} <b>${esc(buyerName(o))}</b> · ${ordDate(o.created_at)} · ${salChip(o)}</div>
${cx?'':`<ol class="otl">${steps.map(([k,d,ok],n)=>`<li class="${ok?'ok':''}${!ok&&(n===0||steps[n-1][2])?' next':''}"><b>${od(k)}</b><span class="sub">${ok?ordDate(d):''}</span></li>`).join('')}</ol>`}
<div class="cobox"><div class="sub">${so('shipTo')}</div><b>${esc(a.name||'')} · ${esc(a.phone||'')}</b><div>${esc(a.line||'')}<br>${esc(`${a.subdistrict||''} ${a.district||''} ${a.province||''} ${a.postcode||''}`)}</div>
<button class="btn o" data-a="salcopy" data-id="${o.id}">${so('copyAddr')}</button>${ordMsgBtn(o)}</div>
${canShip?`<div class="cobox shipbox"><div class="sub">${so('courier')}: <b>${esc(o.courier)}</b> · 📦 ${psName(psPack(o.items||[]))}</div>${o.status==='paid'?`<div class="sub">${so('how')}</div>`:''}
<span class="unrow"><input id="trackno" maxlength="40" autocomplete="off" placeholder="${so('trackPh')}" value="${esc(o.tracking||'')}"><button class="btn" data-a="salship" data-id="${o.id}">${o.status==='paid'?'📦 '+so('markSent'):so('update')}</button></span></div>`
:o.tracking?`<div class="cobox"><div class="sub">${od('track')} · ${esc(o.courier)}</div><b class="trk">${esc(o.tracking)}</b></div>`:''}
${pbSeller(o)}<div class="cobox">${(o.items||[]).map(x=>`<div class="bkrow"><div class="bkph">${ordPic(x)}</div><div class="bkinfo"><span class="nm">${esc(x.title)}</span><span class="sub">${esc(x.brand||'')}${ordSz(x)?' · '+esc(ordSz(x)):''}</span></div><div class="bkpr"><b>${baht(x.price)}</b></div></div>`).join('')}</div>
<div class="cobox"><div class="tot"><span>${t('itemP')} (${(o.items||[]).length})</span><span>${baht(o.item_total)}</span></div><div class="tot"><span>${t('shipP')} (${esc(o.courier)})</span><span>${baht(o.ship_fee)}</span></div>${o.seller_fee?`<div class="tot"><span>${fe('comm').replace('{p}',Math.round(o.seller_fee/o.item_total*100))}</span><span>−${baht(o.seller_fee)}</span></div>`:''}<div class="tot"><b>${so('youGet')}</b><b class="pr">${baht(sellerGets(o))}</b></div></div>`}

document.addEventListener('click',e=>{if(e.target.closest('[data-a=acgo][data-id=sales]')){S.sal.open=null;salLoad(false)}},true);
document.addEventListener('click',async e=>{const el=e.target.closest('[data-a]');if(!el||!S.u)return;const a=el.dataset.a,id=+el.dataset.id;
if(a==='saltab'){S.sal.tab=el.dataset.id;render()}
else if(a==='salopen'){S.sal.open=id;render();scrollTo(0,0)}
else if(a==='salback'){S.sal.open=null;render()}
else if(a==='salcopy'){const o=S.sal.list.find(x=>x.id===id);try{await navigator.clipboard.writeText(addrPlain(o.address||{}));toast(so('addrCopied'))}catch(_){}}
else if(a==='salship'){if(el.disabled)return;const v=($('#trackno').value||'').trim();if(v.length<4||v.length>40){toast(so('trackBad'));return}
el.disabled=true;const r=await sb.rpc('order_ship',{oid:id,track:v});el.disabled=false;if(r.error){toast(ordErr(r));return}
const o=S.sal.list.find(x=>x.id===id);if(o){o.status='shipped';o.tracking=v;o.shipped_at=o.shipped_at||new Date().toISOString()}S.sal.tab='now';render();toast(so('sentOk'))}});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='trackno'){const b=document.querySelector('[data-a=salship]');if(b)b.click()}});

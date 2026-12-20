/* My orders (buyer): every checkout saves one order per seller (one parcel each).
   Tabs: To ship (paid, waiting for the seller) · On the way (shipped) · Past (received / cancelled).
   Needs upgrade-orders.sql. */
const OR={en:{orders:'My orders',ordN:'{n} orders',ordNone:'No orders yet.',up:'To ship',now:'On the way',past:'Past',
upNone:'Nothing waiting to ship.',nowNone:'Nothing on the way right now.',pastNone:'No past orders yet.',
st_paid:'Paid · waiting to ship',st_shipped:'On the way',st_delivered:'Received',st_cancelled:'Cancelled',
more:'+{n} more',order:'Order',placed:'Ordered',shipped:'Shipped',delivered:'Received',track:'Tracking number',copy:'Copy',copied:'Copied',
noTrack:'The seller will add a tracking number when they send it.',got:'I got my order',gotQ:'Mark this order as received? Only do this once the parcel has arrived.',gotDone:'Marked as received',
from:'From',to:'Delivering to',view:'View my orders',needSql:'Orders need a database update: run upgrade-orders.sql in Supabase.',onWay:'{n} on the way'},
th:{orders:'คำสั่งซื้อของฉัน',ordN:'{n} คำสั่งซื้อ',ordNone:'ยังไม่มีคำสั่งซื้อ',up:'รอจัดส่ง',now:'กำลังจัดส่ง',past:'ที่ผ่านมา',
upNone:'ไม่มีรายการรอจัดส่ง',nowNone:'ตอนนี้ไม่มีพัสดุกำลังจัดส่ง',pastNone:'ยังไม่มีคำสั่งซื้อที่ผ่านมา',
st_paid:'ชำระแล้ว · รอจัดส่ง',st_shipped:'กำลังจัดส่ง',st_delivered:'ได้รับแล้ว',st_cancelled:'ยกเลิก',
more:'+อีก {n} ชิ้น',order:'คำสั่งซื้อ',placed:'สั่งซื้อ',shipped:'จัดส่งแล้ว',delivered:'ได้รับแล้ว',track:'เลขพัสดุ',copy:'คัดลอก',copied:'คัดลอกแล้ว',
noTrack:'ผู้ขายจะใส่เลขพัสดุเมื่อส่งของแล้ว',got:'ได้รับสินค้าแล้ว',gotQ:'ยืนยันว่าได้รับพัสดุแล้ว? กดเมื่อของถึงมือแล้วเท่านั้น',gotDone:'บันทึกว่าได้รับแล้ว',
from:'จาก',to:'จัดส่งถึง',view:'ดูคำสั่งซื้อของฉัน',needSql:'ต้องอัปเดตฐานข้อมูลก่อน: รัน upgrade-orders.sql ใน Supabase',onWay:'กำลังส่ง {n}'}};
const od=k=>OR[L][k];
S.ord={list:null,err:'',tab:'up',open:null}; // list null = not loaded; open = order id shown
const ordErr=r=>/relation|does not exist|schema cache|PGRST20[25]/i.test(r.error.message+' '+(r.error.code||''))?od('needSql'):r.error.message;
async function ordLoad(){if(!sb||!S.u)return;const uid=S.u.id;S.ord.list=S.ord.list||[];
const r=await sb.from('orders').select('*').eq('buyer',uid).order('created_at',{ascending:false});if(!S.u||S.u.id!==uid)return;
S.ord.err=r.error?ordErr(r):'';S.ord.list=r.data||[];if(S.v==='account')render()}
const ordBucket=o=>o.status==='paid'?'up':o.status==='shipped'?'now':'past';
const ordDate=d=>d?new Date(d).toLocaleDateString(L==='th'?'th-TH':'en-GB',{day:'numeric',month:'short',year:'numeric'}):'';
const ordPic=x=>pic({photos:x.photo?[x.photo]:[],clr:x.clr,cat:x.cat||'tops',col:x.col||0});
const ordChip=o=>`<span class="stc st-o${o.status}">${od('st_'+o.status)}</span>`;

// save the checkout as orders (one per seller); returns an error message or ''
async function ordPlace(gs,a){if(!sb||!S.u)return '';
const rows=gs.map(g=>{const sub=g.rows.reduce((s,r)=>s+r.price,0),fee=SH[S.ship][1],sid=g.rows[0].i.sellerId;
return {buyer:S.u.id,seller:sid||null,seller_name:g.name||null,courier:SH[S.ship][0],item_total:sub,ship_fee:fee,total:sub+fee,
items:g.rows.map(({i,price})=>{const p=photosOf(i)[0];return {db:i.db,id:i.id,title:nm(i),brand:i.brand,size:isz(i),price,photo:p&&/^https?:/.test(p)?p:null,clr:i.clr,cat:i.cat,col:i.col}}),
address:{name:a.name,phone:a.phone,line:a.line,subdistrict:a.subdistrict,district:a.district,province:a.province,area_en:a.area_en,postcode:a.postcode}}});
const r=await sb.from('orders').insert(rows);if(r.error)return ordErr(r);
S.ord.list=null;return ''}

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
<span class="sub">${od('from')} ${esc(o.seller_name||'—')} · ${ordDate(o.created_at)}</span><span class="ordst">${ordChip(o)}<b>${baht(o.total)}</b></span></span><span class="mygo" aria-hidden="true">›</span></button>`};

/* ---------- one order ---------- */
function orderHTML(){const o=(S.ord.list||[]).find(x=>x.id===S.ord.open);
const back=`<button class="btn o" data-a="ordback">${t('back')}</button>`;if(!o)return back;
const a=o.address||{},cx=o.status==='cancelled';
const steps=[['placed',o.created_at,true],['shipped',o.shipped_at,!!o.shipped_at],['delivered',o.delivered_at,o.status==='delivered']];
return `${back}<h2 style="margin-top:12px">${od('order')} #${o.id}</h2><div class="sub">${ordDate(o.created_at)} · ${ordChip(o)}</div>
${cx?'':`<ol class="otl">${steps.map(([k,d,ok],n)=>`<li class="${ok?'ok':''}${!ok&&(n===0||steps[n-1][2])?' next':''}"><b>${od(k)}</b><span class="sub">${ok?ordDate(d):''}</span></li>`).join('')}</ol>`}
<div class="cobox"><div class="sub">${od('track')} · ${esc(o.courier)}</div>${o.tracking?`<span class="unrow"><b class="trk">${esc(o.tracking)}</b><button class="btn o" data-a="ordcopy" data-id="${esc(o.tracking)}">${od('copy')}</button></span>`:`<span class="sub">${od('noTrack')}</span>`}
${o.status==='shipped'?`<button class="btn" data-a="ordgot" data-id="${o.id}">✓ ${od('got')}</button>`:''}</div>
<div class="cobox"><div class="bksel"><div class="av">${esc((o.seller_name||'?')[0].toUpperCase())}</div>${od('from')} <b>${esc(o.seller_name||'—')}</b></div>
${(o.items||[]).map(x=>`<div class="bkrow"><div class="bkph">${ordPic(x)}</div><div class="bkinfo"><span class="nm">${esc(x.title)}</span><span class="sub">${esc(x.brand||'')}${x.size?' · '+esc(x.size):''}</span></div><div class="bkpr"><b>${baht(x.price)}</b></div></div>`).join('')}</div>
<div class="cobox"><div class="sub">${od('to')}</div><b>${esc(a.name||'')} · ${esc(a.phone||'')}</b><div class="sub">${a.line?adText(a):''}</div></div>
<div class="cobox"><div class="tot"><span>${t('itemP')} (${(o.items||[]).length})</span><span>${baht(o.item_total)}</span></div><div class="tot"><span>${t('shipP')} (${esc(o.courier)})</span><span>${baht(o.ship_fee)}</span></div><div class="tot"><b>${t('tot')}</b><b class="pr">${baht(o.total)}</b></div></div>`}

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

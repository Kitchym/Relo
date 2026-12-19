/* My listings (on the Account page), and the listing card shown in offer chats.
   Sold: stored as data.sold=true on the listing; sold items leave Browse but stay in Saved with a "Sold" tag. */
const MY={en:{myL:'My listings',myNone:'You haven\'t listed anything yet.',sellNow:'+ Sell an item',active:'For sale',sold:'Sold',toAns:'Offers to answer',offN:'{n} offers',off1:'1 offer',noOffY:'No offers yet',best:'best',view:'View listing',viewOff:'See offers',mkSold:'Mark as sold',relist:'Put back on sale',del:'Delete',delQ:'Delete this listing? Its offers and chats are deleted too. This can\'t be undone.',deleted:'Listing deleted',nowSold:'Marked as sold',nowLive:'Back on sale',yourL:'This is your listing',openChat:'Open your chat',soldTag:'Sold',soldNote:'This item has been sold',gone:'This listing was removed',lfAll:'Show all chats',lfOn:'Offers on'},
th:{myL:'รายการของฉัน',myNone:'คุณยังไม่ได้ลงขายสินค้า',sellNow:'+ ลงขายสินค้า',active:'กำลังขาย',sold:'ขายแล้ว',toAns:'ข้อเสนอรอตอบ',offN:'{n} ข้อเสนอ',off1:'1 ข้อเสนอ',noOffY:'ยังไม่มีข้อเสนอ',best:'สูงสุด',view:'ดูสินค้า',viewOff:'ดูข้อเสนอ',mkSold:'ทำเครื่องหมายว่าขายแล้ว',relist:'นำกลับมาขาย',del:'ลบ',delQ:'ลบรายการนี้? ข้อเสนอและแชตของรายการนี้จะถูกลบด้วย และกู้คืนไม่ได้',deleted:'ลบรายการแล้ว',nowSold:'ทำเครื่องหมายว่าขายแล้ว',nowLive:'นำกลับมาขายแล้ว',yourL:'นี่คือสินค้าของคุณ',openChat:'เปิดแชตของคุณ',soldTag:'ขายแล้ว',soldNote:'สินค้านี้ขายแล้ว',gone:'รายการนี้ถูกลบแล้ว',lfAll:'ดูแชตทั้งหมด',lfOn:'ข้อเสนอของ'}};
const my=k=>MY[L][k];
const itemOf=o=>items.find(i=>i.db&&i.db===o.listing);
const offersOn=i=>S.ib.offers.filter(o=>i.db&&o.listing===i.db);
const isMine=i=>!!(S.u&&i.sellerId===S.u.id)||(!i.db&&i.sel==='you');

/* ---------- in the chat ---------- */
// top of a chat: the listing, tap to open it (closing it brings you back to the chat)
function lstCard(o){const i=itemOf(o);
if(!i)return `<div class="lcard"><span class="lth"></span><span class="lin"><b>${esc(o.listings?o.listings.title:'')}</b><span class="sub">${my('gone')}</span></span></div>`;
return `<button class="lcard" data-a="open" data-id="${i.id}"><span class="lth">${pic(i)}</span><span class="lin"><b>${esc(nm(i))}</b><span class="sub">${t('listP')} ${baht(i.price)}${i.sold?' · '+my('soldTag'):''}</span></span><span class="lgo">${my('view')} ›</span></button>`}
// an offer / counteroffer line in the chat: shows the item and how far below the listed price it is
function evCard(m,o){const i=itemOf(o),[k,v]=m.body.slice(1).split(' ');if(!i||!(k==='offer'||k==='counter'))return '';
const off=Math.round((1-v/i.price)*100);
return `<button class="mevc" data-a="open" data-id="${i.id}"><span class="lth">${pic(i)}</span><span class="lin"><b>${esc(evText(m,o))}</b><span class="sub">${esc(nm(i))} · ${t('listP')} ${baht(i.price)}${off>0?' · −'+off+'%':''}</span></span></button>`}
// small picture at the start of each inbox row
const inboxThumb=o=>{const i=itemOf(o);return `<span class="lth sm">${i?pic(i):''}</span>`};
// the inbox can be narrowed to one listing's offers (from My listings)
const inboxList=()=>S.ib.lf?S.ib.offers.filter(o=>o.listing===S.ib.lf):S.ib.offers;
const inboxFilterBar=()=>{if(!S.ib.lf)return '';const i=items.find(x=>x.db===S.ib.lf);
return `<div class="lfbar"><span>${my('lfOn')} <b>${esc(i?nm(i):'')}</b></span><button class="chip" data-a="lfclr">${my('lfAll')} ×</button></div>`};

/* ---------- on the item page ---------- */
// your own item: manage it instead of buying it; someone else's sold item: no buying
function ownActs(i){if(isMine(i)){const n=offersOn(i).length;
return `<div class="minenote">${my('yourL')}${i.sold?' · '+my('soldTag'):''}</div><div class="acts iacts">${n?`<button class="btn" data-a="myoff" data-id="${i.id}">${my('viewOff')} (${n})</button>`:''}<button class="btn o" data-a="mysold" data-id="${i.id}">${i.sold?my('relist'):my('mkSold')}</button><button class="btn o mydel" data-a="mydel" data-id="${i.id}">${my('del')}</button></div>`}
if(i.sold)return `<div class="minenote">${my('soldNote')}</div>`;return ''}
// if you already have a chat about this item, a button to jump to it
const chatLink=i=>{if(!S.u||isMine(i))return '';const o=offersOn(i).find(x=>x.buyer===S.u.id);
return o?`<button class="btn o" style="width:100%;margin-top:8px" data-a="mychat" data-id="${o.id}">💬 ${my('openChat')}</button>`:''};

/* ---------- My listings (Account page) ---------- */
function myListingsHTML(){if(!S.u)return '';const mine=items.filter(isMine),act=mine.filter(i=>!i.sold),sold=mine.filter(i=>i.sold);
const ans=S.ib.offers.filter(o=>o.seller===S.u.id&&myTurn(o)).length,head=`<h2 style="margin-top:28px">${my('myL')}</h2>`;
if(!mine.length)return head+`<div class="empty">${my('myNone')}<br><br><button class="btn" data-a="nav" data-id="sell">${my('sellNow')}</button></div>`;
return head+`<div class="mystats"><div><b>${act.length}</b>${my('active')}</div><div><b>${sold.length}</b>${my('sold')}</div><div class="${ans?'hot':''}"><b>${ans}</b>${my('toAns')}</div></div><div class="mylist">${[...act,...sold].map(myRow).join('')}</div>`}
function myRow(i){const os=offersOn(i),best=os.filter(o=>o.status!=='declined').reduce((a,o)=>Math.max(a,o.amount),0),turn=os.some(myTurn),un=os.reduce((a,o)=>a+(S.nt.un[o.id]||0),0);
const offs=os.length?(os.length===1?my('off1'):my('offN').replace('{n}',os.length))+(best?` · ${my('best')} ${baht(best)}`:''):my('noOffY');
return `<div class="myrow${i.sold?' sold':''}"><button class="lth" data-a="open" data-id="${i.id}" aria-label="${esc(nm(i))}">${pic(i)}${i.sold?`<span class="soldtag">${my('soldTag')}</span>`:''}</button>
<div class="lin"><b>${esc(nm(i))}</b><span class="pr">${baht(i.price)}</span><span class="sub">${offs}</span>
<div class="myacts">${os.length?`<button class="chip" data-a="myoff" data-id="${i.id}">${my('viewOff')}${turn?` <span class="badge">${u('yourTurn')}</span>`:''}${ntBadge(un)}</button>`:''}<button class="chip" data-a="mysold" data-id="${i.id}">${i.sold?my('relist'):my('mkSold')}</button><button class="chip mydel" data-a="mydel" data-id="${i.id}">${my('del')}</button></div></div></div>`}

// photos/<user>/<file> paths from their public links, to delete them with the listing
const phPaths=i=>photosOf(i).map(p=>(p.split('/object/public/photos/')[1]||'')).filter(Boolean);
async function mySold(i){const v=!i.sold;
if(i.db&&sb){const r=await sb.from('listings').update({data:{...(i.raw||{}),sold:v}}).eq('id',i.db);if(r.error){toast(r.error.message);return}if(i.raw)i.raw.sold=v}
i.sold=v;render();toast(v?my('nowSold'):my('nowLive'))}
async function myDel(i){if(!confirm(my('delQ')))return;
if(i.db&&sb){const r=await sb.from('listings').delete().eq('id',i.db);if(r.error){toast(r.error.message);return}
const ps=phPaths(i);if(ps.length)sb.storage.from('photos').remove(ps);loadOffers()}
items=items.filter(x=>x!==i);S.saved.delete(i.id);if(S.d&&S.d.id===i.id)S.d=null;render();toast(my('deleted'))}

// leaving the inbox clears the one-listing filter (capture: runs before the page is redrawn)
document.addEventListener('click',e=>{if(e.target.closest('[data-a=nav]'))S.ib.lf=null},true);
document.addEventListener('click',e=>{const el=e.target.closest('[data-a=myoff],[data-a=mysold],[data-a=mydel],[data-a=mychat],[data-a=lfclr]');if(!el)return;
const a=el.dataset.a,i=items.find(x=>x.id===+el.dataset.id);
if(a==='lfclr'){S.ib.lf=null;render();return}
if(a==='mychat'){S.d=null;S.v='inbox';openThread(+el.dataset.id);return}
if(!i)return;
if(a==='mysold')mySold(i);else if(a==='mydel')myDel(i);
else{const os=offersOn(i);S.d=null;S.v='inbox';if(os.length===1)openThread(os[0].id);else{S.ib.th=null;S.ib.lf=i.db;render()}}});

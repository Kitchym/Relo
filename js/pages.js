/* Full pages with their own link: a listing (#item-1001), a seller's shop (#shop-<user id>), #privacy and #terms.
   S.d = open listing {id,m}, S.sp = open shop {id,tab}, S.lg = 'privacy' | 'terms'. Only one is open at a time,
   on top of the tab you were on (S.v). Back works with the browser's back button too. */
const PG={en:{sale:'For sale',sold:'Sold',revs:'Reviews',noSale:'Nothing for sale right now.',noSold:'Nothing sold yet.',noRevs:'No reviews yet',noRevsL:'No reviews yet. Reviews come from people who bought something and received it.',
sales1:'1 sale',salesN:'{n} sales',rev1:'1 review',revN:'{n} reviews',viewShop:'View shop',more:'More from this seller',desc:'Description',noDesc:'The seller hasn\'t written a description.',meas:'Measurements',flaws:'Flaws',
gone:'This listing isn\'t here any more.',noShop:'This shop isn\'t here any more.',load:'Loading…',mine:'This is your shop, the way buyers see it.',myShop:'View my shop',myShopS:'See what buyers see, and your reviews',sample:'Sample seller',sampleN:'Sample shop, for demo only.',member:'Member',buyer:'Buyer',you:'You'},
th:{sale:'กำลังขาย',sold:'ขายแล้ว',revs:'รีวิว',noSale:'ตอนนี้ไม่มีสินค้าที่กำลังขาย',noSold:'ยังไม่มีสินค้าที่ขายแล้ว',noRevs:'ยังไม่มีรีวิว',noRevsL:'ยังไม่มีรีวิว รีวิวมาจากผู้ที่ซื้อและได้รับสินค้าแล้วเท่านั้น',
sales1:'ขายแล้ว 1 รายการ',salesN:'ขายแล้ว {n} รายการ',rev1:'1 รีวิว',revN:'{n} รีวิว',viewShop:'ดูร้าน',more:'สินค้าอื่นจากผู้ขายนี้',desc:'รายละเอียด',noDesc:'ผู้ขายยังไม่ได้เขียนรายละเอียด',meas:'ขนาดที่วัดได้',flaws:'ตำหนิ',
gone:'ไม่พบสินค้านี้แล้ว',noShop:'ไม่พบร้านนี้แล้ว',load:'กำลังโหลด…',mine:'นี่คือร้านของคุณในมุมมองของผู้ซื้อ',myShop:'ดูร้านของฉัน',myShopS:'ดูสิ่งที่ผู้ซื้อเห็น และรีวิวของคุณ',sample:'ผู้ขายตัวอย่าง',sampleN:'ร้านตัวอย่าง สำหรับสาธิตเท่านั้น',member:'สมาชิก',buyer:'ผู้ซื้อ',you:'คุณ'}};
const pg=k=>PG[L][k];
S.sp=null;S.lg=null;
S.pf={};S.stt={}; // public profiles and {rating,reviews,sales}, by user id (undefined = not asked yet, null = loading or no answer)

/* ---------- who is selling ---------- */
const isDemo=i=>!i.sellerId&&i.sel!=='you';
const shopIdOf=i=>i.sellerId||(isDemo(i)?'demo-'+i.sel:S.u?S.u.id:'');
const shopName=id=>id.startsWith('demo-')?id.slice(5):S.names[id]||(S.u&&S.u.id===id?pg('you'):pg('member'));
const sellerNm=i=>isDemo(i)?i.sel:shopName(shopIdOf(i));
// fetch public profiles and rating numbers for some members, then fill them in on screen
async function pfLoad(ids){if(!sb)return;ids=[...new Set(ids)].filter(id=>id&&!id.startsWith('demo-')&&S.pf[id]===undefined);if(!ids.length)return;
ids.forEach(id=>{S.pf[id]=null;S.stt[id]=null});
for(let k=0;k<ids.length;k+=100){const part=ids.slice(k,k+100);
const [p,s]=await Promise.all([sb.from('profiles').select('*').in('id',part),sb.rpc('seller_stats',{uids:part})]);
if(!p.error)(p.data||[]).forEach(x=>{S.pf[x.id]=x;S.names[x.id]=x.name&&x.name!=='user'?x.name:''});
if(!s.error)(s.data||[]).forEach(x=>S.stt[x.seller]=x)}
ids.forEach(id=>{if(!S.pf[id])S.pf[id]=false}); // false = no profile
sbPaint();if(S.sp&&!S.d)render()}
const statReload=id=>{delete S.pf[id];return pfLoad([id])};
const stars=n=>`<span class="stars" role="img" aria-label="${n}/5">${[1,2,3,4,5].map(k=>`<i class="${k<=Math.round(n)?'on':''}">★</i>`).join('')}</span>`;
function statTxt(id){const s=S.stt[id];if(!s)return '';const r=+s.reviews,n=+s.sales;
return `${r?`<b>★ ${(+s.rating).toFixed(1)}</b> · ${r===1?pg('rev1'):pg('revN').replace('{n}',r)}`:pg('noRevs')}${n?' · '+(n===1?pg('sales1'):pg('salesN').replace('{n}',n)):''}`}
// the seller box on a listing: tap it to open their shop
function sellerBox(i){const id=shopIdOf(i),n=sellerNm(i),p=S.pf[id]||{};
return `<button class="seller sbox" data-sb="${i.id}" data-a="shop" data-id="${esc(id)}">${avatar(p.avatar,n)}<span class="lin"><b>${esc(n)}</b><span class="sub">${isDemo(i)?pg('sample'):[statTxt(id),verTag(i)].filter(Boolean).join(' · ')}</span></span><span class="lgo">${pg('viewShop')} ›</span></button>`}
function sbPaint(){document.querySelectorAll('[data-sb]').forEach(e=>{const i=items.find(x=>x.id===+e.dataset.sb);if(i)e.outerHTML=sellerBox(i)})}

/* ---------- a listing ---------- */
const pgBack=()=>`<button class="btn o" data-a="pback">‹ ${t('back')}</button>`;
const pgGone=k=>`${pgBack()}<div class="empty">${pg(S.dbOk||!sb?k:'load')}</div>`;
const dsec=(k,v)=>v?`<div class="dsec"><h3>${pg(k)}</h3><p>${esc(v)}</p></div>`:'';
function itemHTML(){const i=items.find(x=>x.id===S.d.id);if(!i)return pgGone('gone');
const id=shopIdOf(i);pfLoad([id]);const more=items.filter(x=>x!==i&&!x.sold&&shopIdOf(x)===id).slice(0,4),desc=L==='th'?i.dt:i.de;
return `<div class="phead">${pgBack()}</div><article class="ipage"><div class="ileft">${gallery(i)}</div><div class="iright">
<b class="pr iprice">${baht(i.price)}</b>${boostTag(i)}<h2 class="iname">${esc(nm(i))}</h2><div class="tags"><i>${esc(i.brand)}</i><i>${t('g_'+i.g)} ${isz(i)}</i><i>${t('c_'+i.cond)}</i><i>${swatch(i.clr)}${t('k_'+i.clr)}</i><i>📍 ${esc(i.loc)}</i></div>
${psTag(i)}
${ownActs(i)||`<div class="acts iacts"><button class="btn" data-a="buy" data-id="${i.id}">${t('buy')}</button>${bkItemBtn(i)}<button class="btn o" data-a="offer">${t('offer')}</button><button class="btn o heartb${S.saved.has(i.id)?' heart on':''}" data-a="save" data-id="${i.id}" aria-label="${t('save')}">${heart(S.saved.has(i.id))}</button></div>${bkMore(i)}`}${msgBtn(i)}
${desc?dsec('desc',desc):`<div class="dsec"><h3>${pg('desc')}</h3><p class="sub">${pg('noDesc')}</p></div>`}${mzShow(i)}${matShow(i)}${dsec('flaws',i.flaws)}
${sellerBox(i)}${i.db&&!isMine(i)?`<button class="lnk rplnk" data-a="report" data-k="item" data-id="${i.id}">⚑ ${tr('repItem')}</button>`:''}</div></article>
${more.length?`<section class="imore"><h3>${pg('more')} <button class="chip" data-a="shop" data-id="${esc(id)}">${pg('viewShop')} ›</button></h3><div class="grid">${more.map(card).join('')}</div></section>`:''}`}

/* ---------- a seller's shop: their listings and reviews ---------- */
function shopHTML(){const id=S.sp.id,demo=id.startsWith('demo-'),me=!!(S.u&&S.u.id===id),all=items.filter(i=>shopIdOf(i)===id),p=S.pf[id]||{},tab=S.sp.tab||'sale';
if(!demo)pfLoad([id]);
if(demo?!all.length:(!all.length&&S.pf[id]===false&&!me))return pgGone('noShop');
const sale=all.filter(i=>!i.sold),sold=all.filter(i=>i.sold),n=shopName(id),rs=demo?[]:rvOf(id),nr=demo?0:S.stt[id]?+S.stt[id].reviews:(rs||[]).length;
const tabs=`<div class="mystats" role="tablist">${[['sale',sale.length],['sold',sold.length],['revs',nr]].map(([k,c])=>`<button role="tab" aria-selected="${tab===k}" class="${tab===k?'on':''}" data-a="shoptab" data-id="${k}"><b>${c}</b>${pg(k)}</button>`).join('')}</div>`;
const list=l=>l.length?`<div class="grid">${l.map(card).join('')}</div>`:`<div class="empty">${pg(tab==='sold'?'noSold':'noSale')}</div>`;
return `<div class="phead">${pgBack()}</div>${me?`<div class="minenote">${pg('mine')}</div>`:demo?`<div class="minenote">${pg('sampleN')}</div>`:''}
<div class="prof shopprof">${avatar(p.avatar,n,'big')}<div class="lin"><b class="pname">${esc(n)}</b><span class="sub">${demo?pg('sample'):[statTxt(id),verTag({db:1,sellerId:id})].filter(Boolean).join(' · ')}</span>${p.bio?`<span class="pbio">${esc(p.bio)}</span>`:''}${p.loc?`<span class="sub">📍 ${esc(p.loc)}</span>`:''}</div></div>
${me?`<button class="btn o" data-a="acgo" data-id="edit">✎ ${ac('edit')}</button>`:demo?'':`<div class="shopacts"><button class="chip" data-a="report" data-k="user" data-id="${esc(id)}">⚑ ${tr('repUser')}</button><button class="chip" data-a="block" data-id="${esc(id)}">${S.blk.has(id)?tr('unblock'):'🚫 '+tr('block')}</button></div>`}
${S.blk.has(id)?`<div class="svnote rejected">${tr('blkNote')}</div>`:''}${tabs}${tab==='revs'?rvList(rs):list(tab==='sold'?sold:sale)}`}

const pageHTML=()=>S.d?itemHTML():S.sp?shopHTML():S.lg?legalHTML():'';
const pgClose=()=>{S.d=S.sp=S.lg=null};

/* ---------- links and the back button ---------- */
let hOn=false,hKey='',hN=0,hY=0; // started? / the page in the address bar / pages opened so far / scroll position before the last tap
const route=()=>S.d?'#item-'+S.d.id:S.sp?'#shop-'+encodeURIComponent(S.sp.id):S.lg?'#'+S.lg:'';
const hState=y=>({v:S.v,as:S.as,th:S.ib.th,tab:S.sp&&S.sp.tab,n:hN,y});
function urlSync(){if(!hOn)return;const k=route();
try{if(k===hKey){const o=history.state||{},s=hState(o.y||0);if(JSON.stringify(o)!==JSON.stringify(s))history.replaceState(s,'')}
else{history.replaceState({...(history.state||{}),y:hY},'');hN++;hKey=k;history.pushState(hState(0),'',k||location.href.split('#')[0])}}
catch(e){hKey=k}} // no history here (e.g. a preview): Back just closes the page
function hParse(h){pgClose();let m;if(m=/^#item-(\d+)$/.exec(h))S.d={id:+m[1],m:'view'};
else if(m=/^#shop-(.+)$/.exec(h)){try{S.sp={id:decodeURIComponent(m[1]),tab:'sale'}}catch(e){}}
else if(h==='#privacy'||h==='#terms')S.lg=h.slice(1)}
const ours=h=>/^#(item-\d+|shop-.+|privacy|terms)$/.test(h);
window.addEventListener('popstate',e=>{const s=e.state,h=location.hash;if(!s&&!ours(h))return; // e.g. Supabase tidying the address after a log-in link
S.pk=null;S.rp=null;S.ms=null;hParse(h);
if(s){hN=s.n||0;if(S.sp&&s.tab)S.sp.tab=s.tab;let v=s.v||'browse';if(v==='checkout'&&!S.co)v='browse';
S.v=v;S.as=s.as==='addrEdit'&&!S.af?'addr':s.as||null;
if(S.u&&SELL_V.includes(v)&&S.mode!=='sell')setMode('sell',true);else if(BUY_V.includes(v)&&S.mode!=='buy')setMode('buy',true)}
hKey=route();
if(s&&S.v==='inbox'&&!hKey&&s.th&&s.th!==S.ib.th&&S.u)openThread(s.th);else{if(s&&S.v==='inbox')S.ib.th=s.th||null;render()}
scrollTo(0,s&&s.y||0)});
function pgBoot(){if('scrollRestoration' in history)history.scrollRestoration='manual';hParse(location.hash);hKey=route();hOn=true}
function pgGoBack(){if(hN>0&&history.state&&history.state.n>0)history.back();else{pgClose();render();scrollTo(0,0)}}

/* ---------- events ---------- */
// leaving for another part of the app closes the page (capture: before anything is redrawn)
document.addEventListener('click',e=>{hY=scrollY;const el=e.target.closest('[data-a]');if(el&&['nav','mode','acgo','mygo','dashgo','dashord'].includes(el.dataset.a))pgClose()},true);
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(!el)return;const a=el.dataset.a,id=el.dataset.id;
if(a==='shop'&&id){pgClose();S.sp={id,tab:el.dataset.tab||'sale'};if(!id.startsWith('demo-'))statReload(id);render();scrollTo(0,0)}
else if(a==='shoptab'){S.sp.tab=id;render()}
else if(a==='legal'){e.preventDefault();pgClose();S.lg=id;render();scrollTo(0,0)}
else if(a==='pback')pgGoBack()});

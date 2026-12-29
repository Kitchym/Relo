/* Buying / Selling: one app, two sides. The switch is at the top of Account (remembered on this device).
   Buying tabs:  Browse · Saved · Inbox · Account
   Selling tabs: Dashboard · Listings · Inbox · Account · + Sell
   Inbox shows the chats for the side you're on; alerts from the other side still reach you. */
const MD={en:{buying:'Buying',selling:'Selling',dash:'Dashboard',listings:'Listings',hi:'Hi {n}',hiNo:'Your shop',
toShip:'To ship',toAns:'Offers to answer',forSale:'For sale',soldMo:'Sold this month',needs:'Needs you',caught:'All caught up ✓',
top:'Top listings',topNone:'List your first item to start selling.',seeAll:'See all',sellItem:'+ Sell an item',
noChatB:'No chats yet. Message a seller or make an offer to start one.',noChatS:'No chats about your items yet.',
otherUn:'{n} unread in {m}',sw:'Switch',startSell:'Start selling',startSub:'List items, answer offers and ship orders',
backBuy:'Switch to buying',backBuySub:'Browse, saved items, your orders and offers',offRecv:'Offers received',offRecvN:'{n} waiting for you',
offWait:'{b} offered {p} for {t}'},
th:{buying:'ซื้อ',selling:'ขาย',dash:'แดชบอร์ด',listings:'สินค้า',hi:'สวัสดี {n}',hiNo:'ร้านของคุณ',
toShip:'ต้องส่ง',toAns:'ข้อเสนอรอตอบ',forSale:'กำลังขาย',soldMo:'ขายได้เดือนนี้',needs:'รอคุณจัดการ',caught:'จัดการครบแล้ว ✓',
top:'สินค้ายอดนิยม',topNone:'ลงขายสินค้าชิ้นแรกเพื่อเริ่มขาย',seeAll:'ดูทั้งหมด',sellItem:'+ ลงขายสินค้า',
noChatB:'ยังไม่มีแชต ส่งข้อความหาผู้ขายหรือเสนอราคาเพื่อเริ่มแชต',noChatS:'ยังไม่มีแชตเกี่ยวกับสินค้าของคุณ',
otherUn:'ยังไม่อ่าน {n} แชตในฝั่ง{m}',sw:'สลับ',startSell:'เริ่มขาย',startSub:'ลงขาย ตอบข้อเสนอ และส่งของ',
backBuy:'สลับไปฝั่งซื้อ',backBuySub:'ดูสินค้า ที่บันทึก คำสั่งซื้อ และข้อเสนอของคุณ',offRecv:'ข้อเสนอที่ได้รับ',offRecvN:'รอคุณตอบ {n}',
offWait:'{b} เสนอ {p} สำหรับ {t}'}};
MD.en.shop='Shop';MD.en.seller='Seller';MD.en.toSell='Selling';MD.en.toBuy='Buying';MD.en.goSell='Switching to Selling';MD.en.goBuy='Switching to Buying';MD.en.goSellS='Your shop, orders and offers';MD.en.goBuyS='Browse, saved items and your orders';MD.en.shopSub='How buyers see you, and your shop settings';
MD.th.shop='ร้านค้า';MD.th.seller='ผู้ขาย';MD.th.toSell='ฝั่งขาย';MD.th.toBuy='ฝั่งซื้อ';MD.th.goSell='กำลังสลับไปฝั่งขาย';MD.th.goBuy='กำลังสลับไปฝั่งซื้อ';MD.th.goSellS='ร้านของคุณ คำสั่งซื้อ และข้อเสนอ';MD.th.goBuyS='ดูสินค้า ที่บันทึก และคำสั่งซื้อของคุณ';MD.th.shopSub='โปรไฟล์ที่ผู้ซื้อเห็น และการตั้งค่าร้าน';
const md=k=>MD[L][k];
S.mode=localStorage.getItem('relo_mode')==='sell'?'sell':'buy';
const MODE=()=>S.u?S.mode:'buy'; // logged out: always buying
const SELL_V=['dash','mine','sell'],BUY_V=['browse','saved','basket','checkout'];
// switch sides; unless stay, go to that side's home page
function setMode(m,stay){S.mode=m;try{localStorage.setItem('relo_mode',m)}catch(e){}
if(!stay){swFx(m);pgClose();S.as=null;S.ib.th=null;S.ib.lf=null;S.v=m==='sell'?'dash':'browse';scrollTo(0,0)}}
const modeOf=o=>S.u&&o.seller===S.u.id?'sell':'buy';
const unChatsIn=m=>!S.u?0:Object.keys(S.nt.un).filter(k=>S.nt.un[k]>0&&S.ib.offers.some(o=>o.id===+k&&modeOf(o)===m)).length;

/* ---------- bottom tabs ---------- */
function navHTML(v){document.documentElement.dataset.side=MODE();const b=(id,label,on,extra='')=>`<button class="${on?'on':''}" data-a="nav" data-id="${id}">${label}${extra}</button>`,
inbox=b('inbox',u('inbox'),v==='inbox',ntBadge(unChatsIn(MODE())));
if(MODE()==='sell')return `<nav class="selling">${b('dash',md('dash'),v==='dash',ntBadge(salToShip()))}${b('mine',md('listings'),v==='mine')}${inbox}${b('account',md('shop'),v==='account')}<button class="sell" data-a="nav" data-id="sell">+ ${t('sell')}</button></nav>`;
return `<nav>${b('browse',t('browse'),v==='browse')}${b('saved',t('saved')+(S.saved.size?' ('+S.saved.size+')':''),v==='saved')}${inbox}${b('account',(S.u?'● ':'')+u('acct'),v==='account',ntBadge(salToShip()))}</nav>`}
// redraw just the tabs (keeps whatever you're typing)
function navPaint(){const n=document.querySelector('nav');if(n)n.outerHTML=navHTML(S.v)}

/* ---------- switch on the Account page ---------- */
const modeSeg=()=>`<div class="seg modeseg" role="tablist">${['buy','sell'].map(m=>`<button role="tab" aria-selected="${S.mode===m}" class="${S.mode===m?'on':''}" data-a="mode" data-id="${m}">${m==='buy'?'🛍️ '+md('buying'):'🏷️ '+md('selling')}${m!==S.mode?ntBadge(m==='sell'?salToShip()+unChatsIn('sell'):unChatsIn('buy')):''}</button>`).join('')}</div>`;
// the inbox, on the other side's unread chats
const modeOther=()=>{const o=MODE()==='sell'?'buy':'sell',n=unChatsIn(o);
return n?`<div class="lfbar"><span>${md('otherUn').replace('{n}',n).replace('{m}',md(o==='sell'?'selling':'buying'))}</span><button class="chip" data-a="mode" data-id="${o}" data-stay="inbox">${md('sw')} ›</button></div>`:''};

/* ---------- seller Dashboard ---------- */
function dashHTML(){if(!S.u)return acctHTML();if(S.sal.list===null)salLoad(false);
const d=myData(),ol=S.sal.list||[],now=new Date(),mo=ol.filter(o=>!['cancelled','refunded'].includes(o.status)&&new Date(o.created_at).getMonth()===now.getMonth()&&new Date(o.created_at).getFullYear()===now.getFullYear());
const ship=ol.filter(o=>o.status==='paid'),ans=S.ib.offers.filter(o=>o.seller===S.u.id&&myTurn(o)),name=S.names[S.u.id];
const stat=(a,id,n,l,hot)=>`<button class="${hot?'hot':''}" data-a="${a}" data-id="${id}"><b>${n}</b>${l}</button>`;
const top=[...d.sale].sort((a,b)=>offersOn(b).length-offersOn(a).length).slice(0,3);
return `<h2>${name?md('hi').replace('{n}',esc(name)):md('hiNo')}</h2>${svCard()}
<div class="dstats">${stat('dashgo','sales',ship.length,md('toShip'),ship.length)}${stat('mygo','off',ans.length,md('toAns'),ans.length)}${stat('mygo','sale',d.sale.length,md('forSale'))}${stat('mygo','sold',`${mo.length} · ${baht(mo.reduce((s,o)=>s+o.item_total,0))}`,md('soldMo'))}</div>
<div class="cosec"><h3>${md('needs')}</h3>${ship.length||ans.length?`<div class="mylist">${ship.slice(0,5).map(o=>salRow(o).replace('data-a="salopen"','data-a="dashord"')).join('')}
${ans.slice(0,5).map(o=>`<button class="ordrow" data-a="mychat" data-id="${o.id}">${inboxThumb(o)}<span class="lin"><b>${esc(md('offWait').replace('{b}',chatNameText(o)).replace('{p}',baht(o.amount)).replace('{t}',o.listings?o.listings.title:''))}</b><span class="sub">${esc(offState(o))}</span></span><span class="badge">${u('yourTurn')}</span>${ntBadge(S.nt.un[o.id])}</button>`).join('')}</div>`:`<div class="sub">${md('caught')}</div>`}</div>
<div class="cosec"><h3>${md('top')}${d.sale.length>3?` <button class="chip" data-a="mygo" data-id="sale">${md('seeAll')} ›</button>`:''}</h3>${top.length?`<div class="mylist">${top.map(myRow).join('')}</div>`:`<div class="sub">${md('topNone')}</div>`}</div>
<button class="btn" style="width:100%" data-a="nav" data-id="sell">${md('sellItem')}</button>`}

/* ---------- events ---------- */
// opening a chat (from anywhere, e.g. a notification) shows the side it belongs to
const openThread0=openThread;
openThread=function(id){const o=S.ib.offers.find(x=>x.id===id);if(o&&S.u&&modeOf(o)!==S.mode)setMode(modeOf(o),true);pgClose();return openThread0(id)};
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(!el)return;const a=el.dataset.a;
// seller pages switch you to Selling (capture: before the page is redrawn)
if(S.u&&(a==='mygo'||a==='myoff'||(a==='acgo'&&el.dataset.id==='sales'))&&S.mode!=='sell')setMode('sell',true);
if(S.u&&a==='acgo'&&['orders','offers','addr'].includes(el.dataset.id)&&S.mode!=='buy')setMode('buy',true);
if(a==='nav'&&S.u&&SELL_V.includes(el.dataset.id)&&S.mode!=='sell')setMode('sell',true);
if(a==='nav'&&BUY_V.includes(el.dataset.id)&&S.mode!=='buy')setMode('buy',true)},true);
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(!el)return;const a=el.dataset.a,id=el.dataset.id;
if(a==='mode'){const st=el.dataset.stay;setMode(id,!!st);if(st)S.v=st;render()}
else if(a==='dashgo'){S.v='account';S.as=id;S.sal.open=null;render();scrollTo(0,0)}
else if(a==='dashord'){S.v='account';S.as='sales';S.sal.open=+id;render();scrollTo(0,0)}});

/* ---------- the two sides look different ----------
   Selling uses its own colours (set on <html data-side="sell">), a "Seller" tag by the logo, no search or basket,
   and the Account tab becomes Shop. The switch button sits in the header; switching shows a short full-screen card. */
const swBtn=()=>S.u?`<button class="swbtn" data-a="mode" data-id="${S.mode==='sell'?'buy':'sell'}" aria-label="${S.mode==='sell'?md('backBuy'):md('startSell')}">${S.mode==='sell'?'🛍️ '+md('toBuy'):'🏷️ '+md('toSell')}${ntBadge(S.mode==='sell'?unChatsIn('buy'):salToShip()+unChatsIn('sell'))}</button>`:`<button class="swbtn" data-a="sellpitch">🏷️ ${md('toSell')}</button>`;
const logoTag=()=>MODE()==='sell'?`<small class="seltag">${md('seller')}</small>`:`<small>${t('tag')}</small>`;
function swFx(m){const old=document.querySelector('.swfx');if(old)old.remove();const d=document.createElement('div');d.className='swfx '+m;d.setAttribute('aria-hidden','true');
d.innerHTML=`<div><div class="swic">${m==='sell'?'🏷️':'🛍️'}</div><b>${md(m==='sell'?'goSell':'goBuy')}</b><span>${md(m==='sell'?'goSellS':'goBuyS')}</span></div>`;
document.body.appendChild(d);setTimeout(()=>d.classList.add('out'),650);setTimeout(()=>d.remove(),1000)}

/* ---------- logged out: the Selling button still shows, and leads to sign-up with a short pitch ---------- */
const PITCH={en:{t:'Sell on SaiMai',s:'Turn the clothes you don\'t wear into cash.',b:['List an item in a couple of minutes','Chat with buyers and agree on prices','Track your orders and sales in your own dashboard'],cta:'Create a free account to start selling. Already have one? Log in.'},
th:{t:'ขายบน SaiMai',s:'เปลี่ยนเสื้อผ้าที่ไม่ได้ใส่ให้เป็นเงิน',b:['ลงขายได้ในไม่กี่นาที','คุยกับผู้ซื้อและตกลงราคาได้','ดูคำสั่งซื้อและยอดขายในแดชบอร์ดของคุณ'],cta:'สมัครฟรีเพื่อเริ่มขาย มีบัญชีแล้ว? เข้าสู่ระบบได้เลย'}};
const pitchHTML=()=>{const p=PITCH[L];return `<div class="pitch"><div class="swic">🏷️</div><b>${p.t}</b><span class="sub">${p.s}</span><ul>${p.b.map(x=>`<li>✓ ${x}</li>`).join('')}</ul><span class="sub">${p.cta}</span></div>`};
S.sellNext=false; // came from the Selling button: go to the Selling side after logging in
const acctHTML0=acctHTML;
acctHTML=function(){if(S.u&&S.sellNext){S.sellNext=false;setMode('sell',true);S.v='dash';return dashHTML()}return (!S.u&&S.sellNext?pitchHTML():'')+acctHTML0()};
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(!el)return;const a=el.dataset.a;
if(a==='sellpitch'){pgClose();S.d=null;S.sellNext=true;S.au.mode='signup';S.au.err='';S.v='account';render();scrollTo(0,0)}
else if(a==='nav'&&!S.u)S.sellNext=false},true);

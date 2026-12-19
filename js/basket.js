/* Baskets: "Add to basket" always puts items in the main basket (S.bks[0]); personal baskets are optional extra groupings.
   Check out any basket (PromptPay mockup, like Buy now).
   S.bks = [{id, name, items:[{id, price}]}]; price is the listed price, or the deal price from an accepted offer.
   S.cb = the basket you're looking at. Kept on this device (localStorage 'relo_bks'). Items are one-offs: no quantities. */
const BK={en:{basket:'Basket',baskets:'Baskets',bkAdd:'Add to basket',bkIn:'In basket ✓',bkInN:'In {n} baskets ✓',bkAddTo:'Personal baskets',bkAdded:'Added to',bkGone:'Removed from basket',bkEmpty:'This basket is empty. Tap “Add to basket” on anything you like.',bkShop:'Browse items',bkDeal:'Deal price',bkParcels:'parcels',bkParcel:'parcel',bkCheckout:'Check out',bkPaid:'I’ve paid',bkDone:'Order placed (demo). Thank you!',bkSeller:'From',bkDealAdd:'Add to basket at',bkScan:'Scan to pay the total',bkNew:'New basket',bkName:'Basket name',bkCreate:'Create',bkSave:'Save',bkRen:'Rename',bkDel:'Delete basket',bkDelQ:'Delete “{n}” and everything in it?',bkDone2:'Done',bkItems:'items',bkItem:'item',bkPh:'e.g. Birthday gifts',bkPers:'Also add to a personal basket',bkAlso:'Also in',bkChange:'change',bkPersHint:'Everything stays in your main basket too. Personal baskets just help you sort things.',bkMainHint:'Everything you add is here. Your personal baskets are in the tabs above.'},
th:{basket:'ตะกร้า',baskets:'ตะกร้า',bkAdd:'ใส่ตะกร้า',bkIn:'อยู่ในตะกร้า ✓',bkInN:'อยู่ใน {n} ตะกร้า ✓',bkAddTo:'ตะกร้าส่วนตัว',bkAdded:'ใส่แล้วใน',bkGone:'นำออกจากตะกร้าแล้ว',bkEmpty:'ตะกร้านี้ว่างอยู่ กด “ใส่ตะกร้า” ที่สินค้าที่ชอบได้เลย',bkShop:'ดูสินค้า',bkDeal:'ราคาที่ตกลง',bkParcels:'พัสดุ',bkParcel:'พัสดุ',bkCheckout:'ชำระเงิน',bkPaid:'ชำระแล้ว',bkDone:'สั่งซื้อแล้ว (เดโม) ขอบคุณ!',bkSeller:'จาก',bkDealAdd:'ใส่ตะกร้าที่ราคา',bkScan:'สแกนเพื่อชำระยอดรวม',bkNew:'ตะกร้าใหม่',bkName:'ชื่อตะกร้า',bkCreate:'สร้าง',bkSave:'บันทึก',bkRen:'เปลี่ยนชื่อ',bkDel:'ลบตะกร้า',bkDelQ:'ลบ “{n}” และของทั้งหมดในตะกร้านี้?',bkDone2:'เสร็จ',bkItems:'ชิ้น',bkItem:'ชิ้น',bkPh:'เช่น ของขวัญวันเกิด',bkPers:'ใส่ตะกร้าส่วนตัวด้วย',bkAlso:'อยู่ใน',bkChange:'เปลี่ยน',bkPersHint:'ของทุกชิ้นยังอยู่ในตะกร้าหลักด้วย ตะกร้าส่วนตัวไว้ช่วยจัดกลุ่ม',bkMainHint:'ของทุกชิ้นที่ใส่ตะกร้าอยู่ที่นี่ ตะกร้าส่วนตัวอยู่ในแท็บด้านบน'}};
const bt=k=>BK[L][k];

// load (older versions kept a single basket in 'relo_bk')
(()=>{let d=null;try{d=JSON.parse(localStorage.getItem('relo_bks'))}catch(e){}
if(!d||!Array.isArray(d.bks)||!d.bks.length){let old=[];try{old=JSON.parse(localStorage.getItem('relo_bk'))||[]}catch(e){}d={bks:[{id:'b1',name:'',items:old}],cb:'b1'}}
S.bks=d.bks;S.cb=S.bks.some(b=>b.id===d.cb)?d.cb:S.bks[0].id})();
S.bkPay=false;S.bkEd=null; // checkout screen open? / 'new' or 'ren' while typing a basket name
const bkSave=()=>{try{localStorage.setItem('relo_bks',JSON.stringify({bks:S.bks,cb:S.cb}))}catch(e){}};
const curBk=()=>S.bks.find(b=>b.id===S.cb)||S.bks[0];
// S.bks[0] is the main basket: "Add to basket" always puts things here. The others are optional personal baskets.
const MAIN=()=>S.bks[0],isMain=b=>b===S.bks[0];
const bkName=b=>isMain(b)?bt('basket'):b.name||bt('basket')+' '+(S.bks.indexOf(b)+1);
// a basket's entries whose item still exists, with the item attached
const bkRows=(b=curBk())=>b.items.map(x=>({...x,i:items.find(i=>i.id===x.id)})).filter(x=>x.i);
const inBk=(id,b=curBk())=>b.items.some(x=>x.id===id);
const bksWith=id=>S.bks.filter(b=>inBk(id,b));
function bkAdd(id,price,b=MAIN()){const i=items.find(x=>x.id===id);if(!i)return false;
if(S.u&&i.sellerId===S.u.id){toast(u('own'));return false}
const e=b.items.find(x=>x.id===id);if(e)e.price=Math.min(e.price,price||i.price);else b.items.push({id,price:price||i.price});if(!isMain(b)&&!inBk(id,MAIN()))MAIN().items.push({id,price:price||i.price});bkSave();toast(bt('bkAdded')+' '+bkName(b));return true}
function bkNewB(name){const b={id:'b'+Date.now().toString(36),name:(name||'').trim().slice(0,30),items:[]};S.bks.push(b);bkSave();return b}

// header button: how many items are in the main basket
const bkBtn=()=>{const n=bkRows(MAIN()).length;return `<button class="bkbtn${S.v==='basket'?' on':''}" data-a="nav" data-id="basket" aria-label="${bt('basket')}${n?' ('+n+')':''}"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M5 8h14l-1.4 11.2a2 2 0 0 1-2 1.8H8.4a2 2 0 0 1-2-1.8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>${n?`<span class="bkn">${n}</span>`:''}</button>`};

// item page button: always adds to the main basket (or opens it, once the item is in)
const bkItemBtn=i=>`<button class="btn o" data-a="bkadd" data-id="${i.id}">${inBk(i.id,MAIN())?bt('bkIn'):bt('bkAdd')}</button>`;
// item page, small link under the buttons: optionally also put it in a personal basket
function bkMore(i){const w=S.bks.slice(1).filter(b=>inBk(i.id,b));
return `<button class="bklnk" data-a="bkpick">${w.length?`${bt('bkAlso')} <b>${esc(w.map(bkName).join(', '))}</b> · ${bt('bkChange')}`:'+ '+bt('bkPers')}</button>`}
// item page, "which personal basket?" step: tick baskets, or make a new one
function bkPickHTML(i){return `<div class="in"><h2>${bt('bkAddTo')}</h2><div class="sub">${bt('bkPersHint')}</div>${S.bks.length>1?`<div class="bkpick">${S.bks.slice(1).map(b=>{const on=inBk(i.id,b);return `<button type="button" class="bopt" data-a="bktog" data-id="${b.id}" role="menuitemcheckbox" aria-checked="${on}"><span class="ck">${on?'✓':''}</span><span>${esc(bkName(b))}</span><span class="sub" style="margin-left:auto">${bkRows(b).length} ${bkRows(b).length===1?bt('bkItem'):bt('bkItems')}</span></button>`}).join('')}</div>`:''}
${S.bkEd==='new'||S.bks.length===1?`<div class="acts"><input class="pi" id="bknm" style="flex:1;width:auto" maxlength="30" placeholder="${esc(bt('bkPh'))}" aria-label="${bt('bkName')}"><button class="btn" data-a="bkmk" data-id="${i.id}">${bt('bkCreate')}</button></div>`:`<button class="chip" style="align-self:flex-start" data-a="bknewin">+ ${bt('bkNew')}</button>`}
<button class="btn" data-a="view">${bt('bkDone2')}</button></div>`}

function basketHTML(){const b=curBk(),rows=bkRows();
const tabs=`<div class="chips bktabs" style="padding-left:0">${S.bks.map(x=>`<button class="chip${x.id===b.id?' on':''}" data-a="bksel" data-id="${x.id}">${esc(bkName(x))} <span class="bkc">${bkRows(x).length}</span></button>`).join('')}<button class="chip" data-a="bknew">+ ${bt('bkNew')}</button></div>`;
const head=S.bkEd?`<div class="acts" style="margin:6px 0"><input class="pi" id="bknm" style="flex:1;width:auto" maxlength="30" value="${S.bkEd==='ren'?esc(b.name||bkName(b)):''}" placeholder="${esc(bt('bkPh'))}" aria-label="${bt('bkName')}"><button class="btn" data-a="bkok">${S.bkEd==='ren'?bt('bkSave'):bt('bkCreate')}</button><button class="btn o" data-a="bkx">${t('back')}</button></div>`
:`<div class="bkhead"><h2>${esc(bkName(b))}</h2>${isMain(b)?'':`<button class="szgo" data-a="bkren" aria-label="${bt('bkRen')}">✎</button><button class="szgo" data-a="bkdel" aria-label="${bt('bkDel')}">🗑</button>`}</div>${isMain(b)&&S.bks.length>1?`<div class="sub">${bt('bkMainHint')}</div>`:''}`;
if(!rows.length)return tabs+head+`<div class="empty">${bt('bkEmpty')}<br><br><button class="btn o" data-a="nav" data-id="browse">${bt('bkShop')}</button></div>`;
// one parcel (and one shipping fee) per seller
const by={};rows.forEach(x=>{(by[x.i.sel]=by[x.i.sel]||[]).push(x)});const sellers=Object.keys(by),fee=SH[S.ship][1];
const sub=rows.reduce((s,x)=>s+x.price,0),ship=fee*sellers.length,tot=sub+ship;
const sum=`<div class="tot"><span>${t('itemP')} (${rows.length})</span><span>${baht(sub)}</span></div><div class="tot"><span>${t('shipP')} (${SH[S.ship][0]} · ${sellers.length} ${sellers.length>1?bt('bkParcels'):bt('bkParcel')})</span><span>${baht(ship)}</span></div><div class="tot"><b>${t('tot')}</b><b class="pr">${baht(tot)}</b></div>`;
if(S.bkPay)return `<h2>${t('pay')} · ${esc(bkName(b))}</h2><div class="bkpay">${shipPick()}<div style="display:grid;place-items:center">${qr()}</div><div class="sub" style="text-align:center">${bt('bkScan')}</div>${sum}
<div class="sub">${t('demo')}</div><div class="acts"><button class="btn" style="flex:1" data-a="bkpaid">${bt('bkPaid')}</button><button class="btn o" data-a="bkback">${t('back')}</button></div></div>`;
return tabs+head+sellers.map(s=>`<div class="bkgrp"><div class="bksel"><div class="av">${esc(s[0].toUpperCase())}</div>${bt('bkSeller')} <b>${esc(s)}</b></div>${by[s].map(x=>`<div class="bkrow"><div class="bkph" data-a="open" data-id="${x.i.id}" role="button" tabindex="0" aria-label="${esc(nm(x.i))}">${pic(x.i)}</div><div class="bkinfo" data-a="open" data-id="${x.i.id}"><span class="nm">${esc(nm(x.i))}</span><span class="sub">${esc(x.i.brand)} · ${t('g_'+x.i.g)} ${isz(x.i)}</span>${x.price<x.i.price?`<span class="bkdeal">${bt('bkDeal')}</span>`:''}</div><div class="bkpr">${x.price<x.i.price?`<s>${baht(x.i.price)}</s>`:''}<b>${baht(x.price)}</b></div><button class="bkx" data-a="bkrm" data-id="${x.i.id}" aria-label="${t('rm')}">×</button></div>`).join('')}</div>`).join('')
+`<div class="bksum">${sum}<button class="btn" style="width:100%;margin-top:8px" data-a="bkpay">${bt('bkCheckout')} · ${baht(tot)}</button></div>`}

// finish typing a basket name (Create / Save / Enter)
function bkNameOk(){const v=($('#bknm')||{}).value||'';
if(S.bkEd==='ren'){curBk().name=v.trim().slice(0,30);bkSave()}else{S.cb=bkNewB(v).id;bkSave()}
S.bkEd=null;render()}
function bkMakeIn(itemId){const b=bkNewB(($('#bknm')||{}).value);S.bkEd=null;bkAdd(itemId,0,b);render()}

document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(!el)return;const a=el.dataset.a,id=el.dataset.id;
if(a==='nav'){S.bkPay=false;S.bkEd=null}
if(a==='bkadd'){const n=+id;if(inBk(n,MAIN())){S.d=null;S.v='basket';S.cb=MAIN().id;render();scrollTo(0,0)}else{bkAdd(n,+el.dataset.p||0);render();if(S.v==='inbox')paintMsgs()}}
else if(a==='bkpick'){S.d.m='bk';S.bkEd=null;render()}
else if(a==='bktog'){const b=S.bks.find(x=>x.id===id),n=S.d.id;if(inBk(n,b)){b.items=b.items.filter(x=>x.id!==n);bkSave();toast(bt('bkGone'))}else bkAdd(n,0,b);render()}
else if(a==='bknewin'){S.bkEd='new';render();const i=$('#bknm');if(i)i.focus()}
else if(a==='bkmk')bkMakeIn(+id);
else if(a==='bksel'){S.cb=id;S.bkEd=null;bkSave();render()}
else if(a==='bknew'||a==='bkren'){S.bkEd=a==='bknew'?'new':'ren';render();const i=$('#bknm');if(i){i.focus();i.select()}}
else if(a==='bkok')bkNameOk();
else if(a==='bkx'){S.bkEd=null;render()}
else if(a==='bkdel'){const b=curBk();if(isMain(b))return; // personal baskets only; their items stay in the main basket
S.bks=S.bks.filter(x=>x!==b);if(!S.bks.length)S.bks=[{id:'b1',name:'',items:[]}];S.cb=S.bks[0].id;bkSave();render()}
else if(a==='bkrm'){const b=curBk();(isMain(b)?S.bks:[b]).forEach(x=>x.items=x.items.filter(y=>y.id!==+id)); // out of the main basket = out of every basket
bkSave();render();toast(bt('bkGone'))}
else if(a==='bkpay'){S.bkPay=true;render();scrollTo(0,0)}
else if(a==='bkback'){S.bkPay=false;render()}
else if(a==='bkpaid'){const paid=curBk().items.map(x=>x.id);S.bks.forEach(b=>b.items=b.items.filter(x=>!paid.includes(x.id))); // bought: gone from every basket
S.bkPay=false;bkSave();S.v='browse';render();scrollTo(0,0);toast(bt('bkDone'))}
});
document.addEventListener('keydown',e=>{if(e.key!=='Enter'||e.target.id!=='bknm')return;if(S.d&&S.d.m==='bk')bkMakeIn(S.d.id);else bkNameOk()});

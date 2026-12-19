/* Basket: collect items, then check out together (PromptPay mockup, like Buy now).
   Each entry is {id, price}; price is the listed price, or the deal price from an accepted offer.
   Kept on this device (localStorage 'relo_bk'). Items are one-offs, so there are no quantities. */
const BK={en:{basket:'Basket',bkAdd:'Add to basket',bkIn:'In basket ✓',bkAdded:'Added to basket',bkGone:'Removed from basket',bkEmpty:'Your basket is empty. Tap “Add to basket” on anything you like.',bkShop:'Browse items',bkDeal:'Deal price',bkParcels:'parcels',bkParcel:'parcel',bkCheckout:'Check out',bkPaid:'I’ve paid',bkDone:'Order placed (demo). Thank you!',bkSeller:'From',bkDealAdd:'Add to basket at',bkScan:'Scan to pay the total'},
th:{basket:'ตะกร้า',bkAdd:'ใส่ตะกร้า',bkIn:'อยู่ในตะกร้า ✓',bkAdded:'ใส่ตะกร้าแล้ว',bkGone:'นำออกจากตะกร้าแล้ว',bkEmpty:'ตะกร้าว่างอยู่ กด “ใส่ตะกร้า” ที่สินค้าที่ชอบได้เลย',bkShop:'ดูสินค้า',bkDeal:'ราคาที่ตกลง',bkParcels:'พัสดุ',bkParcel:'พัสดุ',bkCheckout:'ชำระเงิน',bkPaid:'ชำระแล้ว',bkDone:'สั่งซื้อแล้ว (เดโม) ขอบคุณ!',bkSeller:'จาก',bkDealAdd:'ใส่ตะกร้าที่ราคา',bkScan:'สแกนเพื่อชำระยอดรวม'}};
const bt=k=>BK[L][k];
S.bk=(()=>{try{return JSON.parse(localStorage.getItem('relo_bk'))||[]}catch(e){return[]}})();S.bkPay=false;
const bkSave=()=>{try{localStorage.setItem('relo_bk',JSON.stringify(S.bk))}catch(e){}};
const inBk=id=>S.bk.some(x=>x.id===id);
// basket entries whose item still exists, with the item attached
const bkRows=()=>S.bk.map(x=>({...x,i:items.find(i=>i.id===x.id)})).filter(x=>x.i);
function bkAdd(id,price){const i=items.find(x=>x.id===id);if(!i)return;
if(S.u&&i.sellerId===S.u.id){toast(u('own'));return}
const e=S.bk.find(x=>x.id===id);if(e)e.price=Math.min(e.price,price||i.price);else S.bk.push({id,price:price||i.price});bkSave();toast(bt('bkAdded'))}

// header button with the item count
const bkBtn=()=>{const n=bkRows().length;return `<button class="bkbtn${S.v==='basket'?' on':''}" data-a="nav" data-id="basket" aria-label="${bt('basket')}${n?' ('+n+')':''}"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M5 8h14l-1.4 11.2a2 2 0 0 1-2 1.8H8.4a2 2 0 0 1-2-1.8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>${n?`<span class="bkn">${n}</span>`:''}</button>`};

function basketHTML(){const rows=bkRows();
if(!rows.length)return `<h2>${bt('basket')}</h2><div class="empty">${bt('bkEmpty')}<br><br><button class="btn o" data-a="nav" data-id="browse">${bt('bkShop')}</button></div>`;
// one parcel (and one shipping fee) per seller
const by={};rows.forEach(x=>{(by[x.i.sel]=by[x.i.sel]||[]).push(x)});const sellers=Object.keys(by),fee=SH[S.ship][1];
const sub=rows.reduce((s,x)=>s+x.price,0),ship=fee*sellers.length,tot=sub+ship;
if(S.bkPay)return `<h2>${t('pay')}</h2><div class="bkpay"><div style="display:grid;place-items:center">${qr()}</div><div class="sub" style="text-align:center">${bt('bkScan')}</div>
<div class="tot"><span>${t('itemP')} (${rows.length})</span><span>${baht(sub)}</span></div><div class="tot"><span>${t('shipP')} (${SH[S.ship][0]} × ${sellers.length})</span><span>${baht(ship)}</span></div><div class="tot"><b>${t('tot')}</b><b class="pr">${baht(tot)}</b></div>
<div class="sub">${t('demo')}</div><div class="acts"><button class="btn" style="flex:1" data-a="bkpaid">${bt('bkPaid')}</button><button class="btn o" data-a="bkback">${t('back')}</button></div></div>`;
return `<h2>${bt('basket')} (${rows.length})</h2>${sellers.map(s=>`<div class="bkgrp"><div class="bksel"><div class="av">${esc(s[0].toUpperCase())}</div>${bt('bkSeller')} <b>${esc(s)}</b></div>${by[s].map(x=>`<div class="bkrow"><div class="bkph" data-a="open" data-id="${x.i.id}" role="button" tabindex="0" aria-label="${esc(nm(x.i))}">${pic(x.i)}</div><div class="bkinfo" data-a="open" data-id="${x.i.id}"><span class="nm">${esc(nm(x.i))}</span><span class="sub">${esc(x.i.brand)} · ${t('g_'+x.i.g)} ${isz(x.i)}</span>${x.price<x.i.price?`<span class="bkdeal">${bt('bkDeal')}</span>`:''}</div><div class="bkpr">${x.price<x.i.price?`<s>${baht(x.i.price)}</s>`:''}<b>${baht(x.price)}</b></div><button class="bkx" data-a="bkrm" data-id="${x.i.id}" aria-label="${t('rm')}">×</button></div>`).join('')}</div>`).join('')}
<div class="sub" style="margin-top:12px">${t('ship')}</div><div class="ship">${SH.map((s,k)=>`<button class="${k===S.ship?'on':''}" data-a="ship" data-id="${k}">${s[0]}<br><b>฿${s[1]}</b></button>`).join('')}</div>
<div class="bksum"><div class="tot"><span>${t('itemP')} (${rows.length})</span><span>${baht(sub)}</span></div><div class="tot"><span>${t('shipP')} (${sellers.length} ${sellers.length>1?bt('bkParcels'):bt('bkParcel')})</span><span>${baht(ship)}</span></div><div class="tot"><b>${t('tot')}</b><b class="pr">${baht(tot)}</b></div>
<button class="btn" style="width:100%;margin-top:8px" data-a="bkpay">${bt('bkCheckout')} · ${baht(tot)}</button></div>`}

document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(!el)return;const a=el.dataset.a,id=el.dataset.id;
if(a==='nav'){S.bkPay=false}
if(a==='bkadd'){const n=+id;if(inBk(n)){S.d=null;S.v='basket';render();scrollTo(0,0)}else{bkAdd(n,+el.dataset.p||0);render();if(S.v==='inbox')paintMsgs()}}
else if(a==='bkrm'){S.bk=S.bk.filter(x=>x.id!==+id);bkSave();render();toast(bt('bkGone'))}
else if(a==='bkpay'){S.bkPay=true;render();scrollTo(0,0)}
else if(a==='bkback'){S.bkPay=false;render()}
else if(a==='bkpaid'){S.bk=[];S.bkPay=false;bkSave();S.v='browse';render();scrollTo(0,0);toast(bt('bkDone'))}
});

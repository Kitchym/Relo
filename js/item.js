/* Item detail sheet: buy (PromptPay mockup, shipping chosen there), offers, baskets */
// shipping choice: only shown when paying (Buy now / basket checkout)
const shipPick=()=>`<div class="sub">${t('ship')}</div><div class="ship">${SH.map((s,k)=>`<button class="${k===S.ship?'on':''}" data-a="ship" data-id="${k}">${s[0]}<br><b>฿${s[1]}</b></button>`).join('')}</div>`;
// item photos: one picture, or a swipeable gallery with dots and arrows when there are several
function gallery(i){const ps=photosOf(i);if(ps.length<2)return `<div class="ph">${pic(i)}</div>`;
return `<div class="galw"><div class="ph gal" id="gal">${ps.map((p,k)=>`<img src="${esc(p)}" alt="${k+1}/${ps.length}"${k?' loading="lazy"':''}>`).join('')}</div>
<button class="garr l" data-a="gmove" data-id="-1" aria-label="‹">‹</button><button class="garr r" data-a="gmove" data-id="1" aria-label="›">›</button>
<div class="gdots">${ps.map((_,k)=>`<button data-a="gto" data-id="${k}" class="${k?'':'on'}" aria-label="${k+1}/${ps.length}"></button>`).join('')}</div></div>`}
const galGo=k=>{const g=$('#gal');if(g)g.scrollTo({left:k*g.clientWidth,behavior:'smooth'})};
document.addEventListener('scroll',e=>{if(e.target.id!=='gal')return;const g=e.target,k=Math.round(g.scrollLeft/g.clientWidth);
document.querySelectorAll('.gdots button').forEach((d,j)=>d.classList.toggle('on',j===k))},true);
document.addEventListener('click',e=>{const el=e.target.closest('[data-a=gmove],[data-a=gto]'),g=$('#gal');if(!el||!g)return;
const n=g.children.length,cur=Math.round(g.scrollLeft/g.clientWidth);galGo(el.dataset.a==='gto'?+el.dataset.id:(cur+ +el.dataset.id+n)%n)});
function qr(){let s=7,o='';for(let y=0;y<21;y++)for(let x=0;x<21;x++){s=(s*1103515245+12345)&0x7fffffff;const f=(x<7&&y<7)||(x>13&&y<7)||(x<7&&y>13);if(f?(x%6==0||y%6==0||x%6==6||(x>1&&x<5&&y>1&&y<5)||(x>15&&x<19&&y>1&&y<5)||(x>1&&x<5&&y>15&&y<19)):(s>>8)%2)o+=`<rect x="${x}" y="${y}" width="1" height="1"/>`}return `<svg viewBox="0 0 21 21" width="150" height="150" fill="currentColor" style="background:#fff;color:#000;padding:6px;border-radius:8px" aria-hidden="true">${o}</svg>`}
function sheet(){const i=items.find(x=>x.id===S.d.id);if(!i)return '';const m=S.d.m,sp=SH[S.ship][1];
const top=`<div style="position:relative"><button class="btn o x" data-a="close" style="background:var(--sf)">${t('close')}</button>${gallery(i)}</div>`;
let body;
if(m==='pay')body=`<div class="in"><h2>${t('pay')}</h2>${shipTo()}${shipPick()}<div style="display:grid;place-items:center">${qr()}</div><div class="tot"><span>${t('itemP')}</span><span>฿${i.price.toLocaleString()}</span></div><div class="tot"><span>${t('shipP')} (${SH[S.ship][0]})</span><span>฿${sp}</span></div><div class="tot"><b>${t('tot')}</b><b class="pr">฿${(i.price+sp).toLocaleString()}</b></div><div class="sub">${t('demo')}</div><button class="btn o" data-a="view">${t('back')}</button></div>`;
else if(m==='bk')body=bkPickHTML(i);
else if(m==='offer')body=`<div class="in"><h2>${t('pick')}</h2><div class="sub">${t('listP')} ฿${i.price.toLocaleString()}</div>${offBox(i.price,offMin(i.price),i.price,Math.round(i.price*.9),'send',t('sendOff'))}<button class="btn o" data-a="view">${t('back')}</button></div>`;
else body=`<div class="in"><b class="pr" style="font-size:24px">฿${i.price.toLocaleString()}</b><div>${esc(nm(i))}</div><div class="tags"><i>${esc(i.brand)}</i><i>${t('g_'+i.g)} ${isz(i)}</i><i>${t('c_'+i.cond)}</i><i>${esc(i.loc)}</i></div><p style="margin:0;color:var(--mu)">${esc(L==='th'?i.dt:i.de)}</p>
<div class="seller"><div class="av">${esc(i.sel[0].toUpperCase())}</div><div><b>${esc(i.sel)}</b><div class="sub">★ ${i.rt} · ${i.sl} ${t('sales')} · ${t('ver')}</div></div></div>
${ownActs(i)||`<div class="acts iacts"><button class="btn" data-a="pay">${t('buy')}</button>${bkItemBtn(i)}<button class="btn o" data-a="offer">${t('offer')}</button><button class="btn o${S.saved.has(i.id)?' heart on':''}" style="position:static;width:auto;height:auto;border-radius:10px;border:1px solid var(--ln)" data-a="save" data-id="${i.id}" aria-label="${t('save')}">${heart(S.saved.has(i.id))}</button></div>${bkMore(i)}`}${chatLink(i)}</div>`;
return `<div class="ov" data-a="bg"><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(nm(i))}">${top}${body}</div></div>`}
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(!el)return;const a=el.dataset.a,id=el.dataset.id;
if(a==='bg'&&e.target!==el)return;
if(a==='open'){S.d={id:+id,m:'view'};render()}
else if(a==='close'||a==='bg'){S.d=null;render()}
else if(a==='view'||a==='pay'||a==='offer'){S.d.m=a;render()}
else if(a==='ship'){S.ship=+id;render()}
else if(a==='send'){const v=offVal();if(v)offerSend(v)}
});

/* Listing photos, and the small windows on a listing page (offer, custom basket). The page itself is in pages.js */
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
// small window on top of the listing page: make an offer, or pick a custom basket
function sheet(){const i=items.find(x=>x.id===S.d.id),m=S.d.m;if(!i||m!=='bk'&&m!=='offer')return '';
const body=m==='bk'?bkPickHTML(i):`<div class="in"><h2>${t('pick')}</h2><div class="sub">${t('listP')} ฿${i.price.toLocaleString()}</div>${offBox(i.price,offMin(i.price),i.price,Math.round(i.price*.9),'send',t('sendOff'))}<button class="btn o" data-a="view">${t('back')}</button></div>`;
return `<div class="ov" data-a="bg"><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(nm(i))}">${body}</div></div>`}
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(!el)return;const a=el.dataset.a,id=el.dataset.id;
if(a==='open'){if(el.matches('a')&&(e.ctrlKey||e.metaKey||e.shiftKey))return; // let the browser open it in a new tab
e.preventDefault();pgClose();S.d={id:+id,m:'view'};render();scrollTo(0,0)}
else if(a==='ship'){S.ship=+id;render()}
else if(!S.d||(a==='bg'&&e.target!==el))return;
else if(a==='bg'||a==='view'){S.d.m='view';render()}
else if(a==='offer'){S.d.m=a;render()}
else if(a==='send'){const v=offVal();if(v)offerSend(v)}
});

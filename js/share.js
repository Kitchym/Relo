/* Share a listing: a "Share" button on the listing page.
   Phones get their own share menu (LINE, Messenger, Instagram…); otherwise a small menu with Copy link, LINE, Facebook, X and WhatsApp.
   The link opens the listing page directly (#item-<id>). */
const SHR={en:{share:'Share',title:'Share this listing',copy:'Copy link',copied:'Link copied',more:'More apps…',x:'Close',on:'on SaiMai',noCopy:'Copy the link above'},
th:{share:'แชร์',title:'แชร์สินค้านี้',copy:'คัดลอกลิงก์',copied:'คัดลอกลิงก์แล้ว',more:'แอปอื่นๆ…',x:'ปิด',on:'บน SaiMai',noCopy:'คัดลอกลิงก์ด้านบนได้เลย'}};
const shr=k=>SHR[L][k];
const shUrl=i=>location.origin+location.pathname+'#item-'+i.id;
const shText=i=>nm(i)+' · '+baht(i.price)+' '+shr('on');
const shBtn=i=>`<button class="btn o shbtn" data-a="share" data-id="${i.id}" aria-label="${shr('share')}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>${shr('share')}</button>`;

// the Share button sits at the top of the listing page, opposite "Back"
const itemHTML0=itemHTML;itemHTML=function(){const h=itemHTML0(),i=items.find(x=>x.id===S.d.id);
return i?h.replace('</div><article class="ipage">',shBtn(i)+'</div><article class="ipage">'):h};

function shareHTML(){const i=items.find(x=>x.id===S.sh);if(!i)return '';const u=encodeURIComponent(shUrl(i)),tx=encodeURIComponent(shText(i));
const ap=[['LINE','#06C755','https://line.me/R/share?text='+tx+'%0A'+u],['Facebook','#1877F2','https://www.facebook.com/sharer/sharer.php?u='+u],
['X','#111','https://twitter.com/intent/tweet?text='+tx+'&url='+u],['WhatsApp','#25D366','https://wa.me/?text='+tx+'%20'+u]];
return `<div class="ov" data-a="shbg"><div class="sheet" role="dialog" aria-modal="true" aria-label="${shr('title')}"><div class="in"><h2>${shr('title')}</h2>
<div class="shcard">${pic(i)}<div><b>${esc(nm(i))}</b><div class="sub">${baht(i.price)} · ${esc(i.brand)}</div></div></div>
<div class="shlink"><input id="shurl" class="pi" readonly value="${esc(shUrl(i))}" aria-label="${shr('copy')}"><button class="btn" data-a="shcopy">${shr('copy')}</button></div>
<div class="shapps">${ap.map(([n,c,h])=>`<a class="shapp" href="${h}" target="_blank" rel="noopener noreferrer" style="--c:${c}"><span>${n[0]}</span>${n}</a>`).join('')}</div>
${navigator.share?`<button class="btn o shmore" data-a="shnative">${shr('more')}</button>`:''}
<button class="btn o shmore" data-a="shx">${shr('x')}</button></div></div></div>`}

async function shNative(i){try{await navigator.share({title:nm(i),text:shText(i),url:shUrl(i)});return true}catch(e){return e&&e.name==='AbortError'}}
async function shCopy(i){const u=shUrl(i);try{await navigator.clipboard.writeText(u);toast(shr('copied'))}
catch(e){const f=$('#shurl');if(f){f.focus();f.select();try{document.execCommand('copy')?toast(shr('copied')):toast(shr('noCopy'))}catch(_){toast(shr('noCopy'))}}else toast(shr('noCopy'))}}

document.addEventListener('click',async e=>{const el=e.target.closest('[data-a]');if(!el)return;const a=el.dataset.a;
if(a==='share'){const i=items.find(x=>x.id===+el.dataset.id);if(!i)return;
  // phones: straight to the phone's own share menu; if that isn't there or fails, show ours
  if(navigator.share&&matchMedia('(pointer:coarse)').matches&&await shNative(i))return;
  S.sh=i.id;render();return}
if(S.sh==null)return;const i=items.find(x=>x.id===S.sh);
if(a==='shcopy'&&i)shCopy(i);
else if(a==='shnative'&&i){if(await shNative(i)){S.sh=null;render()}}
else if(a==='shx'||(a==='shbg'&&e.target===el)){S.sh=null;render()}});
document.addEventListener('click',e=>{if(S.sh!=null&&e.target.closest('.shapp'))setTimeout(()=>{S.sh=null;render()},0)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&S.sh!=null){S.sh=null;render()}});
window.addEventListener('popstate',()=>{if(S.sh!=null){S.sh=null;render()}});

/* App state, shared helpers, rendering and page-level events */
const S={v:'browse',q:'',cat:[],size:[],cond:[],g:[],brand:[],clr:[],min:'',max:'',sort:'new',ss:(()=>{try{return JSON.parse(localStorage.getItem('relo_ss'))||[]}catch(e){return[]}})(),saved:new Set(),d:null,ship:0,f:DF()};
const brands=()=>[...new Set(items.map(i=>i.brand).filter(b=>b!=='—'))].sort(),snap=()=>({q:S.q,cat:[...S.cat],size:[...S.size],cond:[...S.cond],g:[...S.g],brand:[...S.brand],clr:[...S.clr],min:S.min,max:S.max,sort:S.sort}),sav=()=>{try{localStorage.setItem('relo_ss',JSON.stringify(S.ss))}catch(e){}};
let L='th',nid=100;const t=k=>T[L][k],nm=i=>L==='th'?i.th:i.en,$=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const heart=on=>`<svg width="20" height="20" viewBox="0 0 24 24" fill="${on?'currentColor':'none'}" stroke="currentColor" stroke-width="2"><path d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6-8 11-8 11z"/></svg>`;
// photos: listings have photos:[...] (first = cover); very old local items had a single photo
const photosOf=i=>i.photos&&i.photos.length?i.photos:i.photo?[i.photo]:[];
const pic=i=>photosOf(i).length?`<img src="${esc(photosOf(i)[0])}" alt="" loading="lazy">`:`<div class="tile" style="background:${CMAP[i.clr]||COL[i.col%8]}"><svg viewBox="0 0 24 24"><path d="${G[i.cat]}" fill="currentColor"/></svg></div>`;
const sz=s=>s==='Free'?t('free'):s;
function card(i){const s=S.saved.has(i.id);return `<article class="card"><div class="ph" data-a="open" data-id="${i.id}" role="button" tabindex="0" aria-label="${esc(nm(i))}">${pic(i)}${i.sold?`<span class="soldtag">${my('soldTag')}</span>`:''}${photosOf(i).length>1?`<span class="phn">📷 ${photosOf(i).length}</span>`:''}</div><button class="heart${s?' on':''}" data-a="save" data-id="${i.id}" aria-label="${t('save')}" aria-pressed="${s}">${heart(s)}</button><div class="meta" data-a="open" data-id="${i.id}"><b class="pr">฿${i.price.toLocaleString()}</b><span class="nm">${esc(nm(i))}</span><span class="sub">${esc(i.brand)}</span><span class="tags"><i>${t('g_'+i.g)} ${isz(i)}</i><i>${t('c_'+i.cond)}</i></span></div></article>`}
function gridHTML(){const sv=S.v==='saved',s=sv?savedItems():null,r=sv?s.r:list();
if(!r.length)return sv&&!s.base.length?`<div class="empty">${S.sl==='all'?t('sEmpty'):lt('lEmpty')}</div>`:`<div class="empty">${t('empty')}<br><br><button class="btn o" data-a="${sv?'sclear':'clear'}">${t('clear')}</button></div>`;
return `<div class="grid">${r.map(card).join('')}</div>`}
const opt=(arr,cur,lab)=>arr.map(v=>`<option value="${v}"${v===cur?' selected':''}>${lab(v)}</option>`).join('');
function render(){const v=S.v;
$('#app').innerHTML=`<header><div class="row"><button class="logo" data-a="nav" data-id="browse" aria-label="Relo · ${t('browse')}">Relo<small>${t('tag')}</small></button><span class="hdr">${bkBtn()}<button class="lang" data-a="lang" aria-label="Language">${L==='th'?'EN':'ไทย'}</button></span></div>${v==='browse'?`<input class="search" id="q" type="search" placeholder="${esc(t('q'))}" value="${esc(S.q)}" aria-label="${esc(t('q'))}">`:''}</header>
<main>${v==='browse'?filters():v==='saved'?savedHead():''}<div id="grid">${v==='sell'?sellForm():v==='inbox'?inboxHTML():v==='account'?acctHTML():v==='mine'?mineHTML():v==='basket'?basketHTML():v==='checkout'?checkoutHTML():gridHTML()}</div></main>
<nav><button class="${v==='browse'?'on':''}" data-a="nav" data-id="browse">${t('browse')}</button><button class="${v==='saved'?'on':''}" data-a="nav" data-id="saved">${t('saved')}${S.saved.size?' ('+S.saved.size+')':''}</button><button class="${v==='inbox'?'on':''}" data-a="nav" data-id="inbox">${u('inbox')}${ntBadge(unChats())}</button><button class="${v==='account'||v==='mine'?'on':''}" data-a="nav" data-id="account">${S.u?'● ':''}${u('acct')}${ntBadge(salToShip())}</button><button class="sell" data-a="nav" data-id="sell">+ ${t('sell')}</button></nav>${S.d?sheet():''}${S.pk!=null?picker():''}`;
document.documentElement.lang=L;if(S.v==='inbox'&&S.ib.th)paintMsgs()} // a redraw empties the chat box: fill it again
function grid(){$('#grid').innerHTML=gridHTML();const c=$('#count');if(c)c.textContent=list().length+t('n')}
function toast(m){const e=$('#toast');e.textContent=m;e.classList.add('show');clearTimeout(toast.h);toast.h=setTimeout(()=>e.classList.remove('show'),2400)}
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(!el)return;const a=el.dataset.a,id=el.dataset.id;
if(a==='lang'){L=L==='th'?'en':'th';render()}
else if(a==='nav'){S.v=id;render();scrollTo(0,0)}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&S.pk!=null){S.pk=null;render()}else if(e.key==='Escape'&&S.d){S.d=null;render()}else if((e.key==='Enter'||e.key===' ')&&e.target.matches('.ph[role=button],.drop')){e.preventDefault();e.target.click()}});

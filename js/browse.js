/* Browse tab: search, filters, saved searches (filter dropdowns come from multi.js) */
const brandList=()=>`<datalist id="brands">${brands().map(b=>`<option value="${esc(b)}">`).join('')}</datalist>`;
const MSK=['cat','g','brand','clr','size','cond']; // the multi-select filters (cat = category chips)
const any=(sel,v)=>!sel.length||sel.includes(v);
function list(){const q=S.q.trim().toLowerCase(),lo=+S.min||0,hi=+S.max||Infinity;let r=items.filter(i=>!i.sold&&!S.blk.has(i.sellerId)&&any(S.cat,i.cat)&&szPass(S.size,i)&&any(S.cond,i.cond)&&(any(S.g,i.g)||i.g==='u')&&any(S.brand,i.brand)&&any(S.clr,i.clr)&&i.price>=lo&&i.price<=hi&&(!q||(i.en+i.th+i.brand).toLowerCase().includes(q)));
r.sort(S.sort==='lo'?(a,b)=>a.price-b.price:S.sort==='hi'?(a,b)=>b.price-a.price:(a,b)=>b.id-a.id);return r}
// summary of a saved search's filters, e.g. "Pants 32", Levi’s, ฿0–1000"
const slab=s=>[s.q&&'“'+s.q+'”',(()=>{const c=msNorm('cat',s.cat),z=msNorm('size',s.size);z.forEach(k=>{const x=k.split(':')[0];if(!c.includes(x))c.push(x)});return szParts({cat:c,size:z}).join(', ')})(),...['brand','g','clr','cond'].map(k=>msNorm(k,s[k]).map(MF[k].lab).join(' / ')),(s.min||s.max)&&'฿'+(s.min||0)+'–'+(s.max||'∞')].filter(Boolean).join(', ')||t('all');
const ssName=s=>s.name||slab(s);

/* ---------- Saved searches: "★ Save search" asks for a name; "★ Saved searches ▾" lists them ---------- */
S.ssp=false;S.ssl=false;S.ssr=null; // save panel open? / list open? / which one is being renamed
function ssSaveDD(){return `<div class="bdd" data-ss="save"><button type="button" class="chip" data-a="ssopen" aria-expanded="${S.ssp}">★ ${t('ss')}</button>${S.ssp?`<div class="bpanel"><div class="ghead">${t('ssname')}</div><input class="pi" id="ssnm" maxlength="40" value="${esc(slab(snap()))}" aria-label="${t('ssname')}"><div class="acts"><button type="button" class="btn" data-a="ss">${t('ssave')}</button><button type="button" class="btn o" data-a="ssx">${t('sscancel')}</button></div></div>`:''}</div>`}
function ssListDD(){if(!S.ss.length)return '';return `<div class="bdd" data-ss="list"><button type="button" class="bbtn" data-a="sslist" aria-expanded="${S.ssl}">★ ${t('ssn')} (${S.ss.length}) ▾</button>${S.ssl?`<div class="bpanel"><div id="blist">${S.ss.map((s,k)=>S.ssr===k
?`<div class="acts" style="padding:4px 0"><input class="pi" id="ssrn" style="flex:1;width:auto" maxlength="40" value="${esc(ssName(s))}" aria-label="${t('ssren')}"><button type="button" class="btn" data-a="ssrs" data-id="${k}">${t('ssave')}</button></div>`
:`<div class="szrow"><button type="button" class="bopt ssrow" data-a="ssa" data-id="${k}"><b>★ ${esc(ssName(s))}</b>${s.name?`<span class="sub">${esc(slab(s))}</span>`:''}</button><button type="button" class="szgo" data-a="ssre" data-id="${k}" aria-label="${t('ssren')}">✎</button><button type="button" class="szgo" data-a="ssr" data-id="${k}" aria-label="${t('rm')}">×</button></div>`).join('')}</div></div>`:''}</div>`}
// close both panels, redrawing only them so other controls keep working
function ssClose(){S.ssp=false;S.ssl=false;S.ssr=null;const a=$('[data-ss=save]'),b=$('[data-ss=list]');if(a)a.outerHTML=ssSaveDD();if(b)b.outerHTML=ssListDD()}
function ssSave(){const name=($('#ssnm').value||'').trim(),f=snap(),k=JSON.stringify(f);
const ex=S.ss.find(x=>{const {name,...r}=x;return JSON.stringify(r)===k}); // same filters saved already: just rename it
if(ex){ex.name=name;toast(t('ssupd'))}else{S.ss.push({...f,name});toast(t('ssd'))}sav();S.ssp=false;render()}
function ssRename(k){S.ss[k].name=($('#ssrn').value||'').trim();S.ssr=null;sav();render();msFix()}
const ssFocus=id=>{msFix();const i=$(id);if(i){i.focus();i.select()}};

function filters(){return `<div class="chips">${['all',...CATS].map(c=>{const on=c==='all'?!S.cat.length:S.cat.includes(c);return `<button class="chip${on?' on':''}" data-a="cat" data-id="${c}" aria-pressed="${on}">${t(c)}</button>`}).join('')}</div>
<div class="filters">${msDD('b','size')}${msDD('b','g')}${msDD('b','brand')}${msDD('b','clr')}${msDD('b','cond')}
<select data-k="sort" aria-label="${t('sort')}">${opt(['new','lo','hi'],S.sort,v=>t(v))}</select><input class="pi" type="number" min="0" inputmode="numeric" data-k="min" placeholder="${t('min')}" value="${esc(S.min)}" aria-label="${t('min')}"><input class="pi" type="number" min="0" inputmode="numeric" data-k="max" placeholder="${t('max')}" value="${esc(S.max)}" aria-label="${t('max')}">${ssSaveDD()}${ssListDD()}<span id="count">${list().length}${t('n')}</span></div>`}

document.addEventListener('click',e=>{if((S.ssp||S.ssl)&&!e.target.closest('[data-ss]'))ssClose();
const el=e.target.closest('[data-a]');if(!el)return;const a=el.dataset.a,id=el.dataset.id;
if(a==='cat'){if(id==='all'){S.cat=[];S.size=[]}else szCat(S,id);render()} // chips share the Category & size filter
else if(a==='clear'){S.q='';MSK.forEach(k=>S[k]=[]);S.min='';S.max='';render()}
else if(a==='ssopen'){S.ssp=!S.ssp;S.ssl=false;S.ssr=null;S.dd=null;render();if(S.ssp)ssFocus('#ssnm')}
else if(a==='sslist'){S.ssl=!S.ssl;S.ssp=false;S.ssr=null;S.dd=null;render();if(S.ssl)msFix()}
else if(a==='ss')ssSave();
else if(a==='ssx'){S.ssp=false;render()}
else if(a==='ssa'){const {name,...f}=S.ss[+id];Object.assign(S,f);MSK.forEach(k=>S[k]=msNorm(k,S[k]));S.size.forEach(k=>{const c=k.split(':')[0];if(!S.cat.includes(c))S.cat.push(c)});S.ssl=false;render()}
else if(a==='ssre'){S.ssr=+id;render();ssFocus('#ssrn')}
else if(a==='ssrs')ssRename(+id);
else if(a==='ssr'){S.ss.splice(+id,1);sav();S.ssr=null;if(!S.ss.length)S.ssl=false;render();msFix()}
});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='ssnm')ssSave();else if(e.key==='Enter'&&e.target.id==='ssrn')ssRename(S.ssr);else if(e.key==='Escape'&&(S.ssp||S.ssl))ssClose()});
document.addEventListener('input',e=>{const g=e.target;if(g.id==='q'){S.q=g.value;grid()}});
document.addEventListener('change',e=>{const g=e.target;if(g.dataset.k){S[g.dataset.k]=g.value;grid()}});

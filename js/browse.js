/* Browse tab: search, filters, saved searches (filter dropdowns come from multi.js) */
const brandList=()=>`<datalist id="brands">${brands().map(b=>`<option value="${esc(b)}">`).join('')}</datalist>`;
const MSK=['cat','g','brand','clr','size','cond']; // the multi-select filters (cat = category chips)
const any=(sel,v)=>!sel.length||sel.includes(v);
function list(){const q=S.q.trim().toLowerCase(),lo=+S.min||0,hi=+S.max||Infinity;let r=items.filter(i=>any(S.cat,i.cat)&&szPass(S.size,i)&&any(S.cond,i.cond)&&(any(S.g,i.g)||i.g==='u')&&any(S.brand,i.brand)&&any(S.clr,i.clr)&&i.price>=lo&&i.price<=hi&&(!q||(i.en+i.th+i.brand).toLowerCase().includes(q)));
r.sort(S.sort==='lo'?(a,b)=>a.price-b.price:S.sort==='hi'?(a,b)=>b.price-a.price:(a,b)=>b.id-a.id);return r}
// label for a saved search chip
const slab=s=>[s.q&&'“'+s.q+'”',(()=>{const c=msNorm('cat',s.cat),z=msNorm('size',s.size);z.forEach(k=>{const x=k.split(':')[0];if(!c.includes(x))c.push(x)});return szParts({cat:c,size:z}).join(', ')})(),...['brand','g','clr','cond'].map(k=>msNorm(k,s[k]).map(MF[k].lab).join(' / ')),(s.min||s.max)&&'฿'+(s.min||0)+'–'+(s.max||'∞')].filter(Boolean).join(', ')||t('all');
function filters(){return `<div class="chips">${['all',...CATS].map(c=>{const on=c==='all'?!S.cat.length:S.cat.includes(c);return `<button class="chip${on?' on':''}" data-a="cat" data-id="${c}" aria-pressed="${on}">${t(c)}</button>`}).join('')}</div>
<div class="filters">${msDD('b','size')}${msDD('b','g')}${msDD('b','brand')}${msDD('b','clr')}${msDD('b','cond')}
<select data-k="sort" aria-label="${t('sort')}">${opt(['new','lo','hi'],S.sort,v=>t(v))}</select><input class="pi" type="number" min="0" inputmode="numeric" data-k="min" placeholder="${t('min')}" value="${esc(S.min)}" aria-label="${t('min')}"><input class="pi" type="number" min="0" inputmode="numeric" data-k="max" placeholder="${t('max')}" value="${esc(S.max)}" aria-label="${t('max')}"><button class="chip" data-a="ss">★ ${t('ss')}</button><span id="count">${list().length}${t('n')}</span></div>${S.ss.length?`<div class="chips" role="list" aria-label="${t('ssn')}">${S.ss.map((s,k)=>`<span class="chip on" role="listitem" style="padding:0;display:flex"><button data-a="ssa" data-id="${k}" style="border:0;background:none;color:inherit;padding:6px 4px 6px 14px">★ ${esc(slab(s))}</button><button data-a="ssr" data-id="${k}" aria-label="${t('rm')}" style="border:0;background:none;color:inherit;padding:6px 12px 6px 4px">×</button></span>`).join('')}</div>`:''}`}
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(!el)return;const a=el.dataset.a,id=el.dataset.id;
if(a==='cat'){if(id==='all'){S.cat=[];S.size=[]}else szCat(S,id);render()} // chips share the Category & size filter
else if(a==='clear'){S.q='';MSK.forEach(k=>S[k]=[]);S.min='';S.max='';render()}
else if(a==='ss'){const s=snap(),k=JSON.stringify(s);if(!S.ss.some(x=>JSON.stringify(x)===k)){S.ss.push(s);sav()}render();toast(t('ssd'))}
else if(a==='ssa'){Object.assign(S,S.ss[+id]);MSK.forEach(k=>S[k]=msNorm(k,S[k]));S.size.forEach(k=>{const c=k.split(':')[0];if(!S.cat.includes(c))S.cat.push(c)});render()}
else if(a==='ssr'){S.ss.splice(+id,1);sav();render()}
});
document.addEventListener('input',e=>{const g=e.target;if(g.id==='q'){S.q=g.value;grid()}});
document.addEventListener('change',e=>{const g=e.target;if(g.dataset.k){S[g.dataset.k]=g.value;grid()}});

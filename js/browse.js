/* Browse tab: search, filters, saved searches */
// Brand matching ignores case, spaces and punctuation: "levis" finds Levi’s, "drmartens" finds Dr. Martens
const bnorm=s=>String(s).toLowerCase().replace(/[^a-z0-9\u0E00-\u0E7F]/g,'');
const brandList=()=>`<datalist id="brands">${brands().map(b=>`<option value="${esc(b)}">`).join('')}</datalist>`;
function list(){const q=S.q.trim().toLowerCase(),b=bnorm(S.brand),lo=+S.min||0,hi=+S.max||Infinity;let r=items.filter(i=>(S.cat==='all'||i.cat===S.cat)&&(!S.size||i.size===S.size)&&(!S.cond||i.cond===S.cond)&&(!S.g||i.g===S.g||i.g==='u')&&(!b||bnorm(i.brand).includes(b))&&(!S.clr||i.clr===S.clr)&&i.price>=lo&&i.price<=hi&&(!q||(i.en+i.th+i.brand).toLowerCase().includes(q)));
r.sort(S.sort==='lo'?(a,b)=>a.price-b.price:S.sort==='hi'?(a,b)=>b.price-a.price:(a,b)=>b.id-a.id);return r}
function filters(){return `<div class="chips">${['all',...CATS].map(c=>`<button class="chip${S.cat===c?' on':''}" data-a="cat" data-id="${c}">${t(c)}</button>`).join('')}</div>
<div class="filters"><select data-k="g" aria-label="${t('gender')}"><option value="">${t('anyg')}</option>${opt(GEND,S.g,x=>t('g_'+x))}</select><input class="pi bsearch" type="search" list="brands" data-k="brand" placeholder="${t('anyb')}" value="${esc(S.brand)}" aria-label="${t('brand')}" autocomplete="off">${brandList()}<select data-k="clr" aria-label="${t('color')}"><option value="">${t('anycl')}</option>${opt(CLRS,S.clr,x=>t('k_'+x))}</select><select data-k="size" aria-label="${t('size')}"><option value="">${t('anysz')}</option>${opt(SIZES,S.size,sz)}</select>
<select data-k="cond" aria-label="${t('cond')}"><option value="">${t('anyc')}</option>${opt(CONDS,S.cond,c=>t('c_'+c))}</select>
<select data-k="sort" aria-label="${t('sort')}">${opt(['new','lo','hi'],S.sort,v=>t(v))}</select><input class="pi" type="number" min="0" inputmode="numeric" data-k="min" placeholder="${t('min')}" value="${esc(S.min)}" aria-label="${t('min')}"><input class="pi" type="number" min="0" inputmode="numeric" data-k="max" placeholder="${t('max')}" value="${esc(S.max)}" aria-label="${t('max')}"><button class="chip" data-a="ss">★ ${t('ss')}</button><span id="count">${list().length}${t('n')}</span></div>${S.ss.length?`<div class="chips" role="list" aria-label="${t('ssn')}">${S.ss.map((s,k)=>`<span class="chip on" role="listitem" style="padding:0;display:flex"><button data-a="ssa" data-id="${k}" style="border:0;background:none;color:inherit;padding:6px 4px 6px 14px">★ ${esc(slab(s))}</button><button data-a="ssr" data-id="${k}" aria-label="${t('rm')}" style="border:0;background:none;color:inherit;padding:6px 12px 6px 4px">×</button></span>`).join('')}</div>`:''}`}
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(!el)return;const a=el.dataset.a,id=el.dataset.id;
if(a==='cat'){S.cat=id;render()}
else if(a==='clear'){S.q='';S.cat='all';S.size='';S.cond='';S.g='';S.brand='';S.clr='';S.min='';S.max='';render()}
else if(a==='ss'){const s=snap(),k=JSON.stringify(s);if(!S.ss.some(x=>JSON.stringify(x)===k)){S.ss.push(s);sav()}render();toast(t('ssd'))}
else if(a==='ssa'){Object.assign(S,S.ss[+id]);render()}
else if(a==='ssr'){S.ss.splice(+id,1);sav();render()}
});
document.addEventListener('input',e=>{const g=e.target;if(g.id==='q'){S.q=g.value;grid()}else if(g.dataset.k==='brand'){S.brand=g.value;grid()}});
document.addEventListener('change',e=>{const g=e.target;if(g.dataset.k){S[g.dataset.k]=g.value;grid()}});

/* Browse tab: search, filters, saved searches */
// Brand matching ignores case, spaces and punctuation: "levis" finds Levi’s, "drmartens" finds Dr. Martens
const bnorm=s=>String(s).toLowerCase().replace(/[^a-z0-9\u0E00-\u0E7F]/g,'');
const brandList=()=>`<datalist id="brands">${brands().map(b=>`<option value="${esc(b)}">`).join('')}</datalist>`;
// Brand filter: a dropdown with a search box where you can tick several brands
const barr=x=>Array.isArray(x)?x:x?brands().filter(b=>bnorm(b).includes(bnorm(x))):[]; // older saved searches stored typed brand text
S.bo=false;S.bq=''; // dropdown open? / text typed in its search box
const bLabel=()=>{const b=S.brand;return !b.length?t('anyb'):b.length<=2?b.join(', '):b.length+t('brands')};
function bOpts(){const q=bnorm(S.bq),all=brands().filter(b=>!q||bnorm(b).includes(q));
return all.length?all.map(b=>{const on=S.brand.includes(b);return `<button type="button" class="bopt" data-a="btog" data-id="${esc(b)}" role="menuitemcheckbox" aria-checked="${on}"><span class="ck">${on?'✓':''}</span><span>${esc(b)}</span><span class="sub" style="margin-left:auto">${items.filter(i=>i.brand===b).length}</span></button>`}).join(''):`<div class="sub" style="padding:8px">${t('nob')}</div>`}
function brandDD(){return `<div class="bdd"><button type="button" class="bbtn${S.brand.length?' on':''}" data-a="bopen" aria-haspopup="true" aria-expanded="${S.bo}" aria-label="${t('brand')}">${esc(bLabel())} ▾</button>${S.bo?`<div class="bpanel" role="menu"><input class="pi" id="bq" type="search" placeholder="${t('bsearch')}" value="${esc(S.bq)}" autocomplete="off" aria-label="${t('bsearch')}"><div id="blist">${bOpts()}</div>${S.brand.length?`<button type="button" class="chip" data-a="bclr">${t('bclr')}</button>`:''}</div>`:''}</div>`}
function list(){const q=S.q.trim().toLowerCase(),lo=+S.min||0,hi=+S.max||Infinity;let r=items.filter(i=>(S.cat==='all'||i.cat===S.cat)&&(!S.size||i.size===S.size)&&(!S.cond||i.cond===S.cond)&&(!S.g||i.g===S.g||i.g==='u')&&(!S.brand.length||S.brand.includes(i.brand))&&(!S.clr||i.clr===S.clr)&&i.price>=lo&&i.price<=hi&&(!q||(i.en+i.th+i.brand).toLowerCase().includes(q)));
r.sort(S.sort==='lo'?(a,b)=>a.price-b.price:S.sort==='hi'?(a,b)=>b.price-a.price:(a,b)=>b.id-a.id);return r}
function filters(){return `<div class="chips">${['all',...CATS].map(c=>`<button class="chip${S.cat===c?' on':''}" data-a="cat" data-id="${c}">${t(c)}</button>`).join('')}</div>
<div class="filters"><select data-k="g" aria-label="${t('gender')}"><option value="">${t('anyg')}</option>${opt(GEND,S.g,x=>t('g_'+x))}</select>${brandDD()}<select data-k="clr" aria-label="${t('color')}"><option value="">${t('anycl')}</option>${opt(CLRS,S.clr,x=>t('k_'+x))}</select><select data-k="size" aria-label="${t('size')}"><option value="">${t('anysz')}</option>${opt(SIZES,S.size,sz)}</select>
<select data-k="cond" aria-label="${t('cond')}"><option value="">${t('anyc')}</option>${opt(CONDS,S.cond,c=>t('c_'+c))}</select>
<select data-k="sort" aria-label="${t('sort')}">${opt(['new','lo','hi'],S.sort,v=>t(v))}</select><input class="pi" type="number" min="0" inputmode="numeric" data-k="min" placeholder="${t('min')}" value="${esc(S.min)}" aria-label="${t('min')}"><input class="pi" type="number" min="0" inputmode="numeric" data-k="max" placeholder="${t('max')}" value="${esc(S.max)}" aria-label="${t('max')}"><button class="chip" data-a="ss">★ ${t('ss')}</button><span id="count">${list().length}${t('n')}</span></div>${S.ss.length?`<div class="chips" role="list" aria-label="${t('ssn')}">${S.ss.map((s,k)=>`<span class="chip on" role="listitem" style="padding:0;display:flex"><button data-a="ssa" data-id="${k}" style="border:0;background:none;color:inherit;padding:6px 4px 6px 14px">★ ${esc(slab(s))}</button><button data-a="ssr" data-id="${k}" aria-label="${t('rm')}" style="border:0;background:none;color:inherit;padding:6px 12px 6px 4px">×</button></span>`).join('')}</div>`:''}`}
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(!el)return;const a=el.dataset.a,id=el.dataset.id;
if(a==='cat'){S.cat=id;render()}
else if(a==='clear'){S.q='';S.cat='all';S.size='';S.cond='';S.g='';S.brand=[];S.clr='';S.min='';S.max='';render()}
else if(a==='ss'){const s=snap(),k=JSON.stringify(s);if(!S.ss.some(x=>JSON.stringify(x)===k)){S.ss.push(s);sav()}render();toast(t('ssd'))}
else if(a==='ssa'){Object.assign(S,S.ss[+id]);S.brand=[...barr(S.brand)];render()}
else if(a==='bopen'){S.bo=!S.bo;S.bq='';render();if(S.bo)$('#bq').focus()}
else if(a==='btog'){const k=S.brand.indexOf(id);k<0?S.brand.push(id):S.brand.splice(k,1);render()}
else if(a==='bclr'){S.brand=[];render()}
else if(a==='ssr'){S.ss.splice(+id,1);sav();render()}
});
document.addEventListener('input',e=>{const g=e.target;if(g.id==='q'){S.q=g.value;grid()}else if(g.id==='bq'){S.bq=g.value;$('#blist').innerHTML=bOpts()}});
// close the brand dropdown when clicking outside it or pressing Escape
function bClose(){S.bo=false;S.bq='';const d=$('.bdd');if(d)d.outerHTML=brandDD()} // redraw only the dropdown, so other controls keep working
document.addEventListener('click',e=>{if(S.bo&&!e.target.closest('.bdd'))bClose()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&S.bo)bClose()});
document.addEventListener('change',e=>{const g=e.target;if(g.dataset.k){S[g.dataset.k]=g.value;grid()}});

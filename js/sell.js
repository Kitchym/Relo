/* Sell tab: post an item */
function sellForm(){const f=S.f;return `<h2>${t('sellT')}</h2><div class="form"><label class="drop" for="file" tabindex="0">${f.photo?`<img src="${f.photo}" alt="">`:t('photo')}</label><input id="file" type="file" accept="image/*" hidden>
<label>${t('title')}<input data-f="title" value="${esc(f.title||'')}"></label>
<div class="two"><label>${t('price')}<input data-f="price" type="number" min="1" inputmode="numeric" value="${esc(f.price||'')}"></label><label>${t('cat')}<select data-f="cat">${opt(CATS,f.cat,c=>t(c))}</select></label></div>
<div class="two"><label>${t('size')}${CATSZ[f.cat]?`<select data-f="size">${opt(sizesFor(f.cat),f.size,v=>szLab(CATSZ[f.cat]+':'+v))}</select>`:`<input value="${t('onesz')}" disabled>`}</label><label>${t('cond')}<select data-f="cond">${opt(CONDS,f.cond,c=>t('c_'+c))}</select></label></div>
<label>${t('brand')}<input data-f="brand" list="brands" autocomplete="off" value="${esc(f.brand||'')}"></label>${brandList()}<div class="two"><label>${t('gender')}<select data-f="g">${opt(GEND,f.g,x=>t('g_'+x))}</select></label><label>${t('color')}<select data-f="clr">${opt(CLRS,f.clr,x=>t('k_'+x))}</select></label></div><label>${t('loc')}<input data-f="loc" value="${esc(f.loc||'')}"></label>${f.err?`<div class="er" role="alert">${t('err')}</div>`:''}<button class="btn" data-a="post">${t('pub')}</button></div>`}
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(!el||el.dataset.a!=='post')return;
const f=S.f;if(!(f.title||'').trim()||!(+f.price>0)){f.err=1;render();return}
items.unshift({id:++nid,en:f.title.trim(),th:f.title.trim(),brand:(f.brand||'').trim()||'—',g:f.g,clr:f.clr,cat:f.cat,size:f.size,cond:f.cond,price:Math.round(+f.price),col:nid,sel:'you',rt:5,sl:0,loc:f.loc||'Bangkok',de:'',dt:'',photo:f.photo});
S.f=DF();S.v='browse';S.q='';MSK.forEach(k=>S[k]=[]);S.min='';S.max=''; // clear filters so the new item shows
render();toast(t('done'));dbPost(items[0])});
document.addEventListener('input',e=>{const g=e.target;if(!g.dataset.f)return;S.f[g.dataset.f]=g.value;
// a new category may use a different size system: switch to that system's usual size and redraw the form
if(g.dataset.f==='cat'){const f=S.f;if(!sizesFor(f.cat).includes(f.size))f.size=SZDEF[CATSZ[f.cat]]||'';render()}});
document.addEventListener('change',e=>{const g=e.target;if(g.id==='file'&&g.files[0]){const r=new FileReader();r.onload=()=>{S.f.photo=r.result;render()};r.readAsDataURL(g.files[0])}});

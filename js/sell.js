/* Sell tab: post an item */
function sellForm(){const f=S.f;return `<h2>${f.edit?ed('editT'):t('sellT')}</h2><div class="form">${photoPicker(f.photos||[])}
<label>${t('title')}<input data-f="title" value="${esc(f.title||'')}"></label>
<div class="two"><label>${t('price')}<input data-f="price" type="number" min="1" inputmode="numeric" value="${esc(f.price||'')}"><span class="lblrow">${lockBtn('prcsug',mz('prc'),mz('prcT'))}</span></label><label>${t('cat')}<select data-f="cat">${opt(CATS,f.cat,c=>t(c))}</select></label></div>
<div class="two"><label>${t('size')}${CATSZ[f.cat]?`<select data-f="size">${opt(sizesFor(f.cat),f.size,v=>valLab(f.cat,v))}</select>`:`<input value="${t('onesz')}" disabled>`}</label><label>${t('cond')}<select data-f="cond">${opt(CONDS,f.cond,c=>t('c_'+c))}</select></label></div>
${brandBox(f)}<div class="two"><label>${t('gender')}<select data-f="g">${opt(GEND,f.g,x=>t('g_'+x))}</select></label><label>${t('color')}<select data-f="clr">${opt(CLRS,f.clr,x=>t('k_'+x))}</select></label></div>${descFields(f)}${psPick(f)}${typeof SV_CHECK!=='undefined'&&!SV_CHECK&&!svProv()?`<label>📍 ${sv('shipFrom')}<input data-f="loc" value="${esc(f.loc||'')}" placeholder="Bangkok"></label>`:`<div class="sub">📍 ${sv('shipFrom')} <b>${esc(f.loc||'')}</b></div>`}${f.err?`<div class="er" role="alert">${t('err')}</div>`:''}<button class="btn" data-a="post"${f.busy?' disabled':''}>${f.edit?ed('save'):t('pub')}</button>${f.edit?`<button class="btn o" data-a="edcancel">${ed('cancel')}</button>`:''}</div>`}
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(!el||el.dataset.a!=='post')return;
if(!svOk()){render();return}
const f=S.f;if(!(f.title||'').trim()||!(+f.price>0)){f.err=1;render();return}
if(matTot(f.mat)>100){toast(mt('over'));const t=document.getElementById('mattot');if(t)t.scrollIntoView({block:'center'});return}
f.err=0;if(!brReady(f)){render();const i=$('#brot');if(i){i.scrollIntoView({block:'center'});i.focus()}toast(br('ask'));return}
if(f.edit){f.err=0;editSave();return}
items.unshift({id:++nid,en:f.title.trim(),th:f.title.trim(),brand:(f.brand||'').trim()||'—',g:f.g,clr:f.clr,cat:f.cat,size:f.size,cond:f.cond,price:Math.round(+f.price),col:nid,sel:'you',ps:psOf(f),loc:f.loc||'Bangkok',de:txtOf(f).desc,dt:txtOf(f).desc,meas:txtOf(f).meas,mz:txtOf(f).mz,mat:txtOf(f).mat,flaws:txtOf(f).flaws,photos:f.photos||[]});
S.f=DF();S.v=MODE()==='sell'?'mine':'browse';S.mt='sale';S.q='';MSK.forEach(k=>S[k]=[]);S.min='';S.max=''; // clear filters so the new item shows
render();const nb=items[0].brand;toast(BR.length&&nb!=='—'&&!brFind(nb)?br('sent').replace('{b}',nb):t('done'));dbPost(items[0])});
document.addEventListener('input',e=>{const g=e.target;if(!g.dataset.f)return;S.f[g.dataset.f]=g.value;
// a new category may use a different size system: switch to that system's usual size and redraw the form
if(g.dataset.f==='cat'){const f=S.f;if(!sizesFor(f.cat).includes(f.size))f.size=SZDEF[CATSZ[f.cat]]||'';render()}});
/* ---------- Photos: up to 8; the first is the cover ---------- */
const PHMAX=8;
function photoPicker(ps){const add=`<input id="file" type="file" accept="image/*" multiple hidden>`;
if(!ps.length)return `<label class="drop" for="file" tabindex="0">📷 ${t('photo')}</label>${add}`;
return `<div class="phgrid">${ps.map((p,k)=>`<div class="phth${k?'':' cov'}"><img src="${p}" alt="" data-a="phcov" data-id="${k}">${k?'':`<span class="phcover">${t('cover')}</span>`}<button type="button" class="phx" data-a="phrm" data-id="${k}" aria-label="${t('rm')}">×</button></div>`).join('')}${ps.length<PHMAX?`<label class="phadd" for="file" tabindex="0" aria-label="${t('photo')}">+<small>${ps.length}/${PHMAX}</small></label>`:''}</div>${add}<div class="sub">${t('phHint')}</div>`}
// shrink a photo to at most 1280px (phone photos are huge) and turn it into a JPEG
function shrink(file){return new Promise(res=>{const r=new FileReader();r.onerror=()=>res(null);r.onload=()=>{const im=new Image();im.onerror=()=>res(null);
im.onload=()=>{const s=Math.min(1,1280/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);
c.getContext('2d').drawImage(im,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',.82))};im.src=r.result};r.readAsDataURL(file)})}
document.addEventListener('change',async e=>{const g=e.target;if(g.id!=='file'||!g.files.length)return;
const ps=S.f.photos=S.f.photos||[],room=PHMAX-ps.length,files=[...g.files].slice(0,room);if(g.files.length>room)toast(t('phMax'));
const out=await Promise.all(files.map(shrink));out.forEach(d=>{if(d)ps.push(d)});render();
if(out.includes(null))toast(t('phBad'))}); // e.g. iPhone HEIC photos on a computer
document.addEventListener('click',e=>{const el=e.target.closest('[data-a=phrm],[data-a=phcov]');if(!el)return;const ps=S.f.photos||[],k=+el.dataset.id;
if(el.dataset.a==='phrm')ps.splice(k,1);else if(k>0)ps.unshift(ps.splice(k,1)[0]); // tap a photo: make it the cover
render()});

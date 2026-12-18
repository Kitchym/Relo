/* Sizes: each clothing type uses its own size system.
   An item stores its size as plain text ('M', '30', '42'). The size filter uses a key 'type:size'
   ('shorts:S', 'pants:30', 'shoes:42'), so "S for shorts" and "S for tops" are separate picks. */

// The size systems
const SZG={
  alpha:['XS','S','M','L','XL','XXL','Free'],                                        // letter sizes (+ free size)
  waist:['24','25','26','27','28','29','30','31','32','33','34','36','38','40'],    // pants: waist in inches
  eu:['35','36','37','38','39','40','41','42','43','44','45','46']};                  // shoes: EU sizes
// Which size system each clothing type uses (bags have no size)
const CATSZ={tops:'alpha',outerwear:'alpha',dresses:'alpha',shorts:'alpha',skirts:'alpha',pants:'waist',shoes:'eu',bottoms:'alpha',bags:''};
// Default size when a seller picks a category
const SZDEF={alpha:'M',waist:'30',eu:'40'};

const sizesFor=cat=>SZG[CATSZ[cat]]||[];
// How a size value is shown for a type: M, 30", EU 42, Free size
const valLab=(cat,v)=>v==='Free'?t('free'):CATSZ[cat]==='waist'?v+'"':CATSZ[cat]==='eu'?'EU '+v:v;
// How a filter key is shown: "Shorts S", "Pants 30""
const szLab=k=>{const [c,v]=k.split(':');return t(c)+' '+valLab(c,v)};
// How an item's size is shown on cards and the item page
const isz=i=>CATSZ[i.cat]===''?t('onesz'):i.size?valLab(i.cat,i.size):'';
// Clothing types that have sizes (all of them except bags)
const SZCATS=()=>CATS.filter(c=>CATSZ[c]);

// Older saved searches stored sizes without a type ('M', 'alpha:M', '42'): turn each into keys for every matching type
function szKeysOf(k){const [a,b]=String(k).includes(':')?k.split(':'):['',k];if(CATS.includes(a))return [k];
const g=SZG[a]&&SZG[a].includes(b)?a:['alpha','eu','waist'].find(g=>SZG[g].includes(b));
return g?SZCATS().filter(c=>CATSZ[c]===g).map(c=>c+':'+b):[]}

// Does an item pass the size filter?
// Picked sizes apply per clothing type. A type with no picked size still shows if its category chip was picked
// (e.g. Tops + Shoes chips with "Tops M" picked shows M tops and all shoes).
function szPass(sel,i,cats){if(!sel.length)return true;if(sel.includes(i.cat+':'+i.size))return true;
return !sel.some(s=>s.startsWith(i.cat+':'))&&cats.includes(i.cat)}

// The size dropdown's panel: first a list of clothing types, then the sizes of the chosen type (S.szt)
S.szt=null;
function szPanel(sc,sel,pool){const types=(sc==='b'&&S.cat.length?S.cat:CATS).filter(c=>CATSZ[c]);
if(!types.length)return `<div class="sub" style="padding:8px">${t('onesz')}</div>`;
const ty=types.includes(S.szt)?S.szt:types.length===1?types[0]:null;
if(!ty)return `<div class="ghead">${t('sztype')}</div>`+types.map(c=>{const n=sel.filter(s=>s.startsWith(c+':')).length;
  return `<button type="button" class="bopt" data-a="szt" data-id="${c}"><span>${t(c)}</span>${n?`<span class="badge">${n}</span>`:''}<span class="sub" style="margin-left:auto">${t('sg_'+CATSZ[c])} ›</span></button>`}).join('');
return (types.length>1?`<button type="button" class="bopt sback" data-a="szt" data-id="">‹ ${t(ty)}</button>`:`<div class="ghead">${t(ty)}</div>`)
+`<div class="sub" style="padding:0 4px 4px">${t('sg_'+CATSZ[ty])}</div>`
+sizesFor(ty).map(v=>{const k=ty+':'+v,on=sel.includes(k);return `<button type="button" class="bopt" data-a="mstog" data-id="${esc(k)}" role="menuitemcheckbox" aria-checked="${on}"><span class="ck">${on?'✓':''}</span><span>${esc(valLab(ty,v))}</span><span class="sub" style="margin-left:auto">${pool.filter(i=>i.cat===ty&&i.size===v).length}</span></button>`}).join('')}

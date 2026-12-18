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

/* ---------- The "Category & size" filter ----------
   Its state is two lists on Browse (S.cat, S.size) and on the Saved tab (S.sf.cat, S.sf.size):
   - cat:  the categories picked ("Pants")
   - size: sizes picked inside those categories ("pants:30")
   A picked category with no picked sizes means "all sizes" of it. Picking a size also picks its category. */

// Does an item pass the size part? (the category part is checked with S.cat)
function szPass(sel,i){const p=i.cat+':';return !sel.some(s=>s.startsWith(p))||sel.includes(p+i.size)}

// Button text: "Pants 30"/32", Shorts" — or "Category & size: 3" when 3 or more categories are picked
const szParts=st=>st.cat.map(c=>{const z=st.size.filter(s=>s.startsWith(c+':')).map(s=>valLab(c,s.split(':')[1]));return t(c)+(z.length?' '+z.join('/'):'')});
function szLabel(sc){const parts=szParts(msState(sc));
return !parts.length?t('anycs'):parts.length<=2?parts.join(', '):t('catsz')+': '+parts.length}

// Tick / untick a whole category (unticking also drops its sizes)
function szCat(st,c){const k=st.cat.indexOf(c);if(k<0)st.cat.push(c);else{st.cat.splice(k,1);st.size=st.size.filter(s=>!s.startsWith(c+':'))}}
// "All sizes" row: pick the category with no size limits (or untick it if that's already the case)
function szAll(st,c){const has=st.size.some(s=>s.startsWith(c+':'));if(st.cat.includes(c)&&!has)szCat(st,c);else{if(!st.cat.includes(c))st.cat.push(c);st.size=st.size.filter(s=>!s.startsWith(c+':'))}}
// Tick / untick one size; ticking also picks its category
function szTog(st,k){const i=st.size.indexOf(k),c=k.split(':')[0];if(i<0){st.size.push(k);if(!st.cat.includes(c))st.cat.push(c)}else st.size.splice(i,1)}

// The dropdown's panel: step 1 lists categories (tick = whole category, › = choose its sizes); step 2 (S.szt) lists one category's sizes
S.szt=null;
function szPanel(sc,pool){const st=msState(sc),ty=S.szt;
const row=(on,a,id,label,extra)=>`<button type="button" class="bopt" data-a="${a}" data-id="${id}" role="menuitemcheckbox" aria-checked="${on}"><span class="ck">${on?'✓':''}</span><span>${label}</span>${extra}</button>`;
const num=n=>`<span class="sub" style="margin-left:auto">${n}</span>`;
if(!ty)return `<div class="ghead">${t('sztype')}</div>`+CATS.map(c=>{const n=st.size.filter(s=>s.startsWith(c+':')).length;
  return `<div class="szrow">${row(st.cat.includes(c),'szcat',c,esc(t(c)),(n?`<span class="badge">${n}</span>`:'')+num(pool.filter(i=>i.cat===c).length))}${CATSZ[c]?`<button type="button" class="szgo" data-a="szt" data-id="${c}" aria-label="${t('size')}: ${esc(t(c))}">${t('sg_'+CATSZ[c])} ›</button>`:''}</div>`}).join('');
const pre=ty+':',all=st.cat.includes(ty)&&!st.size.some(s=>s.startsWith(pre));
return `<button type="button" class="bopt sback" data-a="szt" data-id="">‹ ${esc(t(ty))}</button>`
+row(all,'szall',ty,t('allsz'),num(pool.filter(i=>i.cat===ty).length))
+`<div class="ghead">${t('sg_'+CATSZ[ty])}</div>`
+sizesFor(ty).map(v=>row(st.size.includes(pre+v),'mstog',esc(pre+v),esc(valLab(ty,v)),num(pool.filter(i=>i.cat===ty&&i.size===v).length))).join('')}

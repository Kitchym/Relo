/* Sizes: each clothing type uses its own size system.
   An item stores its size as plain text ('M', '30', '42'). The size filter uses a key 'type:size'
   ('shorts:S', 'pants:30', 'shoes:42'), so "S for shorts" and "S for tops" are separate picks. */

// The size systems
const SZG={
  alpha:['XS','S','M','L','XL','XXL','Free'],                                        // letter sizes (+ free size)
  waist:['24','25','26','27','28','29','30','31','32','33','34','36','38','40'],    // pants: waist in inches
  eu:['35','36','37','38','39','40','41','42','43','44','45','46'],                  // shoes: EU sizes
  kid:['0-3m','3-6m','6-12m','12-18m','18-24m','2Y','3Y','4Y','5Y','6Y','7Y','8Y','9-10Y','11-12Y','13-14Y'], // kids' clothes: by age
  keu:['18','19','20','21','22','23','24','25','26','27','28','29','30','31','32','33','34']}; // kids' shoes: EU sizes
// Which size system each clothing type uses (bags have no size)
const CATSZ={tops:'alpha',outerwear:'alpha',dresses:'alpha',shorts:'alpha',skirts:'alpha',pants:'waist',shoes:'eu',bottoms:'alpha',bags:''};
// Default size when a seller picks a category
const SZDEF={alpha:'M',waist:'30',eu:'40',kid:'4Y',keu:'28'};
// Kids (gender 'k') use age sizes for all clothes and kids' EU sizes for shoes
const szSys=(cat,g)=>g==='k'&&CATSZ[cat]?(cat==='shoes'?'keu':'kid'):CATSZ[cat];
// Rough child height for each age size, shown as a hint when picking a size
const KIDH={'0-3m':'50–62','3-6m':'62–68','6-12m':'68–80','12-18m':'80–86','18-24m':'86–92','2Y':'92','3Y':'98','4Y':'104','5Y':'110','6Y':'116','7Y':'122','8Y':'128','9-10Y':'134–140','11-12Y':'146–152','13-14Y':'158–164'};
const isKid=v=>SZG.kid.includes(v);
// '4Y' → '4 yrs' / '4 ปี', '0-3m' → '0–3 mths' / '0–3 เดือน'
const kidLab=v=>{const m=/^([\d-]+)([mY])$/.exec(v);if(!m)return v;const n=m[1].replace('-','–');return n+' '+(m[2]==='m'?(L==='th'?'เดือน':'mths'):(L==='th'?'ปี':'yrs'))};
const cmU=()=>L==='th'?'ซม.':'cm';
const kidHint=v=>isKid(v)?' · '+KIDH[v]+' '+cmU():''

const sizesFor=(cat,g)=>SZG[szSys(cat,g)]||[];
// How a size value is shown for a type: M, 30", EU 42, Free size
const valLab=(cat,v)=>isKid(v)?kidLab(v):v==='Free'?t('free'):CATSZ[cat]==='waist'?v+'"':CATSZ[cat]==='eu'?'EU '+v:v;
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
// adults' and kids' sizes; if the Gender filter picks only Kids (or no Kids) show just that group
const gs=st.g||[],kd=!gs.length||gs.includes('k'),ad=!gs.length||gs.some(g=>g!=='k');
const sz=v=>row(st.size.includes(pre+v),'mstog',esc(pre+v),esc(valLab(ty,v))+(isKid(v)?`<span class="sub"> ${KIDH[v]} ${cmU()}</span>`:''),num(pool.filter(i=>i.cat===ty&&i.size===v).length));
return `<button type="button" class="bopt sback" data-a="szt" data-id="">‹ ${esc(t(ty))}</button>`
+row(all,'szall',ty,t('allsz'),num(pool.filter(i=>i.cat===ty).length))
+(ad?`<div class="ghead">${t('sg_'+CATSZ[ty])}</div>`+sizesFor(ty).map(sz).join(''):'')+(kd?`<div class="ghead">${t('sg_'+szSys(ty,'k'))}</div>`+sizesFor(ty,'k').map(sz).join(''):'')}

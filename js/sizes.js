/* Sizes: each category uses its own size system.
   An item stores its size as plain text ('M', '30', '42'); filters use a key 'group:size' ('alpha:M', 'waist:30', 'eu:42')
   so that waist 40 and shoe 40 are not mixed up. */

// The size systems, in the order they appear in the size filter
const SZG={
  alpha:['XS','S','M','L','XL','XXL','Free'],                                        // letter sizes (+ free size)
  waist:['24','25','26','27','28','29','30','31','32','33','34','36','38','40'],    // pants: waist in inches
  eu:['35','36','37','38','39','40','41','42','43','44','45','46']};                  // shoes: EU sizes
// Which size system each category uses (bags have no size)
const CATSZ={tops:'alpha',outerwear:'alpha',dresses:'alpha',shorts:'alpha',skirts:'alpha',pants:'waist',shoes:'eu',bottoms:'alpha',bags:''};
// Default size when a seller picks a category
const SZDEF={alpha:'M',waist:'30',eu:'40'};

const sizesFor=cat=>SZG[CATSZ[cat]]||[];
// Key for a size value on its own (old saved searches); prefers letters, then shoes, then waist
const szKeyOf=v=>{if(String(v).includes(':'))return v;const g=['alpha','eu','waist'].find(g=>SZG[g].includes(v));return g?g+':'+v:''};
// Key for an item's size, using its category's system first
const szKey=i=>{if(!i.size)return '';const g=CATSZ[i.cat];return g&&SZG[g].includes(i.size)?g+':'+i.size:szKeyOf(i.size)};
// How a size key is shown: M, 30", EU 42, Free size
const szLab=k=>{const [g,v]=k.split(':');return v==='Free'?t('free'):g==='waist'?v+'"':g==='eu'?'EU '+v:v};
// How an item's size is shown on cards and the item page
const isz=i=>{const k=szKey(i);return k?szLab(k):CATSZ[i.cat]===''?t('onesz'):i.size||''};
// Size systems to offer in the size filter: those of the picked categories, or all of them
const szGroups=cats=>Object.keys(SZG).filter(g=>(cats.length?cats:CATS).some(c=>CATSZ[c]===g));

// Does an item pass the size filter?
// Picked sizes only apply to items of the same size system. Items of a system with no picked size
// still show if their category was picked (e.g. Tops + Shoes with size M shows M tops and all shoes).
function szPass(sel,i,cats){if(!sel.length)return true;const k=szKey(i);if(k&&sel.includes(k))return true;
const g=k?k.split(':')[0]:'';return !sel.some(s=>s.split(':')[0]===g)&&cats.includes(i.cat)}

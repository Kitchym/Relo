/* Multi-select dropdown used by the filters on the Browse and Saved tabs.
   Each filter keeps an array of picked values; an empty array means "any". */

// Text matching ignores case, spaces and punctuation: "levis" finds Levi’s, "drmartens" finds Dr. Martens
// (the database does the same in brand_key)
const bnorm=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ø/g,'o').replace(/[^a-z0-9\u0E00-\u0E7F]/g,'');

// The filters: where the options come from, how each is labelled, the "any" text, and the filter's name.
// The key (g, brand, clr, size, cond) is also the item field it filters on, unless the filter has its own val().
// groups(sc) splits the options under headings (sizes are grouped by size system).
const MF={
  g:{opts:()=>GEND,lab:x=>t('g_'+x),any:'anyg',name:'gender'},
  brand:{opts:()=>brOpts(),groups:sc=>brGroups(sc),found:1,lab:x=>x,any:'anyb',name:'brand',search:1},
  clr:{opts:()=>CLRS,lab:x=>t('k_'+x),any:'anycl',name:'color',dot:1},
  // "Category & size": one dropdown for both (see sizes.js); it uses st.cat and st.size together
  size:{lab:szLab,any:'anycs',name:'catsz',drill:1,label:sc=>szLabel(sc),
    active:sc=>msState(sc).cat.length+msState(sc).size.length,clear:sc=>{const st=msState(sc);st.cat=[];st.size=[]}},
  cond:{opts:()=>CONDS,lab:x=>t('c_'+x),any:'anyc',name:'cond'}};

// Turn anything stored by older versions (a single value, '' or 'all', 'bottoms', sizes without a group) into an array
const msNorm=(k,x)=>{const a=Array.isArray(x)?[...x]:!x||x==='all'?[]:k==='brand'?brands().filter(b=>bnorm(b).includes(bnorm(x))):[x];
return k==='cat'?a.flatMap(c=>c==='bottoms'?['pants','shorts','skirts']:[c]):k==='size'?a.flatMap(szKeysOf):a};

// Which set of filters a dropdown belongs to: 'b' = Browse (S), 's' = Saved tab (S.sf)
const msState=sc=>sc==='s'?S.sf:S;
S.dd=null;S.bq=''; // open dropdown ('b:brand', 's:size', …) and the text typed in its search box

const msLabel=(k,sel)=>{const f=MF[k];return !sel.length?t(f.any):sel.length<=2?sel.map(f.lab).join(', '):t(f.name)+': '+sel.length};
function msOpts(sc,k){const f=MF[k],sel=msState(sc)[k],q=bnorm(S.bq),pool=sc==='s'?items.filter(i=>inSel(i.id)):items.filter(i=>!i.sold&&!S.blk.has(i.sellerId));
if(f.drill)return szPanel(sc,pool);
const val=f.val||(i=>i[k]),cnt=new Map();pool.forEach(i=>cnt.set(val(i),(cnt.get(val(i))||0)+1));
const rows=vals=>vals.filter(v=>!q||f.found||bnorm(f.lab(v)).includes(q)).map(v=>{const on=sel.includes(v);return `<button type="button" class="bopt" data-a="mstog" data-id="${esc(v)}" role="menuitemcheckbox" aria-checked="${on}"><span class="ck">${on?'✓':''}</span>${f.dot?`${swatch(v)}`:''}<span>${esc(f.lab(v))}</span><span class="sub" style="margin-left:auto">${cnt.get(v)||0}</span></button>`}).join('');
const gs=f.groups&&f.groups(sc),html=gs?gs.map(g=>{const r=rows(g.opts);return r?`<div class="ghead">${esc(g.h)}</div>${r}`:''}).join(''):rows(f.opts());
return (html||`<div class="sub" style="padding:8px">${t('nores')}</div>`)+(k==='brand'&&!q&&!gs&&BR.length?`<div class="sub" style="padding:6px 4px">${br('hint').replace('{n}',BR.length.toLocaleString())}</div>`:'')}
function msDD(sc,k){const f=MF[k],sel=msState(sc)[k],id=sc+':'+k,open=S.dd===id,on=f.active?f.active(sc):sel.length;
return `<div class="bdd" data-dd="${id}"><button type="button" class="bbtn${on?' on':''}" data-a="msopen" data-id="${id}" aria-haspopup="true" aria-expanded="${open}" aria-label="${t(f.name)}">${esc(f.label?f.label(sc):msLabel(k,sel))} ▾</button>${open?`<div class="bpanel" role="menu">${f.search?`<input class="pi" id="bq" type="search" placeholder="${t('bsearch')}" value="${esc(S.bq)}" autocomplete="off" aria-label="${t('bsearch')}">`:''}<div id="blist">${msOpts(sc,k)}</div>${on?`<button type="button" class="chip" data-a="msclr">${t('msclr')}</button>`:''}</div>`:''}</div>`}

// Keep an open panel inside the screen (dropdowns near the right edge open leftwards)
// keep the open menu inside the screen (8px from each edge)
function msFix(){const p=$('.bpanel');if(!p)return;const r=p.getBoundingClientRect();let d=0;if(r.right>innerWidth-8)d=innerWidth-8-r.right;if(r.left+d<8)d=8-r.left;if(d)p.style.left=d+'px'}
// Close the open dropdown, redrawing only it, so other controls keep working
function msClose(){if(!S.dd)return;const [sc,k]=S.dd.split(':'),d=document.querySelector(`[data-dd="${S.dd}"]`);S.dd=null;S.bq='';if(d)d.outerHTML=msDD(sc,k)}

document.addEventListener('click',e=>{if(S.dd&&!e.target.closest('.bdd'))msClose();
const el=e.target.closest('[data-a]');if(!el)return;const a=el.dataset.a,id=el.dataset.id;
if(a==='msopen'){const was=S.dd===id;S.dd=was?null:id;S.bq='';S.szt=null;render();if(!was){msFix();const q=$('#bq');if(q)q.focus()}}
else if(a==='szt'&&S.dd){S.szt=id||null;const [sc,k]=S.dd.split(':');$('#blist').innerHTML=msOpts(sc,k)} // size: open a clothing type, or go back
else if(a==='mstog'&&S.dd){const [sc,k]=S.dd.split(':');if(k==='size')szTog(msState(sc),id);else{const arr=msState(sc)[k],i=arr.indexOf(id);i<0?arr.push(id):arr.splice(i,1)}
const b=$('#blist'),y=b?b.scrollTop:0,h=b?b.scrollHeight:0;render();msFix();const n=$('#blist');if(n&&y)n.scrollTop=y+n.scrollHeight-h} // stay at the same place in a long list
else if((a==='szcat'||a==='szall')&&S.dd){const sc=S.dd.split(':')[0];(a==='szcat'?szCat:szAll)(msState(sc),id);render();msFix()} // Category & size: whole category / all sizes
else if(a==='msclr'&&S.dd){const [sc,k]=S.dd.split(':'),f=MF[k];if(f.clear)f.clear(sc);else msState(sc)[k]=[];render();msFix()}});
document.addEventListener('input',e=>{if(e.target.id==='bq'&&S.dd){S.bq=e.target.value;const [sc,k]=S.dd.split(':');$('#blist').innerHTML=msOpts(sc,k)}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&S.dd)msClose()});

/* Saved tab: several named lists, sort and filters (kept in this browser) */
const LT={en:{allSaved:'All saved',newList:'New list',listName:'List name',create:'Create',saveTo:'Save to…',fav:'Favourites',rename:'Rename',del:'Delete list',delQ:'Delete this list? Items stay in your other lists.',lEmpty:'This list is empty. Tap the heart on an item to add it.',rec:'Recently saved',old:'Oldest saved',done:'Done',ok:'Save',cancel:'Cancel'},
th:{allSaved:'ทั้งหมด',newList:'ลิสต์ใหม่',listName:'ชื่อลิสต์',create:'สร้าง',saveTo:'บันทึกไปที่…',fav:'รายการโปรด',rename:'เปลี่ยนชื่อ',del:'ลบลิสต์',delQ:'ลบลิสต์นี้ไหม สินค้าในลิสต์อื่นจะยังอยู่',lEmpty:'ลิสต์นี้ยังว่าง กดรูปหัวใจที่สินค้าเพื่อเพิ่ม',rec:'บันทึกล่าสุด',old:'บันทึกเก่าสุด',done:'เสร็จ',ok:'บันทึก',cancel:'ยกเลิก'}};
const lt=k=>LT[L][k];
S.lists=(()=>{try{const x=JSON.parse(localStorage.getItem('relo_lists'));if(Array.isArray(x)&&x.length)return x}catch(e){}return[{id:1,name:'',items:[]}]})();
S.sl='all';S.pk=null;S.led=null;S.sf={cat:[],size:[],cond:[],sort:'rec'};
S.st=(()=>{try{return JSON.parse(localStorage.getItem('relo_st'))||{}}catch(e){return{}}})(); // when each item was first saved
const stamp=id=>{if(!S.st[id])S.st[id]=Date.now()};
function savedItems(){const f=S.sf,base=items.filter(i=>inSel(i.id));
const r=base.filter(i=>any(f.cat,i.cat)&&szPass(f.size,i)&&(!f.cond.length||f.cond.includes(i.cond)));
r.sort(f.sort==='lo'?(a,b)=>a.price-b.price:f.sort==='hi'?(a,b)=>b.price-a.price:f.sort==='old'?(a,b)=>(S.st[a.id]||0)-(S.st[b.id]||0):(a,b)=>(S.st[b.id]||0)-(S.st[a.id]||0));
return{base,r}}
function savedFilters(){const f=S.sf;return `<div class="filters"><select data-sk="sort" aria-label="${t('sort')}">${opt(['rec','old','lo','hi'],f.sort,v=>v==='rec'?lt('rec'):v==='old'?lt('old'):t(v))}</select>${msDD('s','size')}${msDD('s','cond')}<span id="scount" class="sub" style="margin-left:auto">${savedItems().r.length}${t('n')}</span></div>`}
document.addEventListener('change',e=>{const k=e.target.dataset.sk;if(k){S.sf[k]=e.target.value;grid();const c=$('#scount');if(c)c.textContent=savedItems().r.length+t('n')}});
const lname=l=>l.name||lt('fav'),has=id=>items.some(x=>x.id===id),cnt=l=>l.items.filter(has).length,curList=()=>S.lists.find(l=>l.id===S.sl);
const inSel=id=>S.sl==='all'?S.saved.has(id):!!curList()&&curList().items.includes(id);
function saveLists(){S.saved=new Set(S.lists.flatMap(l=>l.items));for(const k in S.st)if(!S.saved.has(+k))delete S.st[k];try{localStorage.setItem('relo_lists',JSON.stringify(S.lists));localStorage.setItem('relo_st',JSON.stringify(S.st))}catch(e){}}
// drop sample items that no longer exist (members' items have ids from 1000 and load later)
S.lists.forEach(l=>{l.items=l.items.filter(id=>id>=1000||items.some(i=>i.id===id))});
S.saved=new Set(S.lists.flatMap(l=>l.items));
function savedHead(){const cur=curList(),e=S.led;
return `<h2>${t('saved')}</h2><div class="chips"><button class="chip${S.sl==='all'?' on':''}" data-a="sl" data-id="all">${lt('allSaved')} (${[...S.saved].filter(has).length})</button>${S.lists.map(l=>`<button class="chip${S.sl===l.id?' on':''}" data-a="sl" data-id="${l.id}">${esc(lname(l))} (${cnt(l)})</button>`).join('')}<button class="chip" data-a="lnew">+ ${lt('newList')}</button></div>
${e?`<div class="acts" style="margin:8px 0 12px"><input id="ln" class="pi" style="flex:1;width:auto" placeholder="${lt('listName')}" maxlength="40" value="${esc(e.v)}" aria-label="${lt('listName')}"><button class="btn" data-a="lsave">${lt('ok')}</button><button class="btn o" data-a="lcancel">${lt('cancel')}</button></div>`
:cur?`<div class="filters"><button class="chip" data-a="lren">✎ ${lt('rename')}</button>${S.lists.length>1?`<button class="chip" data-a="ldel">${lt('del')}</button>`:''}</div>`:''}${savedItems().base.length?savedFilters():''}`}
function picker(){const id=S.pk;return `<div class="ov" data-a="pkbg"><div class="sheet" role="dialog" aria-modal="true" aria-label="${lt('saveTo')}"><div class="in"><h2>${lt('saveTo')}</h2>
${S.lists.map(l=>{const on=l.items.includes(id);return `<button class="seller lrow${on?' on':''}" data-a="pkt" data-id="${l.id}" aria-pressed="${on}"><span class="ck">${on?'✓':''}</span><span style="flex:1"><b>${esc(lname(l))}</b><div class="sub">${cnt(l)}${t('n')}</div></span></button>`}).join('')}
<div class="acts"><input id="nl" class="pi" style="flex:1;width:auto" placeholder="${lt('newList')}" maxlength="40" aria-label="${lt('newList')}"><button class="btn o" data-a="pknew">${lt('create')}</button></div><button class="btn" data-a="pkdone">${lt('done')}</button></div></div></div>`}
function pkNew(){const v=$('#nl').value.trim();if(!v)return;stamp(S.pk);S.lists.push({id:Date.now(),name:v,items:[S.pk]});saveLists();render()}
function lSave(){const v=$('#ln').value.trim();if(!v)return;if(S.led.m==='new'){const l={id:Date.now(),name:v,items:[]};S.lists.push(l);S.sl=l.id}else curList().name=v;S.led=null;saveLists();render()}
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(!el)return;const a=el.dataset.a,id=el.dataset.id;
if(a==='pkbg'){if(e.target===el){S.pk=null;render()}}
else if(a==='pkdone'){S.pk=null;render()}
else if(a==='pkt'){const l=S.lists.find(x=>x.id===+id),k=l.items.indexOf(S.pk);if(k<0){stamp(S.pk);l.items.push(S.pk)}else l.items.splice(k,1);saveLists();render()}
else if(a==='sclear'){S.sf={cat:[],size:[],cond:[],sort:S.sf.sort};render()}
else if(a==='pknew')pkNew();
else if(a==='sl'){S.sl=id==='all'?'all':+id;S.led=null;render()}
else if(a==='lnew'){S.led={m:'new',v:''};render();$('#ln').focus()}
else if(a==='lren'){S.led={m:'ren',v:lname(curList())};render();$('#ln').focus()}
else if(a==='lsave')lSave();
else if(a==='lcancel'){S.led=null;render()}
else if(a==='ldel'){if(confirm(lt('delQ'))){S.lists=S.lists.filter(l=>l.id!==S.sl);S.sl='all';saveLists();render()}}});
document.addEventListener('keydown',e=>{if(e.key!=='Enter')return;if(e.target.id==='nl')pkNew();else if(e.target.id==='ln')lSave()});
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(el&&el.dataset.a==='save'){S.pk=+el.dataset.id;render()}});

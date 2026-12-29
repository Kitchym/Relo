/* Brands: the list from the database, the brand box on the sell form (pick one, "Other" or no brand),
   and the team's page for checking brands that sellers typed. Needs upgrade-brands.sql. */
const BRT={en:{noneYet:'No {b} items for sale right now. Check back soon.',ph:'Search brands, e.g. Nike',other:'Other: type the brand',otherQ:'Other: use “{q}”',none:'No brand or not sure',otherPh:'Type the brand name',note:'This brand isn\'t on our list yet. The SaiMai team will check it. Your item goes up straight away.',noteOk:'That\'s on our list: {b}',back:'Pick from the list',mean:'Did you mean',
ask:'That brand isn\'t on our list. Check the spelling, then post again.',sent:'Posted. We\'ll check the brand “{b}”.',hint:'Type to search all {n} brands',
q:'Brands to check',qs:'New brands sellers typed',qn:'{n} to check',qNone:'Nothing to check. New brands show up here.',by:'Typed by {s} · {d}',l1:'1 listing',lN:'{n} listings',view:'View listing',look:'Search Google',name:'Correct name',ok:'Add brand',no:'Not a brand',noQ:'Reject “{b}”? The item stays up, but the brand isn\'t added to the list.',okd:'Added: {b}',nod:'Rejected',sim:'Already on the list?',how:'If the brand is already on the list but misspelled here, tap the right one, then Add brand. The spelling is fixed on the listing too.'},
th:{noneYet:'ตอนนี้ยังไม่มีสินค้า {b} ลองกลับมาดูใหม่เร็ว ๆ นี้',ph:'ค้นหาแบรนด์ เช่น Nike',other:'อื่น ๆ: พิมพ์ชื่อแบรนด์',otherQ:'อื่น ๆ: ใช้ “{q}”',none:'ไม่มีแบรนด์หรือไม่แน่ใจ',otherPh:'พิมพ์ชื่อแบรนด์',note:'แบรนด์นี้ยังไม่อยู่ในรายการ ทีม SaiMai จะตรวจสอบให้ สินค้าของคุณขึ้นขายได้ทันที',noteOk:'มีในรายการแล้ว: {b}',back:'เลือกจากรายการ',mean:'หมายถึงแบรนด์นี้ไหม',
ask:'แบรนด์นี้ไม่อยู่ในรายการ ตรวจตัวสะกดแล้วกดลงขายอีกครั้ง',sent:'ลงขายแล้ว เราจะตรวจสอบแบรนด์ “{b}”',hint:'พิมพ์เพื่อค้นหาจากทั้งหมด {n} แบรนด์',
q:'แบรนด์รอตรวจ',qs:'แบรนด์ใหม่ที่ผู้ขายพิมพ์มา',qn:'รอตรวจ {n}',qNone:'ไม่มีแบรนด์รอตรวจ แบรนด์ใหม่จะแสดงที่นี่',by:'พิมพ์โดย {s} · {d}',l1:'1 รายการ',lN:'{n} รายการ',view:'ดูสินค้า',look:'ค้นหาใน Google',name:'ชื่อที่ถูกต้อง',ok:'เพิ่มแบรนด์',no:'ไม่ใช่แบรนด์',noQ:'ไม่รับ “{b}”? สินค้ายังขายได้ แต่แบรนด์จะไม่ถูกเพิ่มในรายการ',okd:'เพิ่มแล้ว: {b}',nod:'ไม่รับแล้ว',sim:'มีในรายการแล้วหรือไม่',how:'หากแบรนด์มีอยู่แล้วแต่สะกดผิด ให้แตะแบรนด์ที่ถูกต้อง แล้วกดเพิ่มแบรนด์ ชื่อในสินค้าจะถูกแก้ให้ด้วย'}};
const br=k=>BRT[L][k];
let BR=[],BRX=new Map(); // [{name,keys}] and spelling -> name; empty until loaded
async function brLoad(){if(!sb)return;const all=[];
for(let k=0;;k+=1000){const r=await sb.from('brands').select('name,key,keys').order('name').range(k,k+999);if(r.error)return;all.push(...r.data);if(r.data.length<1000)break}
BR=all;BRX=new Map();all.forEach(b=>b.keys.forEach(x=>{if(!BRX.has(x))BRX.set(x,b.name)}));all.forEach(b=>BRX.set(b.key,b.name))}
const brFind=s=>BRX.get(bnorm(s))||'';
// brands to choose from: the list once it's loaded, else whatever the items have
const brAll=()=>BR.length?BR:[...new Set(items.map(i=>i.brand).filter(b=>b!=='—'))].map(name=>({name,keys:[bnorm(name)]}));
const brCount=()=>{const m=new Map();items.forEach(i=>{if(!i.sold)m.set(i.brand,(m.get(i.brand)||0)+1)});return m};
// how many letters differ (stops counting above 2)
function brDist(a,b){if(Math.abs(a.length-b.length)>2)return 9;let p=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){const c=[i];for(let j=1;j<=b.length;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c}return p[b.length]}
// search: names that start with the text, then names that contain it, then near misspellings
function brSearch(q,max){const k=bnorm(q);if(!k)return [];const n=brCount(),out=[];
brAll().forEach(b=>{let s=9;b.keys.forEach(x=>{s=Math.min(s,x===k?0:x.startsWith(k)?1:k.length>1&&x.includes(k)?2:9)});if(s<9)out.push([s,-(n.get(b.name)||0),b.name])});
if(!out.length&&k.length>3)brAll().forEach(b=>{const d=Math.min(...b.keys.map(x=>brDist(k,x)));if(d<=(k.length>5?2:1))out.push([d+3,0,b.name])});
return out.sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2].localeCompare(b[2])).slice(0,max).map(x=>x[2])}
const brTop=max=>{const n=brCount(),ok=new Set(brAll().map(b=>b.name));return [...n].filter(([b])=>ok.has(b)).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,max).map(x=>x[0])};
// the search box at the top also finds other spellings ("levis", "ไนกี้")
const brHit=q=>{const k=bnorm(q);if(k.length<2)return new Set();return new Set(BR.filter(b=>b.keys.some(x=>x.includes(k))).map(b=>b.name))};

/* ---------- Browse filter ---------- */
// Browse, nothing typed: every brand A-Z (even with no items).
// Saved tab: only brands that have items. Typing always searches the whole list.
function brGroups(sc){if(sc!=='b'||!BR.length||bnorm(S.bq))return null;const m=new Map();
BR.forEach(b=>{const c=b.key[0].toUpperCase(),h=/[A-Z]/.test(c)?c:/[0-9]/.test(c)?'0-9':'ก-ฮ';if(!m.has(h))m.set(h,[]);m.get(h).push(b)});
const rank=h=>h==='0-9'?1:h==='ก-ฮ'?2:0;
return [...m].sort((a,b)=>rank(a[0])-rank(b[0])||(a[0]<b[0]?-1:1)).map(([h,l])=>({h,opts:l.sort((a,b)=>a.key<b.key?-1:1).map(b=>b.name)}))}
// no results because the picked or searched brand has nothing for sale
function brEmpty(){const f=S.brand.length?S.brand:[brFind(S.q)].filter(Boolean),n=brCount();return f.length&&f.every(b=>!n.get(b))?br('noneYet').replace('{b}',()=>f.length>3?f.slice(0,3).join(', ')+'…':f.join(', ')):''}
const brOpts=()=>bnorm(S.bq)?brSearch(S.bq,Infinity):[...new Set([...(S.dd&&S.dd[0]==='s'?S.sf.brand||[]:S.brand),...brTop(200)])];

/* ---------- sell form ---------- */
S.brOpen=false;
const brNote=v=>{const f=brFind(v);return !BR.length||!bnorm(v)?'':f?br('noteOk').replace('{b}',f):br('note')};
const brMean=v=>{if(!BR.length||!bnorm(v)||brFind(v))return '';const m=brSearch(v,3);return m.length?`<div class="brmean"><span class="sub">${br('mean')}</span>${m.map(b=>`<button type="button" class="chip" data-a="brpick" data-id="${esc(b)}">${esc(b)}</button>`).join('')}</div>`:''};
const brOther=v=>`<div class="sub">${esc(brNote(v))}</div>${brMean(v)}`;
function brRows(){const v=S.f.brand||'',q=bnorm(v),m=q?brSearch(v,8):brTop(8),row=(b,l,c='')=>`<button type="button" class="bopt${c}" data-a="brpick" data-id="${esc(b)}">${l}</button>`;
return `${m.map(b=>row(b,`<span>${esc(b)}</span>`)).join('')}${!q&&BR.length?`<div class="sub" style="padding:4px">${br('hint').replace('{n}',BR.length.toLocaleString())}</div>`:''}
<button type="button" class="bopt broth" data-a="brother">+ ${esc(q&&!brFind(v)?br('otherQ').replace('{q}',v.trim()):br('other'))}</button><button type="button" class="bopt broth" data-a="brnone">${br('none')}</button>`}
function brandBox(f){if(f.other)return `<div class="brbox"><label>${t('brand')}<input id="brot" data-f="brand" maxlength="40" autocomplete="off" placeholder="${br('otherPh')}" value="${esc(f.brand||'')}"></label><div id="brinfo">${brOther(f.brand||'')}</div><button type="button" class="lnk brback" data-a="brlist">‹ ${br('back')}</button></div>`;
return `<div class="brbox"><label>${t('brand')}<input id="brin" data-f="brand" maxlength="40" autocomplete="off" role="combobox" aria-expanded="${S.brOpen}" aria-controls="brsug" placeholder="${br('ph')}" value="${esc(f.brand||'')}"></label><div id="brsug" class="brsug"${S.brOpen?'':' hidden'}>${S.brOpen?brRows():''}</div></div>`}
function brPanel(on){S.brOpen=on;const p=$('#brsug'),i=$('#brin');if(!p)return;p.hidden=!on;p.innerHTML=on?brRows():'';if(i)i.setAttribute('aria-expanded',on)}
// before posting: use the list's spelling; a name that isn't on the list has to be confirmed as "Other" once
function brReady(f){const v=(f.brand||'').trim();if(!v)return true;const b=brFind(v);if(b){f.brand=b;f.other=false;return true}
if(f.other||!BR.length)return true;f.other=true;S.brOpen=false;return false}
document.addEventListener('focusin',e=>{if(e.target.id==='brin')brPanel(true)});
document.addEventListener('input',e=>{if(e.target.id==='brin'){S.f.brand=e.target.value;brPanel(true)}else if(e.target.id==='brot'){S.f.brand=e.target.value;$('#brinfo').innerHTML=brOther(e.target.value)}});
document.addEventListener('keydown',e=>{if(e.target.id!=='brin')return;if(e.key==='Escape')brPanel(false);else if(e.key==='Enter'){e.preventDefault();const b=document.querySelector('#brsug [data-a=brpick]');if(b)b.click()}});
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]'),a=el&&el.dataset.a;
if(a==='brpick'&&el.closest('.brq')){$('#brn'+el.closest('.brq').dataset.r).value=el.dataset.id;return}
if(a==='brpick'){S.f.brand=el.dataset.id;S.f.other=false;S.brOpen=false;render()}
else if(a==='brother'){S.f.other=true;S.brOpen=false;render();const i=$('#brot');if(i)i.focus()}
else if(a==='brnone'){S.f.brand='';S.f.other=false;S.brOpen=false;render()}
else if(a==='brlist'){S.f.other=false;S.f.brand='';render();const i=$('#brin');if(i)i.focus()}
else if(e.target.id==='brin'){if(!S.brOpen)brPanel(true)}
else if(S.brOpen&&!e.target.closest('.brbox'))brPanel(false)});

/* ---------- the team's page: Account > Brands to check ---------- */
S.tm={is:false,list:[]};
async function tmLoad(){if(!sb||!S.u){S.tm={is:false,list:[]};return}const uid=S.u.id,r=await sb.rpc('is_team');if(!S.u||S.u.id!==uid)return;
if(r.error||!r.data){S.tm={is:false,list:[]};return}const [l,p]=await Promise.all([sb.rpc('brand_queue'),sb.rpc('problem_queue')]);if(!S.u||S.u.id!==uid)return;S.tm={is:true,list:l.error?[]:l.data||[],probs:p.error?[]:p.data||[]}; // probs: problems.js
await pfLoad([...S.tm.list.map(x=>x.seller),...S.tm.probs.flatMap(x=>[x.buyer,x.seller])].filter(Boolean));if(S.v==='account'&&(!S.as||S.as==='team'||S.as==='probs')&&!pageHTML()&&!/INPUT|TEXTAREA/.test((document.activeElement||{}).tagName))render()}
const tmRow=()=>S.tm.is?mrow('acgo','team','✅',br('q'),br('qs'),S.tm.list.length?`<span class="badge">${br('qn').replace('{n}',S.tm.list.length)}</span>`:'')+pmRow():'';
function teamHTML(){const l=S.tm.list;return `${acBack()}<h2 style="margin-top:12px">${br('q')}${l.length?` (${l.length})`:''}</h2>${l.length?`<div class="sub" style="margin-bottom:10px">${br('how')}</div>${l.map(x=>{const i=items.find(y=>y.db===x.listing),sim=brSearch(x.name,4);
return `<div class="cobox brq" data-r="${x.id}"><div class="rvh">${i?`<span class="lth">${pic(i)}</span>`:''}<span class="lin"><b>${esc(x.name)}</b><span class="sub">${esc(br('by').replace('{s}',S.names[x.seller]||pg('member')).replace('{d}',ordDate(x.created_at)))} · ${x.times===1?br('l1'):br('lN').replace('{n}',x.times)}</span></span></div>
<div class="shopacts">${i?`<button class="chip" data-a="open" data-id="${i.id}">${br('view')}</button>`:''}<a class="chip" target="_blank" rel="noopener noreferrer" href="https://www.google.com/search?q=${encodeURIComponent(x.name+' clothing brand')}">${br('look')} ↗</a></div>
${sim.length?`<div class="brmean"><span class="sub">${br('sim')}</span>${sim.map(b=>`<button class="chip" data-a="brpick" data-id="${esc(b)}">${esc(b)}</button>`).join('')}</div>`:''}
<label class="brlab">${br('name')}<input class="pi" id="brn${x.id}" maxlength="40" value="${esc(x.name)}"></label>
<div class="acts"><button class="btn" data-a="brok" data-id="${x.id}">${br('ok')}</button><button class="btn o" data-a="brno" data-id="${x.id}">${br('no')}</button></div></div>`}).join('')}`:`<div class="empty">${br('qNone')}</div>`}`}
document.addEventListener('click',async e=>{const el=e.target.closest('[data-a]');if(!el)return;const a=el.dataset.a;
if(a==='acgo'&&el.dataset.id==='team'){tmLoad();return}if(a!=='brok'&&a!=='brno'||el.disabled)return;
const id=+el.dataset.id,x=S.tm.list.find(y=>y.id===id),ok=a==='brok';if(!x||!ok&&!confirm(br('noQ').replace('{b}',x.name)))return;el.disabled=true;
const r=await sb.rpc('brand_review',{rid:id,ok,final:$('#brn'+id).value.trim()});if(r.error){el.disabled=false;toast(r.error.message);if(/already checked/i.test(r.error.message))tmLoad();return}
S.tm.list=S.tm.list.filter(y=>y!==x);if(ok){const k=bnorm(x.name);items.forEach(i=>{if(i.db&&bnorm(i.brand)===k){i.brand=r.data;if(i.raw)i.raw.brand=r.data}});await brLoad()}render();toast(ok?br('okd').replace('{b}',r.data):br('nod'))});

/* Seller setup: before you can list items, SaiMai needs your real name, phone, ship-from address and proof of ID.
   - Private table 'sellers' + private photo bucket 'ids' (upgrade-sellers.sql). Only you and SaiMai's owner can see them;
     shoppers see the province and, once approved, a "Verified seller" badge.
   - The address fields are shared with addr.js (the form lives in S.af while you type). */
const SV_WAIT=false; // true = sellers must be approved before listing (change can_sell() in the SQL too)
const SV={en:{setup:'Set up your shop',why:'Before you sell, we need to know who you are and where your parcels ship from.',step:'Step {n} of 2',s1:'Your details',s2:'Proof of ID',
lname:'Full name (same as on your ID)',from:'Where do you ship from?',noFrom:'No ship-from address yet',addFrom:'Add your ship-from address',fromLock:'From your seller details. Buyers only see the province.',fromSub:'Couriers collect or return parcels here. Buyers only see your province.',next:'Next: proof of ID',save:'Save changes',
idP:'Photo of your ID',idPs:'All corners showing, text easy to read, not expired. For a passport, use the photo page. You can cover religion and blood type.',idT:'Type of ID',pickT:'Choose your ID',t_thai_id:'Thai ID card',t_passport:'Passport',t_driver:'Driver\'s licence',t_other:'Other government ID',idN:'ID number',n_thai_id:'13 digits',n_passport:'e.g. AA1234567',n_driver:'Licence number',n_other:'Number on the ID',anyId:'Any official government ID works, from any country.',badT:'Choose which ID you\'re using.',badN:'Check the ID number.',badN13:'That Thai ID number isn\'t right. Check the 13 digits.',self:'Selfie holding your ID',selfs:'Your face and the ID both clearly visible.',tap:'📷 Tap to add photo',redo:'Change photo',
ok:'I agree that SaiMai may use these details and photos to check who I am and to handle my orders.',priv:'🔒 Only you and the SaiMai team can see this. It is never shown to buyers.',send:'Send and start selling',sendW:'Send for review',sending:'Sending…',
bad1:'Fill in your name, phone (9–10 digits), postcode, subdistrict and address.',bad2:'Add both photos first.',bad3:'Tick the box to agree first.',done:'All set! You can list your first item.',doneW:'Sent. We\'ll check it soon.',saved:'Seller details saved',
row:'Seller details',rowNone:'Needed before you can sell',st_pending:'Being checked',st_approved:'Verified',st_rejected:'Needs fixing',
i_pending:'We\'re checking your ID. You can list items while you wait.',iw_pending:'We\'re checking your ID. You can list items once it\'s approved.',i_approved:'You\'re verified. Buyers see a Verified badge on your items.',i_rejected:'We couldn\'t confirm your ID, so you can\'t list new items yet. Send new photos to try again.',
shipFrom:'Ships from',chg:'Change details',newId:'Send new ID photos',start:'Set up now',banner:'Finish setting up to start selling',needSql:'Seller setup needs a database update: run upgrade-sellers.sql in Supabase.',needSetup:'Finish your seller setup before listing items.',wm:'For SaiMai seller check only',retry:'Try again',member:'New seller'},
th:{setup:'ตั้งค่าร้านของคุณ',why:'ก่อนเริ่มขาย เราต้องรู้ว่าคุณเป็นใคร และส่งพัสดุจากที่ไหน',step:'ขั้นที่ {n} จาก 2',s1:'ข้อมูลของคุณ',s2:'ยืนยันตัวตน',
lname:'ชื่อ-นามสกุล (ตรงกับบัตร)',from:'คุณส่งของจากที่ไหน?',noFrom:'ยังไม่มีที่อยู่ส่งของ',addFrom:'เพิ่มที่อยู่ส่งของ',fromLock:'จากข้อมูลผู้ขายของคุณ ผู้ซื้อเห็นแค่จังหวัด',fromSub:'ที่อยู่สำหรับรับหรือตีคืนพัสดุ ผู้ซื้อเห็นแค่จังหวัด',next:'ถัดไป: ยืนยันตัวตน',save:'บันทึกการแก้ไข',
idP:'รูปบัตรของคุณ',idPs:'เห็นครบทุกมุม อ่านตัวหนังสือชัด และยังไม่หมดอายุ ถ้าใช้พาสปอร์ตให้ถ่ายหน้าที่มีรูป ปิดศาสนาและหมู่เลือดได้',idT:'ประเภทบัตร',pickT:'เลือกบัตรของคุณ',t_thai_id:'บัตรประชาชน',t_passport:'พาสปอร์ต',t_driver:'ใบขับขี่',t_other:'บัตรราชการอื่น ๆ',idN:'เลขบัตร',n_thai_id:'13 หลัก',n_passport:'เช่น AA1234567',n_driver:'เลขที่ใบขับขี่',n_other:'เลขบนบัตร',anyId:'ใช้บัตรที่ออกโดยรัฐบาลได้ทุกแบบ จากทุกประเทศ',badT:'เลือกประเภทบัตรก่อน',badN:'ตรวจสอบเลขบัตรอีกครั้ง',badN13:'เลขบัตรประชาชนไม่ถูกต้อง ตรวจสอบ 13 หลักอีกครั้ง',self:'เซลฟี่ถือบัตร',selfs:'เห็นหน้าและบัตรชัดเจน',tap:'📷 แตะเพื่อเพิ่มรูป',redo:'เปลี่ยนรูป',
ok:'ฉันยินยอมให้ SaiMai ใช้ข้อมูลและรูปเหล่านี้เพื่อยืนยันตัวตนและจัดการคำสั่งซื้อของฉัน',priv:'🔒 มีแค่คุณและทีม SaiMai ที่เห็นข้อมูลนี้ ไม่แสดงให้ผู้ซื้อเห็น',send:'ส่งข้อมูลและเริ่มขาย',sendW:'ส่งให้ตรวจสอบ',sending:'กำลังส่ง…',
bad1:'กรอกชื่อ เบอร์โทร (9–10 หลัก) รหัสไปรษณีย์ ตำบล และที่อยู่ให้ครบ',bad2:'เพิ่มรูปให้ครบทั้งสองรูปก่อน',bad3:'ติ๊กช่องยินยอมก่อน',done:'เรียบร้อย! ลงขายชิ้นแรกได้เลย',doneW:'ส่งแล้ว เราจะตรวจสอบเร็ว ๆ นี้',saved:'บันทึกข้อมูลผู้ขายแล้ว',
row:'ข้อมูลผู้ขาย',rowNone:'ต้องกรอกก่อนเริ่มขาย',st_pending:'กำลังตรวจสอบ',st_approved:'ยืนยันแล้ว',st_rejected:'ต้องแก้ไข',
i_pending:'เรากำลังตรวจสอบบัตรของคุณ ระหว่างนี้ลงขายได้เลย',iw_pending:'เรากำลังตรวจสอบบัตรของคุณ ลงขายได้เมื่อผ่านแล้ว',i_approved:'คุณยืนยันตัวตนแล้ว ผู้ซื้อจะเห็นป้ายยืนยันบนสินค้าของคุณ',i_rejected:'เรายืนยันบัตรของคุณไม่ได้ จึงยังลงขายชิ้นใหม่ไม่ได้ ส่งรูปใหม่เพื่อลองอีกครั้ง',
shipFrom:'ส่งจาก',chg:'แก้ไขข้อมูล',newId:'ส่งรูปบัตรใหม่',start:'ตั้งค่าเลย',banner:'ตั้งค่าให้เสร็จเพื่อเริ่มขาย',needSql:'ต้องอัปเดตฐานข้อมูลก่อน: รัน upgrade-sellers.sql ใน Supabase',needSetup:'ตั้งค่าผู้ขายให้เสร็จก่อนลงขาย',wm:'ใช้ยืนยันผู้ขาย SaiMai เท่านั้น',retry:'ลองอีกครั้ง',member:'ผู้ขายใหม่'}};
const sv=k=>SV[L][k];
// row: undefined = not loaded, null = not set up yet. f = the form while you fill it in
S.sv={uid:null,row:undefined,err:'',f:null};
const svMiss=e=>/relation|does not exist|schema cache|find the function|bucket not found|PGRST20/i.test(e.message+' '+(e.code||''))?sv('needSql'):e.message;
// The seller check can be switched off while testing: Supabase > Table Editor > app_settings > seller_check (false = off).
// Until that table exists the check stays on.
let SV_CHECK=true;
if(sb)sb.from('app_settings').select('value').eq('key','seller_check').maybeSingle().then(r=>{if(r.data&&r.data.value===false){SV_CHECK=false;const go=()=>{if(S.u)render()};document.readyState==='loading'?document.addEventListener('DOMContentLoaded',go):go()}},()=>{});
const svOk=()=>!!(S.u&&!SV_CHECK)||!!(S.u&&S.sv.uid===S.u.id&&S.sv.row&&(S.sv.row.status==='approved'||(!SV_WAIT&&S.sv.row.status==='pending')));
async function svLoad(quiet){if(!sb||!S.u)return;const uid=S.u.id;if(!quiet)S.sv={uid,row:undefined,err:"",f:null};
let r;try{r=await sb.from('sellers').select('*').eq('id',uid).maybeSingle()}catch(e){r={error:e}}
if(!S.u||S.u.id!==uid||(quiet&&(r.error||S.sv.f||!S.sv.row||r.data&&r.data.status===S.sv.row.status)))return;if(r.error)S.sv.err=svMiss(r.error);else S.sv.row=r.data||null;
if(['sell','dash','account'].includes(S.v))render()}
const svNeed=()=>{if(S.u&&S.sv.uid!==S.u.id)svLoad()};
const svWait=()=>S.sv.err?`<div class="empty">${esc(S.sv.err)}<br><br><button class="btn o" data-a="svretry">${sv('retry')}</button></div>`:`<div class="empty">…</div>`;
const svProv=()=>{const r=S.sv.row;return !r?'':L==='en'&&r.area_en?r.area_en.split(', ').pop():r.province};
const svChip=()=>{const r=S.sv.row;return r?`<span class="stc sv-${r.status}">${r.status==='approved'?'✓ ':''}${sv('st_'+r.status)}</span>`:''};

/* ---------- the form: step 1 details + address, step 2 ID photos ---------- */
function svStart(step){const r=S.sv.row,a=r||(S.ads&&S.ads[0])||null;adNew(a);S.af.id=null;S.af.seller=1;
if(r)S.af.name=r.legal_name;
S.sv.f={step:step||1,type:r&&r.id_type||'',num:r&&r.id_number||'',id:'',self:'',ok:false,busy:false}}
const SV_IDS=['thai_id','passport','driver','other'];
const svNum=v=>(v||'').replace(/[๐-๙]/g,d=>d.charCodeAt(0)-0xE50).toUpperCase().replace(/[^A-Z0-9]/g,'');
// what's wrong with the typed ID ('' = fine). Thai ID numbers end in a check digit, so typos are caught;
// this does not prove the ID is real, a person still has to look at it.
function svIdBad(f){const n=svNum(f.num);if(!f.type)return sv('badT');if(f.type!=='thai_id')return n.length>=4&&n.length<=20?'':sv('badN');
if(!/^\d{13}$/.test(n))return sv('badN13');let s=0;for(let k=0;k<12;k++)s+=+n[k]*(13-k);return (11-s%11)%10===+n[12]?'':sv('badN13')}
const svMask=n=>n?'•••• '+n.slice(-(n.length>7?4:2)):'';
// name or status changed: the ID has to be checked again
const svNeedId=()=>{const r=S.sv.row;return !r||r.status==='rejected'||!r.id_number||S.af.name.trim()!==r.legal_name};
function svFormHTML(){if(!S.sv.f||!S.af||!S.af.seller){if(!S.sv.row&&S.ads===null&&!S.adErr){adLoad();return `<div class="empty">…</div>`}svStart()}
const f=S.sv.f,r=S.sv.row,s2=f.step===2;if(!s2)setTimeout(adMapInit);
const head=`${s2||r?`<button class="btn o" data-a="svback">${t('back')}</button>`:''}<h2 style="margin-top:12px">${r?sv('row'):'🏷️ '+sv('setup')}</h2>${r?'':`<div class="sub">${sv('why')}</div>`}
<div class="svstep"><span class="on"></span><span class="${s2?'on':''}"></span></div><div class="sub">${sv('step').replace('{n}',f.step)} · <b>${sv(s2?'s2':'s1')}</b></div>`;
if(!s2)return `${head}<div class="form" style="margin-top:12px">${adName(sv('lname'))}${adPhone()}<div><b>${sv('from')}</b><div class="sub">${sv('fromSub')}</div></div>${adArea()}
<div class="sub">${sv('priv')}</div><button class="btn" data-a="svnext">${sv('next')}</button>${r?`<button class="btn o" data-a="svsave">${sv('save')}</button>`:''}</div>`;
const shot=(k,ti,su)=>`<div><b>${sv(ti)}</b><div class="sub" style="margin-bottom:6px">${sv(su)}</div><label class="drop svshot" for="sv-${k}" tabindex="0">${f[k]?`<img src="${f[k]}" alt="${sv(ti)}"><span class="chip">${sv('redo')}</span>`:sv('tap')}</label><input id="sv-${k}" data-sv="${k}" type="file" accept="image/*" hidden></div>`;
return `${head}<div class="form" style="margin-top:12px"><div class="sub">${sv('anyId')}</div><label>${sv('idT')}<select data-svt><option value="">${sv('pickT')}</option>${opt(SV_IDS,f.type,x=>sv('t_'+x))}</select></label>
<label>${sv("idN")}<input data-svn autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="24"${f.type==='thai_id'?' inputmode="numeric"':''} placeholder="${sv("n_"+(f.type||"other"))}" value="${esc(f.num)}"></label>
${shot('id','idP','idPs')}${shot('self','self','selfs')}
<label class="chk"><input type="checkbox" data-svok${f.ok?' checked':''}> <span>${sv('ok')} ${lgLink('privacy')}</span></label><div class="sub">${sv('priv')}</div>
<button class="btn" data-a="svsend"${f.busy?' disabled':''}>${f.busy?sv('sending'):SV_WAIT?sv('sendW'):sv('send')}</button></div>`}

/* ---------- sell form: the ship-from address from Seller details, shown locked ---------- */
const shipFromBox=()=>{const r=S.sv.row;return `<div class="lockf"><span class="lbl">📍 ${sv('shipFrom')}</span><div class="lockbox" aria-readonly="true"><span>${r?adText(r):`<i>${sv('noFrom')}</i>`}</span><span aria-hidden="true">🔒</span></div>
<div class="sub">${r?sv('fromLock'):''} <button type="button" class="lnk" data-a="acgo" data-id="seller">${r?sv('chg'):sv('addFrom')} ›</button></div></div>`};

/* ---------- Shop > Seller details ---------- */
function svHTML(){svNeed();if(S.sv.row===undefined)return acBack()+svWait();if(!S.sv.row||S.sv.f)return (S.sv.row?'':acBack())+svFormHTML();
const r=S.sv.row,st=r.status;
return `${acBack()}<h2 style="margin-top:12px">${sv('row')} ${svChip()}</h2><div class="svnote ${st}">${sv(SV_WAIT&&st==='pending'?'iw_pending':'i_'+st)}${st==='rejected'&&r.note?`<br><b>${esc(r.note)}</b>`:''}</div>
<div class="adcard"><div class="lin"><b>${esc(r.legal_name)} · ${esc(r.phone)}</b><span class="sub">${sv('shipFrom')}: ${adText(r)}</span>${r.id_type?`<span class="sub">${sv('t_'+r.id_type)} ${esc(svMask(r.id_number))}</span>`:''}</div>
<div class="myacts"><button class="chip" data-a="svedit" data-id="1">${sv('chg')}</button><button class="chip" data-a="svedit" data-id="2">${sv('newId')}</button></div></div>
<div class="sub" style="margin-top:10px">${sv('priv')}</div>`}
const svRow=()=>{svNeed();const r=S.sv.row;return mrow('acgo','seller','🪪',sv('row'),r?`${sv('shipFrom')} ${esc(svProv())}`:sv('rowNone'),r?svChip():'')};
// Dashboard: a card until you're set up (or if something needs fixing)
const svCard=()=>{svNeed();const r=S.sv.row;if(r===undefined)return S.sv.err?`<div class="svnote rejected">${esc(S.sv.err)}</div>`:'';if(svOk())return '';
return `<div class="svcard"><b>${r?sv('row')+' · '+sv('st_'+r.status):sv('banner')}</b><div class="sub">${r?sv(r.status==='pending'?'iw_pending':'i_rejected'):sv('why')}</div><button class="btn" data-a="${r?'acgo':'nav'}" data-id="${r?'seller':'sell'}">${r?sv('row'):sv('start')}</button></div>`};

/* ---------- the gate: the whole Selling side (Dashboard, Listings, + Sell) opens the seller setup until you're registered ---------- */
// null = allowed in; otherwise the page to show instead (loading / the setup form / your details if rejected or waiting)
const svGate=()=>{if(!S.u||svOk())return null;svNeed();if(S.sv.row===undefined)return svWait();if(!S.sv.row)return svFormHTML();return svHTML()};
const dashHTML0=dashHTML,mineHTML0=mineHTML;
dashHTML=function(){return svGate()||dashHTML0()};
mineHTML=function(){return svGate()||mineHTML0()};
const sellForm0=sellForm;
sellForm=function(){if(!S.u)return acctHTML();svNeed();if(!SV_CHECK){S.f.loc=svProv()||S.f.loc||'';return sellForm0()}if(S.sv.row===undefined)return svWait();if(!S.sv.row)return svFormHTML();if(!svOk())return svHTML();
S.f.loc=svProv();return sellForm0()};

/* ---------- Verified badge on items ---------- */
S.vs={}; // seller id -> true / false, null = asking
function verTag(i){if(!i.db)return '';const id=i.sellerId;
if(!(id in S.vs)&&sb){S.vs[id]=null;sb.rpc('seller_verified',{uid:id}).then(r=>{S.vs[id]=!r.error&&!!r.data;document.querySelectorAll('[data-vs]').forEach(e=>{if(e.dataset.vs===id)e.textContent=S.vs[id]?'✓ '+t('ver'):sv('member')})})}
return `<span data-vs="${esc(id)}">${S.vs[id]?'✓ '+t('ver'):S.vs[id]===false?sv('member'):''}</span>`}

/* ---------- photos and sending ---------- */
// shrink to 1600px and stamp what the photo is for, so a leaked copy is useless elsewhere
function svShrink(file){return new Promise(res=>{const r=new FileReader();r.onerror=()=>res(null);r.onload=()=>{const im=new Image();im.onerror=()=>res(null);
im.onload=()=>{const s=Math.min(1,1600/Math.max(im.width,im.height)),c=document.createElement('canvas'),w=c.width=Math.round(im.width*s),h=c.height=Math.round(im.height*s),x=c.getContext('2d');x.drawImage(im,0,0,w,h);
const fs=Math.max(12,Math.round(w/26));x.font=`600 ${fs}px sans-serif`;x.textAlign='center';x.lineWidth=Math.max(1,fs/14);x.strokeStyle='rgba(0,0,0,.35)';x.fillStyle='rgba(255,255,255,.45)';
x.translate(w/2,h/2);x.rotate(-.35);[-.3,0,.3].forEach(k=>{x.strokeText(sv('wm'),0,h*k);x.fillText(sv('wm'),0,h*k)});
res(c.toDataURL('image/jpeg',.85))};im.src=r.result};r.readAsDataURL(file)})}
async function svUp(data,kind){const path=`${S.u.id}/${kind}-${Date.now()}.jpg`,blob=await (await fetch(data)).blob(),r=await sb.storage.from('ids').upload(path,blob,{contentType:'image/jpeg'});if(r.error)throw r.error;return path}
async function svSend(withId){const f=S.sv.f,uid=S.u.id,old=S.sv.row,a=adRow();if(!a){f.step=1;render();toast(sv('bad1'));return}
if(withId){const bad=svIdBad(f);if(bad){toast(bad);return}if(!f.id||!f.self){toast(sv('bad2'));return}if(!f.ok){toast(sv('bad3'));return}}
if(f.busy)return;f.busy=true;render();const up=[];
try{let id_photo=old&&old.id_photo,selfie=old&&old.selfie;
if(withId){id_photo=await svUp(f.id,'id');up.push(id_photo);selfie=await svUp(f.self,'selfie');up.push(selfie)}
const {name,is_default,...rest}=a,r=await sb.rpc('seller_submit',{p:{...rest,legal_name:name,id_photo,selfie,id_type:withId?f.type:old.id_type,id_number:withId?svNum(f.num):old.id_number,consent:true}});if(r.error)throw r.error;
if(withId&&old)sb.storage.from('ids').remove([old.id_photo,old.selfie]).then(()=>{},()=>{}); // the replaced photos
if(!S.u||S.u.id!==uid)return;
S.sv.row=Array.isArray(r.data)?r.data[0]:r.data;S.sv.f=null;S.af=null;if(old){S.v='account';S.as='seller'}render();scrollTo(0,0);toast(!withId?sv('saved'):SV_WAIT||old?sv('doneW'):sv('done'))}
catch(e){if(up.length)sb.storage.from('ids').remove(up).then(()=>{},()=>{});f.busy=false;render();toast(svMiss(e))}}

/* ---------- events ---------- */
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(!el||!S.u)return;const a=el.dataset.a,f=S.sv.f;
if(a==='svretry'){svLoad();render()}
else if(a==='svedit'){svStart(+el.dataset.id);render();scrollTo(0,0)}
else if(a==='svback'){if(f.step===2&&(!S.sv.row||svNeedId()))f.step=1;else{S.sv.f=null;S.af=null}render();scrollTo(0,0)}
else if(a==='svnext'){if(!adRow()){toast(sv('bad1'));return}f.step=2;render();scrollTo(0,0)}
else if(a==='svsave'){if(!adRow()){toast(sv('bad1'));return}if(svNeedId()){f.step=2;render();scrollTo(0,0)}else svSend(false)}
else if(a==='svsend')svSend(true)});
document.addEventListener('change',async e=>{const k=e.target.dataset.sv,f=S.sv.f;if(!k||!f||!e.target.files[0])return;const d=await svShrink(e.target.files[0]);if(!d){toast(t('phBad'));return}f[k]=d;if(S.sv.f===f)render()});
document.addEventListener('input',e=>{const f=S.sv.f;if(f&&'svt' in e.target.dataset){if(f.type)f.num="";f.type=e.target.value;render();const i=$('[data-svn]');if(i)i.focus();return}if(f&&'svn' in e.target.dataset){f.num=e.target.value;return}
if('svok' in e.target.dataset&&S.sv.f)S.sv.f.ok=e.target.checked});
// leaving the edit screens drops them; logging out forgets everything (capture: before the page is redrawn)
document.addEventListener('click',e=>{const n=e.target.closest('[data-a]');if(!n)return;const a=n.dataset.a;
if(a==='logout')S.sv={uid:null,row:undefined,err:'',f:null};
else if(S.sv.row&&(a==='nav'||a==='acgo'||a==='mode')){S.sv.f=null;if(S.af&&S.af.seller)S.af=null;if(S.sv.row.status!=="approved")svLoad(true)}},true); // also checks if you've been approved meanwhile

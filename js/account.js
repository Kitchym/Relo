/* Account area (logged in): profile, My listings, My offers, Saved, Basket, Settings.
   Profile details live in the profiles table (name, bio, loc, avatar); needs upgrade-account.sql. */
const AC={en:{noName:'No username yet',since:'Member since',edit:'Edit profile',myOff:'My offers',myOffN:'{n} offers you made',myOffNone:'You haven\'t made any offers yet.',browse:'Browse items',savedN:'{n} saved items',bkN:'{n} items',settings:'Settings',setSub:'Language, notifications, email, password',
chPhoto:'Change photo',rmPhoto:'Remove',bio:'About you',bioPh:'e.g. Vintage lover, fast shipping, Bangkok pickup',loc:'Location',locPh:'e.g. Bangkok',save:'Save',saved:'Profile saved',needSql:'Profiles need a database update: run upgrade-account.sql in Supabase.',
st_pending:'Waiting',st_countered:'Countered',st_accepted:'Accepted',st_declined:'Declined',
lang:'Language',notif:'Notifications',nOn:'On: you get a pop-up when someone messages you.',nNone:'This browser doesn\'t support notifications.',email:'Email',newMail:'New email',change:'Change',mailSent:'Check your new email and tap the link to confirm.',mailBad:'Enter a valid email.',
pw:'Password',newPw:'New password (at least 6 characters)',pwShort:'Use at least 6 characters.',pwDone:'Password changed',delAcc:'Delete my account',delAccSub:'Removes your profile, listings, photos, offers and chats. This can\'t be undone.',
delQ:'Delete your account for good? Your listings, photos, offers and chats will be deleted. This can\'t be undone.',delDone:'Your account was deleted',delSql:'Deleting accounts needs a database update: run upgrade-account.sql in Supabase.'},
th:{noName:'ยังไม่มีชื่อผู้ใช้',since:'สมาชิกตั้งแต่',edit:'แก้ไขโปรไฟล์',myOff:'ข้อเสนอของฉัน',myOffN:'คุณเสนอราคาไป {n} รายการ',myOffNone:'คุณยังไม่ได้เสนอราคา',browse:'ดูสินค้า',savedN:'บันทึกไว้ {n} ชิ้น',bkN:'{n} ชิ้น',settings:'ตั้งค่า',setSub:'ภาษา การแจ้งเตือน อีเมล รหัสผ่าน',
chPhoto:'เปลี่ยนรูป',rmPhoto:'ลบรูป',bio:'เกี่ยวกับคุณ',bioPh:'เช่น ชอบของวินเทจ ส่งไว นัดรับได้ในกรุงเทพ',loc:'ที่อยู่',locPh:'เช่น กรุงเทพ',save:'บันทึก',saved:'บันทึกโปรไฟล์แล้ว',needSql:'ต้องอัปเดตฐานข้อมูลก่อน: รัน upgrade-account.sql ใน Supabase',
st_pending:'รอตอบ',st_countered:'ต่อราคากลับ',st_accepted:'ตกลงแล้ว',st_declined:'ปฏิเสธ',
lang:'ภาษา',notif:'การแจ้งเตือน',nOn:'เปิดอยู่: คุณจะได้รับแจ้งเตือนเมื่อมีข้อความใหม่',nNone:'เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือน',email:'อีเมล',newMail:'อีเมลใหม่',change:'เปลี่ยน',mailSent:'เช็กอีเมลใหม่ของคุณแล้วกดลิงก์เพื่อยืนยัน',mailBad:'กรอกอีเมลให้ถูกต้อง',
pw:'รหัสผ่าน',newPw:'รหัสผ่านใหม่ (อย่างน้อย 6 ตัว)',pwShort:'ใช้อย่างน้อย 6 ตัว',pwDone:'เปลี่ยนรหัสผ่านแล้ว',delAcc:'ลบบัญชีของฉัน',delAccSub:'ลบโปรไฟล์ รายการสินค้า รูป ข้อเสนอ และแชตทั้งหมด กู้คืนไม่ได้',
delQ:'ลบบัญชีถาวร? รายการสินค้า รูป ข้อเสนอ และแชตทั้งหมดจะถูกลบ และกู้คืนไม่ได้',delDone:'ลบบัญชีแล้ว',delSql:'การลบบัญชีต้องอัปเดตฐานข้อมูลก่อน: รัน upgrade-account.sql ใน Supabase'}};
const ac=k=>AC[L][k];
S.as=null; // account page: null = home, 'edit', 'offers', 'settings'
S.me=null; // your profile row
S.pe=null; // edit-profile form while you type
async function meLoad(){if(!sb||!S.u)return;const uid=S.u.id;S.me={uid,loading:1};
const r=await sb.from('profiles').select('*').eq('id',uid).maybeSingle();if(!S.u||S.u.id!==uid)return;
S.me={...(r.data||{}),uid};if(r.data&&r.data.name&&r.data.name!=='user')S.names[uid]=r.data.name;if(S.v==='account')render()}
const myName=()=>S.names[S.u.id]||'';
const avatar=(src,name,cls='')=>src?`<img class="avt ${cls}" src="${esc(src)}" alt="">`:`<span class="avt ${cls}" aria-hidden="true">${esc((name||'?')[0].toUpperCase())}</span>`;
const acBack=()=>`<button class="btn o" data-a="nav" data-id="account">${t('back')}</button>`;
const myOffers=()=>S.u?S.ib.offers.filter(o=>o.buyer===S.u.id&&o.status!=='chat'):[];
const mrow=(a,id,ic,title,sub,extra='')=>`<button class="mrow" data-a="${a}" data-id="${id}"><span class="mic" aria-hidden="true">${ic}</span><span class="lin"><b>${title}</b><span class="sub">${sub}</span></span>${extra}<span class="mygo" aria-hidden="true">›</span></button>`;

/* ---------- Account home ---------- */
function accountHTML(){if(!S.me||S.me.uid!==S.u.id)meLoad();
if(S.as==='edit')return editHTML();if(S.as==='offers')return myOffersHTML();if(S.as==='orders')return myOrdersHTML();if(S.as==='sales')return salesHTML();if(S.as==='settings')return settingsHTML();
if(S.as==='team'&&S.tm.is)return teamHTML();if(S.as==='probs'&&S.tm.is)return probsHTML();if(S.as==='seller')return svHTML();if(S.as==='addr')return addrListHTML();if(S.as==='addrEdit')return addrFormHTML(); // addr.js
const me=S.me||{},name=myName(),d=myData(),mo=myOffers(),mot=mo.filter(myTurn).length,bk=MAIN().items.length;if(S.ord.list===null)ordLoad();const ol=S.ord.list||[],ow=ol.filter(o=>o.status==='shipped').length;
const since=new Date(S.u.created_at||Date.now()).toLocaleDateString(L==='th'?'th-TH':'en-GB',{month:'long',year:'numeric'});
return `${S.mode==='sell'?`<h2>🏷️ ${md('shop')}</h2><div class="sub" style="margin:-6px 0 10px">${md('shopSub')}</div>`:''}<div class="prof">${avatar(me.avatar,name||S.u.email,'big')}<div class="lin"><b class="pname">${esc(name||ac('noName'))}</b><span class="sub">${esc(S.u.email)}</span>${me.bio?`<span class="pbio">${esc(me.bio)}</span>`:''}<span class="sub">${me.loc?'📍 '+esc(me.loc)+' · ':''}${ac('since')} ${since}</span></div></div>
<button class="btn o" style="width:100%" data-a="acgo" data-id="edit">✎ ${ac('edit')}</button>${name?'':unBox()}
${S.mode==='sell'?`
<div class="mystats"><button data-a="mygo" data-id="sale"><b>${d.sale.length}</b>${my('active')}</button><button data-a="mygo" data-id="sold"><b>${d.sold.length}</b>${my('sold')}</button><button class="${salToShip()?'hot':''}" data-a="acgo" data-id="sales"><b>${salToShip()}</b>${md('toShip')}</button></div>
<div class="acmenu">${mrow('acgo','sales','📦',so('sales'),S.sal.list&&S.sal.list.length?od('ordN').replace('{n}',S.sal.list.length):so('salesSub'),salToShip()?`<span class="badge">${so('salN').replace('{n}',salToShip())}</span>`:'')}
${mrow('mygo','sale','👕',my('myL'),`${d.sale.length} ${my('active')} · ${d.sold.length} ${my('sold')}`)}
${svRow()}
${mrow('shop',S.u.id,'🏪',pg('myShop'),pg('myShopS'))}
${mrow('mygo','off','💬',md('offRecv'),d.off.length?my('offN').replace('{n}',d.off.length):my('noOffY'),d.ans?`<span class="badge">${md('offRecvN').replace('{n}',d.ans)}</span>`:'')}
${tmRow()}${mrow('acgo','settings','⚙️',ac('settings'),ac('setSub'))}
${mrow('mode','buy','🛍️',md('backBuy'),md('backBuySub'),ntBadge(unChatsIn('buy')))}</div>`:`
<div class="mystats"><button data-a="acgo" data-id="orders"><b>${ol.length}</b>${od('orders')}</button><button data-a="nav" data-id="saved"><b>${S.saved.size}</b>${t('saved')}</button><button data-a="nav" data-id="basket"><b>${bk}</b>${bt('basket')}</button></div>
<div class="acmenu">${mrow('acgo','orders','🧾',od('orders'),ol.length?od('ordN').replace('{n}',ol.length):od('ordNone'),ow?`<span class="badge">${od('onWay').replace('{n}',ow)}</span>`:'')}
${mrow('acgo','offers','🏷️',ac('myOff'),mo.length?ac('myOffN').replace('{n}',mo.length):ac('myOffNone'),mot?`<span class="badge">${u('yourTurn')}</span>`:'')}
${mrow('nav','saved','♥',t('saved'),ac('savedN').replace('{n}',S.saved.size))}
${mrow('nav','basket','🛍️',bt('basket'),ac('bkN').replace('{n}',bk))}
${mrow('acgo','addr','📍',ad('addrs'),S.ads&&S.ads.length?ad('addrN').replace('{n}',S.ads.length):ad('addrSub'))}
${tmRow()}${mrow('acgo','settings','⚙️',ac('settings'),ac('setSub'))}
${mrow('mode','sell','🏷️',md('startSell'),md('startSub'),salToShip()?`<span class="badge">${so('salN').replace('{n}',salToShip())}</span>`:'')}</div>`}
<button class="btn o" style="width:100%;margin-top:16px" data-a="logout">${u('logout')}</button>`}

/* ---------- Edit profile ---------- */
function editHTML(){const me=S.me||{},e=S.pe||(S.pe={name:myName(),bio:me.bio||'',loc:me.loc||'',avatar:me.avatar||''});
return `${acBack()}<h2 style="margin-top:12px">${ac('edit')}</h2><div class="form"><div class="avedit">${avatar(e.avatar,e.name||S.u.email,'big')}<label class="btn o" for="avfile" tabindex="0">${ac('chPhoto')}</label><input id="avfile" type="file" accept="image/*" hidden>${e.avatar?`<button class="btn o" data-a="avrm">${ac('rmPhoto')}</button>`:''}</div>
<label>${nmt('uname')}<input data-pe="name" maxlength="20" autocomplete="username" placeholder="${nmt('unHint')}" value="${esc(e.name)}"></label>
<label>${ac('bio')}<textarea data-pe="bio" maxlength="160" rows="3" placeholder="${ac('bioPh')}">${esc(e.bio)}</textarea></label>
<label>${ac('loc')}<input data-pe="loc" maxlength="40" placeholder="${ac('locPh')}" value="${esc(e.loc)}"></label>
<button class="btn" data-a="pesave">${ac('save')}</button></div>`}
// square-crop a photo to 400×400 for the profile picture
function avShrink(file){return new Promise(res=>{const r=new FileReader();r.onerror=()=>res(null);r.onload=()=>{const im=new Image();im.onerror=()=>res(null);
im.onload=()=>{const s=Math.min(im.width,im.height),c=document.createElement('canvas');c.width=c.height=400;c.getContext('2d').drawImage(im,(im.width-s)/2,(im.height-s)/2,s,s,0,0,400,400);res(c.toDataURL('image/jpeg',.85))};im.src=r.result};r.readAsDataURL(file)})}
async function peSave(){const e=S.pe,n=(e.name||'').trim();if(!UN_OK.test(n)){toast(nmt('unBad'));return}
let av=e.avatar;
if(av&&av.startsWith('data:')){const path=`${S.u.id}/avatar-${Date.now()}.jpg`,blob=await (await fetch(av)).blob();
const up=await sb.storage.from('photos').upload(path,blob,{contentType:'image/jpeg'});if(up.error){toast(up.error.message);return}av=sb.storage.from('photos').getPublicUrl(path).data.publicUrl}
const row={id:S.u.id,name:n,bio:(e.bio||'').trim()||null,loc:(e.loc||'').trim()||null,avatar:av||null};
const r=await sb.from('profiles').upsert(row);
if(r.error){const m=r.error.message+' '+(r.error.code||'');toast(/duplicate|unique|23505/i.test(m)?nmt('unTaken'):/column|schema cache|PGRST204/i.test(m)?ac('needSql'):r.error.message);return}
S.me={...S.me,...row,uid:S.u.id};S.names[S.u.id]=n;S.pf[S.u.id]={...(S.pf[S.u.id]||{}),...row};S.pe=null;S.as=null;localStorage.removeItem('relo_pn');render();toast(ac('saved'))}

/* ---------- My offers (as a buyer) ---------- */
const stChip=o=>`<span class="stc st-${o.status}">${ac('st_'+o.status)}</span>`;
function myOffersHTML(){const mo=myOffers().sort((a,b)=>myTurn(b)-myTurn(a)||b.id-a.id);
return `${acBack()}<h2 style="margin-top:12px">${ac('myOff')}</h2>${mo.length?`<div class="mylist">${mo.map(o=>`<button class="seller${S.nt.un[o.id]?' unread':''}" style="text-align:left;width:100%" data-a="mychat" data-id="${o.id}">${inboxThumb(o)}<div style="flex:1;min-width:0"><div class="cname"><b>${esc(o.listings?o.listings.title:'')}</b><span>· ${chatName(o)}</span></div><div class="sub">${esc(offState(o))}</div></div>${myTurn(o)?`<span class="badge">${u('yourTurn')}</span>`:stChip(o)}${ntBadge(S.nt.un[o.id])}</button>`).join('')}</div>`
:`<div class="empty">${ac('myOffNone')}<br><br><button class="btn" data-a="nav" data-id="browse">${ac('browse')}</button></div>`}`}

/* ---------- Settings ---------- */
function settingsHTML(){const np=canNotify()?Notification.permission:'none';
return `${acBack()}<h2 style="margin-top:12px">${ac('settings')}</h2>
<div class="sset"><h3>${ac('lang')}</h3><div class="seg"><button class="${L==='en'?'on':''}" data-a="setlang" data-id="en">English</button><button class="${L==='th'?'on':''}" data-a="setlang" data-id="th">ไทย</button></div></div>
<div class="sset"><h3>${ac('notif')}</h3><div class="sub">${np==='granted'?ac('nOn'):np==='denied'?nt('ntNo'):np==='none'?ac('nNone'):nt('ntHint')}</div>${np==='default'?`<button class="btn o" data-a="ntperm">🔔 ${nt('ntOn')}</button>`:''}</div>
<div class="sset"><h3>${ac('email')}</h3><div class="sub">${esc(S.u.email)}</div><span class="unrow"><input id="newmail" type="email" autocomplete="email" placeholder="${ac('newMail')}"><button class="btn o" data-a="setmail">${ac('change')}</button></span></div>
<div class="sset"><h3>${ac('pw')}</h3><span class="unrow"><input id="newpw" type="password" autocomplete="new-password" placeholder="${ac('newPw')}"><button class="btn o" data-a="setpw">${ac('change')}</button></span></div>
${blkBox()}
<div class="sset danger"><h3>${ac('delAcc')}</h3><div class="sub">${ac('delAccSub')}</div><button class="btn o mydel" data-a="delacc">${ac('delAcc')}</button></div>${lgFoot()}`}
async function delAccount(){if(!confirm(ac('delQ')))return;const uid=S.u.id;
// remove your photos first (the database can't reach the photo storage)
const ls=await sb.storage.from('photos').list(uid,{limit:1000});if(ls.data&&ls.data.length)await sb.storage.from('photos').remove(ls.data.map(f=>uid+'/'+f.name));
const ids=await sb.storage.from('ids').list(uid,{limit:1000});if(ids.data&&ids.data.length)await sb.storage.from('ids').remove(ids.data.map(f=>uid+'/'+f.name)); // proof of ID
const r=await sb.rpc('delete_account');if(r.error){toast(/find the function|does not exist|schema cache|PGRST202/i.test(r.error.message+' '+(r.error.code||''))?ac('delSql'):r.error.message);return}
await sb.auth.signOut();S.u=null;S.as=null;S.me=null;S.ib.offers=[];S.ib.th=null;S.v='browse';loadDb();render();toast(ac('delDone'))}

/* ---------- events ---------- */
// going to Account (bottom tab or Back) opens its home page (capture: before the page is redrawn)
document.addEventListener('click',e=>{const n=e.target.closest('[data-a=nav][data-id=account]');if(n){S.as=null;S.pe=null}},true);
document.addEventListener('click',async e=>{const el=e.target.closest('[data-a]');if(!el||!S.u)return;const a=el.dataset.a,id=el.dataset.id;
if(a==='acgo'){S.as=id;S.pe=null;S.v='account';render();scrollTo(0,0)}
else if(a==='pesave')peSave();
else if(a==='avrm'){S.pe.avatar='';render()}
else if(a==='setlang'){L=id;render()}
else if(a==='ntperm'&&S.as==='settings')setTimeout(render,1500);
else if(a==='setmail'){const v=$('#newmail').value.trim();if(!/^\S+@\S+\.\S+$/.test(v)){toast(ac('mailBad'));return}const r=await sb.auth.updateUser({email:v});toast(r.error?r.error.message:ac('mailSent'))}
else if(a==='setpw'){const i=$('#newpw');if(i.value.length<6){toast(ac('pwShort'));return}const r=await sb.auth.updateUser({password:i.value});i.value='';toast(r.error?r.error.message:ac('pwDone'))}
else if(a==='delacc')delAccount();
else if(a==='logout'){S.as=null;S.me=null;S.pe=null}});
document.addEventListener('input',e=>{const k=e.target.dataset.pe;if(k&&S.pe)S.pe[k]=e.target.value});
document.addEventListener('change',async e=>{if(e.target.id!=='avfile'||!e.target.files[0])return;const d=await avShrink(e.target.files[0]);if(!d){toast(t('phBad'));return}S.pe.avatar=d;render()});

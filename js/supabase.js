/* Supabase: database connection, listings, accounts (login / sign up) */
const SB_URL='https://zpfprqmpixzufzxkrhed.supabase.co',SB_KEY='sb_publishable__3RvrTkxd8tdQuV0i6uz4g_RhUZjf7E'; // publishable key: safe in public code. NEVER put a secret key here.
const sb=window.supabase?window.supabase.createClient(SB_URL,SB_KEY):null;
S.u=null;S.ib={offers:[],th:null,msgs:[],ch:null,co:false};S.au={email:'',pw:'',err:''};
const U={en:{inbox:'Inbox',acct:'Account',email:'Email',pw:'Password',login:'Log in',signup:'Sign up',logout:'Log out',loginFirst:'Log in to make offers and see messages.',noOff:'No offers yet. Use a second account to make an offer on an item you posted.',youOff:'You offered',recv:'Offer received',accept:'Accept',decline:'Decline',typeMsg:'Type a message',send:'Send',noMsg:'No messages yet. Say hi!',own:'This is your own item.',sample:'Sample listing: demo only. Real offers work on items posted by members.',checkMail:'Check your email to confirm, then log in.',noSb:'Could not connect to Supabase.',st_pending:'Pending',st_accepted:'Accepted',st_declined:'Declined',st_countered:'Countered',counter:'Counteroffer',sendCo:'Send counteroffer',coSent:'Counteroffer sent',youCo:'You countered',theyCo:'Seller countered',buyerOff:'buyer offered',dealAt:'Deal at',waitSeller:'Waiting for the seller to reply',waitBuyer:'Waiting for the buyer to reply',yourTurn:'Your turn',needSql:'Offers need a database update: run upgrade-offers.sql in Supabase.',needPh:'Photos need a database update: run upgrade-photos.sql in Supabase.',another:'Offer another price',newOff:'Make a new offer',you:'You',buyer:'Buyer',seller:'Seller',ev_offer:'offered',ev_counter:'countered',ev_accept:'accepted',ev_decline:'declined'},
th:{inbox:'ข้อความ',acct:'บัญชี',email:'อีเมล',pw:'รหัสผ่าน',login:'เข้าสู่ระบบ',signup:'สมัครสมาชิก',logout:'ออกจากระบบ',loginFirst:'เข้าสู่ระบบเพื่อต่อราคาและดูข้อความ',noOff:'ยังไม่มีข้อเสนอ ใช้อีกบัญชีหนึ่งต่อราคาสินค้าที่คุณลงขาย',youOff:'คุณเสนอ',recv:'ได้รับข้อเสนอ',accept:'ตกลง',decline:'ปฏิเสธ',typeMsg:'พิมพ์ข้อความ',send:'ส่ง',noMsg:'ยังไม่มีข้อความ ทักทายเลย',own:'นี่คือสินค้าของคุณ',sample:'สินค้าตัวอย่าง เดโมเท่านั้น ต่อราคาจริงได้กับสินค้าที่สมาชิกลงขาย',checkMail:'ตรวจอีเมลเพื่อยืนยัน แล้วเข้าสู่ระบบ',noSb:'เชื่อมต่อ Supabase ไม่ได้',st_pending:'รอตอบ',st_accepted:'ตกลงแล้ว',st_declined:'ปฏิเสธ',st_countered:'ต่อรอง',counter:'ต่อรองราคา',sendCo:'ส่งราคาต่อรอง',coSent:'ส่งราคาต่อรองแล้ว',youCo:'คุณเสนอกลับ',theyCo:'ผู้ขายเสนอกลับ',buyerOff:'ผู้ซื้อเสนอ',dealAt:'ตกลงที่',waitSeller:'รอผู้ขายตอบ',waitBuyer:'รอผู้ซื้อตอบ',yourTurn:'ถึงตาคุณ',needSql:'ต้องอัปเดตฐานข้อมูลก่อน: รัน upgrade-offers.sql ใน Supabase',needPh:'ต้องอัปเดตฐานข้อมูลก่อนลงรูป: รัน upgrade-photos.sql ใน Supabase',another:'เสนอราคาอื่น',newOff:'เสนอราคาใหม่',you:'คุณ',buyer:'ผู้ซื้อ',seller:'ผู้ขาย',ev_offer:'เสนอ',ev_counter:'เสนอกลับ',ev_accept:'ตกลงที่',ev_decline:'ปฏิเสธ'}};
const u=k=>U[L][k];
function loadDb(){if(!sb)return Promise.resolve();return sb.from('listings').select('*').order('id',{ascending:false}).then(r=>{S.dbOk=true;if(r.error){toast(r.error.message);if(pageHTML())render();return}
items=[...r.data.map(x=>{const d=x.data||{};return{id:1000+x.id,db:x.id,sellerId:x.seller,en:x.title,th:x.title,brand:d.brand||'—',cat:d.cat==='bottoms'?'pants':d.cat||'tops',size:d.size||'M',cond:d.cond||'good',price:x.price,col:x.id,sel:x.seller===(S.u&&S.u.id)?'you':'member',loc:d.loc||'Bangkok',de:d.desc||'',dt:d.desc||'',meas:d.meas||'',mz:d.mz||{},mat:d.mat||[],flaws:d.flaws||'',g:d.g||'u',clr:d.clr||'black',photos:Array.isArray(d.photos)?d.photos:[],sold:!!d.sold,ps:d.ps,raw:d}}),...items.filter(i=>!i.db)];render();pfLoad(items.map(i=>i.sellerId))})}
// Post a listing: upload its photos to Storage (photos/<user id>/...), then save the listing with their web addresses
// (photos that already have a web address are kept as they are, for edits)
async function phUpload(ps){if(ps.some(d=>d.startsWith('data:')))toast(t('upl'));
return Promise.all(ps.map(async(d,k)=>{if(!d.startsWith('data:'))return d;const blob=await (await fetch(d)).blob(),path=`${S.u.id}/${Date.now()}-${k}.jpg`;
const r=await sb.storage.from('photos').upload(path,blob,{contentType:'image/jpeg'});if(r.error)throw r.error;return sb.storage.from('photos').getPublicUrl(path).data.publicUrl}))}
const phErr=e=>/bucket|not found|row-level|policy|unauthorized/i.test(e.message||'')?u('needPh'):e.message||String(e);
async function dbPost(it){if(!sb||!S.u)return;let photos;try{photos=await phUpload(it.photos||[])}catch(e){toast(phErr(e));return}
const r=await sb.from('listings').insert({title:it.en,price:it.price,data:{brand:it.brand,cat:it.cat,size:it.size,cond:it.cond,g:it.g,clr:it.clr,loc:it.loc,ps:it.ps,desc:it.de,meas:it.meas,mz:it.mz,mat:it.mat,flaws:it.flaws,photos}});
if(r.error)toast(/row-level/i.test(r.error.message)?sv('needSetup'):r.error.message);else{items=items.filter(x=>x!==it);loadDb()}}
function acctHTML(){if(!sb)return `<div class="empty">${u('noSb')}</div>`;if(S.rec&&S.u)return recHTML();if(S.u)return accountHTML(); // reset.js, account.js
if(S.au.mode==='forgot')return forgotHTML();
// logged out: a Log in tab (email or username + password) and a Sign up tab (username, email, password, confirm)
const x=S.au,su=x.mode==='signup',f=(k,lab,type,ac,extra='')=>`<label>${lab}<input data-au="${k}" type="${type}" autocomplete="${ac}" value="${esc(x[k]||'')}"${extra}></label>`;
return `<h2>${u('acct')}</h2><div class="form"><div class="seg authseg" role="tablist"><button role="tab" aria-selected="${!su}" class="${su?'':'on'}" data-a="aumode" data-id="login">${u('login')}</button><button role="tab" aria-selected="${su}" class="${su?'on':''}" data-a="aumode" data-id="signup">${u('signup')}</button></div>
${su?f('name',nmt('uname'),'text','username',` maxlength="20" autocapitalize="none" placeholder="${nmt('unHint')}"`)+f('email',u('email'),'email','email')+f('pw',u('pw'),'password','new-password',` placeholder="${nmt('pwMin')}"`)+f('pw2',nmt('pw2'),'password','new-password')
:f('id',nmt('emailOrUn'),'text','username',' autocapitalize="none"')+f('pw',u('pw'),'password','current-password')}
${x.err?`<div class="er" role="alert">${esc(x.err)}</div>`:''}${x.info?`<div class="okmsg" role="status">${esc(x.info)}</div>`:''}<button class="btn" data-a="${su?'signup':'login'}">${su?u('signup'):u('login')}</button>${su?lgAgree():`<button class="lnk" style="align-self:center" data-a="aumode" data-id="forgot">${rs('forgot')}</button>`}
<div class="sub" style="text-align:center">${su?nmt('haveAcc'):nmt('noAcc')} <button class="lnk" data-a="aumode" data-id="${su?'login':'signup'}">${su?u('login'):u('signup')}</button></div>${lgFoot()}</div>`}
// Enter in the form = press the main button
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset&&e.target.dataset.au){const b=$('[data-a=login],[data-a=signup],[data-a=rssend],[data-a=rssave]');if(b)b.click()}});
document.addEventListener('input',e=>{const k=e.target.dataset.au;if(k)S.au[k]=e.target.value});
document.addEventListener('click',async e=>{const el=e.target.closest('[data-a]');if(!el||!sb)return;const a=el.dataset.a,id=el.dataset.id,b=S.ib;
if(a==='aumode'){S.au.mode=id;S.au.err='';S.au.info='';render()}
else if(a==='login'||a==='signup'){const x=S.au;x.err='';x.info='';const fail=m=>{x.err=m;render()};
if(a==='signup'){const n=(x.name||'').trim(),em=(x.email||'').trim();
if(!UN_OK.test(n))return fail(nmt('unBad'));if(!/^\S+@\S+\.\S+$/.test(em))return fail(nmt('mailBad'));if((x.pw||'').length<6)return fail(nmt('pwShort'));if(x.pw!==x.pw2)return fail(nmt('pwMatch'));
// username already taken? (profiles are public once upgrade-account.sql has run; otherwise this check is skipped)
const ck=await sb.from('profiles').select('id').ilike('name',n.replace(/[%_\\]/g,'\\$&')).limit(1);if(ck.data&&ck.data.length)return fail(nmt('unTaken'));
// the username is saved to the profile on the first log-in (localStorage 'relo_pn' until then)
localStorage.setItem('relo_pn',n);const r=await sb.auth.signUp({email:em,password:x.pw});if(r.error)return fail(r.error.message);
if(!r.data.session){S.au={mode:'login',id:em,info:u('checkMail')};render();return} // email confirmation needed
S.au={};S.v='browse';loadDb();render();return}
// log in with email or username
let em=(x.id||'').trim();if(!em||!x.pw)return fail(nmt('fillIn'));
if(!em.includes('@')){const r=await sb.rpc('login_email',{uname:em,pw:x.pw});
if(r.error)return fail(/find the function|PGRST202|schema cache/i.test(r.error.message+' '+(r.error.code||''))?nmt('unLoginSql'):/too many/i.test(r.error.message)?nmt('tooMany'):r.error.message);
if(!r.data)return fail(nmt('badLogin'));em=r.data}
const r=await sb.auth.signInWithPassword({email:em,password:x.pw});if(r.error)return fail(/invalid login/i.test(r.error.message)?nmt('badLogin'):r.error.message);
S.au={};S.v='browse';loadDb();render()}
else if(a==='logout'){await sb.auth.signOut();S.u=null;b.offers=[];b.th=null;render()}});

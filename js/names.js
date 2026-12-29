/* Usernames: stored in the profiles table (name). Chats are named after the other person.
   Someone without a username yet shows as "Buyer" / "Seller". */
const NM={en:{uname:'Username',unHint:'3–20 letters, numbers, . or _',unNeed:'Pick a username so people know who they\'re chatting with.',unSave:'Save',unSaved:'Username saved',unBad:'Use 3–20 letters, numbers, . or _ (no spaces).',unTaken:'That username is taken. Try another.',unSignup:'Username (for new accounts)',emailOrUn:'Email or username',pw2:'Confirm password',pwMin:'At least 6 characters',haveAcc:'Already have an account?',noAcc:'New to SaiMai?',mailBad:'Enter a valid email.',pwShort:'Password needs at least 6 characters.',pwMatch:'The passwords don\'t match.',fillIn:'Enter your email or username and password.',badLogin:'Wrong email, username or password.',tooMany:'Too many tries. Wait 15 minutes and try again.',unLoginSql:'Logging in with a username needs a database update (upgrade-login.sql). Use your email for now.'},
th:{uname:'ชื่อผู้ใช้',unHint:'ตัวอักษร ตัวเลข . หรือ _ 3–20 ตัว',unNeed:'ตั้งชื่อผู้ใช้ เพื่อให้คนอื่นรู้ว่ากำลังคุยกับใคร',unSave:'บันทึก',unSaved:'บันทึกชื่อผู้ใช้แล้ว',unBad:'ใช้ตัวอักษร ตัวเลข . หรือ _ 3–20 ตัว (ไม่มีเว้นวรรค)',unTaken:'ชื่อนี้มีคนใช้แล้ว ลองชื่ออื่น',unSignup:'ชื่อผู้ใช้ (สำหรับสมัครใหม่)',emailOrUn:'อีเมลหรือชื่อผู้ใช้',pw2:'ยืนยันรหัสผ่าน',pwMin:'อย่างน้อย 6 ตัว',haveAcc:'มีบัญชีแล้ว?',noAcc:'ยังไม่มีบัญชี?',mailBad:'กรอกอีเมลให้ถูกต้อง',pwShort:'รหัสผ่านต้องมีอย่างน้อย 6 ตัว',pwMatch:'รหัสผ่านไม่ตรงกัน',fillIn:'กรอกอีเมลหรือชื่อผู้ใช้ และรหัสผ่าน',badLogin:'อีเมล ชื่อผู้ใช้ หรือรหัสผ่านไม่ถูกต้อง',tooMany:'ลองผิดหลายครั้งเกินไป รอ 15 นาทีแล้วลองใหม่',unLoginSql:'การเข้าสู่ระบบด้วยชื่อผู้ใช้ต้องอัปเดตฐานข้อมูลก่อน (upgrade-login.sql) ตอนนี้ใช้อีเมลไปก่อน'}};
const nmt=k=>NM[L][k];
S.names={}; // user id -> username ('' = has none yet)
const UN_OK=/^[\p{L}\p{N}._]{3,20}$/u;
const hasName=id=>!!S.names[id];
// the other person in a chat
const otherId=o=>S.u&&o.seller===S.u.id?o.buyer:o.seller;
const roleOf=o=>S.u&&o.seller===S.u.id?u('buyer'):u('seller');
// a name that fills itself in when it arrives (no redraw, so nothing being typed is lost)
const uname=(id,fb)=>`<span data-uid="${esc(id)}" data-fb="${esc(fb)}">${esc(S.names[id]||fb)}</span>`;
const chatName=o=>uname(otherId(o),roleOf(o));
const chatNameText=o=>S.names[otherId(o)]||roleOf(o);

// fetch names we don't have yet (yours and everyone you're chatting with)
async function loadNames(){if(!sb||!S.u)return;const ids=[...new Set([S.u.id,...S.ib.offers.flatMap(o=>[o.buyer,o.seller])])].filter(id=>!(id in S.names));if(!ids.length)return;
const r=await sb.from('profiles').select('id,name').in('id',ids);if(r.error)return;
ids.forEach(id=>S.names[id]='');(r.data||[]).forEach(p=>{S.names[p.id]=p.name&&p.name!=='user'?p.name:''});
// a username typed at sign-up, waiting for the first log-in (when email confirmation was needed)
const pend=localStorage.getItem('relo_pn');if(pend&&!S.names[S.u.id])unSet(pend,true);
document.querySelectorAll('[data-uid]').forEach(e=>{e.textContent=S.names[e.dataset.uid]||e.dataset.fb});
if(!pageHTML()&&(S.v==='account'||(S.v==='inbox'&&!S.ib.th)))render()}

// save your username
async function unSet(v,quiet){v=(v||'').trim();if(!UN_OK.test(v)){if(!quiet)toast(nmt('unBad'));return false}
const r=await sb.from('profiles').upsert({id:S.u.id,name:v});localStorage.removeItem('relo_pn');
if(r.error){if(!quiet)toast(/duplicate|unique|23505/i.test(r.error.message+r.error.code)?nmt('unTaken'):r.error.message);return false}
S.names[S.u.id]=v;if(!quiet)toast(nmt('unSaved'));render();return true}

// Account page: your username (with a nudge if you have none)
const unBox=()=>{const v=S.names[S.u.id]||'';return `<div class="unbox${v?'':' need'}">${v?'':`<div class="sub"><b>${nmt('unNeed')}</b></div>`}<label>${nmt('uname')}<span class="unrow"><input id="unin" value="${esc(v)}" maxlength="20" autocomplete="username" placeholder="${nmt('unHint')}"><button class="btn" data-a="unsave">${nmt('unSave')}</button></span></label></div>`};
// Inbox: same nudge, small
const unAsk=()=>S.u&&S.names[S.u.id]===''?`<div class="ntask"><div class="sub"><b>${nmt('unNeed')}</b></div><button class="btn o" data-a="nav" data-id="account">${nmt('uname')} ›</button></div>`:'';
document.addEventListener('click',e=>{if(e.target.closest('[data-a=unsave]'))unSet($('#unin').value)});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='unin')unSet(e.target.value)});

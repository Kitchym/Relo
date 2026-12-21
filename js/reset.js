/* Forgot password: ask for a reset email, then choose a new password after opening its link.
   In Supabase: Authentication > URL Configuration must list the site's address, and emails to people outside
   your own Supabase team need custom SMTP (Authentication > Emails > SMTP Settings). */
const RS={en:{forgot:'Forgot password?',t:'Reset your password',s:'Enter the email you signed up with. We\'ll send you a link to choose a new password.',send:'Send reset link',sent:'If there\'s an account with that email, a reset link is on its way. Check your spam folder too.',back:'Back to log in',
newT:'Choose a new password',new1:'New password',save:'Save password',done:'Password changed. You\'re logged in.',later:'Not now',bad:'That link has expired or was already used. You can ask for a new one here.',wait:'Too many tries. Wait a while and try again.',cant:'We couldn\'t send the email right now. Try again later.'},
th:{forgot:'ลืมรหัสผ่าน?',t:'ตั้งรหัสผ่านใหม่',s:'กรอกอีเมลที่ใช้สมัคร เราจะส่งลิงก์สำหรับตั้งรหัสผ่านใหม่ให้',send:'ส่งลิงก์',sent:'หากมีบัญชีที่ใช้อีเมลนี้ เราได้ส่งลิงก์ให้แล้ว ลองดูในโฟลเดอร์สแปมด้วย',back:'กลับไปเข้าสู่ระบบ',
newT:'ตั้งรหัสผ่านใหม่',new1:'รหัสผ่านใหม่',save:'บันทึกรหัสผ่าน',done:'เปลี่ยนรหัสผ่านแล้ว คุณเข้าสู่ระบบอยู่',later:'ไว้ทีหลัง',bad:'ลิงก์หมดอายุหรือถูกใช้ไปแล้ว ขอลิงก์ใหม่ได้ที่นี่',wait:'ลองหลายครั้งเกินไป รอสักครู่แล้วลองใหม่',cant:'ตอนนี้ส่งอีเมลไม่ได้ ลองใหม่ภายหลัง'}};
const rs=k=>RS[L][k];
S.rec=false; // true = came from a reset link: ask for the new password
const REC_HASH=location.hash; // read before Supabase tidies the address
const auMsg=()=>`${S.au.err?`<div class="er" role="alert">${esc(S.au.err)}</div>`:''}${S.au.info?`<div class="okmsg" role="status">${esc(S.au.info)}</div>`:''}`;
const forgotHTML=()=>`<h2>${rs('t')}</h2><div class="form"><div class="sub">${rs('s')}</div><label>${u('email')}<input data-au="email" type="email" autocomplete="email" value="${esc(S.au.email||'')}"></label>${auMsg()}
<button class="btn" data-a="rssend"${S.au.busy?' disabled':''}>${rs('send')}</button><button class="lnk" style="align-self:center" data-a="aumode" data-id="login">${rs('back')}</button></div>`;
const recHTML=()=>`<h2>${rs('newT')}</h2><div class="form"><label>${rs('new1')}<input data-au="pw" type="password" autocomplete="new-password" placeholder="${nmt('pwMin')}" value="${esc(S.au.pw||'')}"></label><label>${nmt('pw2')}<input data-au="pw2" type="password" autocomplete="new-password" value="${esc(S.au.pw2||'')}"></label>${auMsg()}
<button class="btn" data-a="rssave">${rs('save')}</button><button class="btn o" data-a="rslater">${rs('later')}</button></div>`;
function recStart(){S.rec=true;S.au={};pgClose();S.v='account';S.as=null;render()}
// opened from an old link: Supabase puts the error in the address
function recBoot(){if(!/error_code=otp_expired|error=access_denied/.test(REC_HASH)||S.u)return;
try{history.replaceState(history.state,'',location.href.split('#')[0])}catch(e){}S.v='account';S.au={mode:'forgot',err:rs('bad')};render()}
async function rsSend(){const x=S.au,em=(x.email||'').trim();if(x.busy)return;x.err='';x.info='';if(!/^\S+@\S+\.\S+$/.test(em)){x.err=nmt('mailBad');render();return}x.busy=true;render();
const r=await sb.auth.resetPasswordForEmail(em,{redirectTo:location.origin+location.pathname});x.busy=false;
if(r.error)x.err=/rate|too many|seconds/i.test(r.error.message)||r.error.status===429?rs('wait'):rs('cant');else x.info=rs('sent');render()}
async function rsSave(){const x=S.au;x.err='';const fail=m=>{x.err=m;render()};if((x.pw||'').length<6)return fail(nmt('pwShort'));if(x.pw!==x.pw2)return fail(nmt('pwMatch'));
const r=await sb.auth.updateUser({password:x.pw});if(r.error)return fail(r.error.message);S.rec=false;S.au={};S.v='browse';render();toast(rs('done'))}
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(!el||!sb)return;const a=el.dataset.a;
if(a==='aumode'&&el.dataset.id==='forgot'){const id=(S.au.id||'').trim();if(id.includes('@')&&!S.au.email){S.au.email=id;render()}}
else if(a==='rssend')rsSend();else if(a==='rssave')rsSave();else if(a==='rslater'){S.rec=false;S.au={};render()}});

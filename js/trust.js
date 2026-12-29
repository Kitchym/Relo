/* Reviews (from finished orders), reporting and blocking. Needs upgrade-trust.sql. */
const TR={en:{needSql:'This needs a database update: run upgrade-trust.sql in Supabase.',rate:'How was it?',rateS:'Your review shows on {s}\'s shop with your username.',ph:'Was it as described? Did it arrive quickly? (optional)',send:'Post review',upd:'Save changes',pick:'Tap the stars first.',thanks:'Thanks! Your review is posted.',yours:'Your review',edit:'Edit',cancel:'Cancel',
verP:'Verified purchase',star:'{n} stars',
repItem:'Report this listing',repUser:'Report',repT:'Report a listing',repTU:'Report a member',repS:'Only the SaiMai team sees this. The member isn\'t told who reported them.',why:'What\'s wrong?',
r_fake:'Fake or counterfeit',r_misleading:'Not as described',r_banned:'Item that isn\'t allowed',r_scam:'Scam or asks to pay outside SaiMai',r_rude:'Rude or harassing',r_other:'Something else',det:'Tell us more (optional)',repSend:'Send report',repPick:'Choose a reason.',repOk:'Report sent. Thank you.',also:'Also block this member',login:'Log in first.',
block:'Block',unblock:'Unblock',blkQ:'Block {n}? You won\'t see their items or chats, and you can\'t message or buy from each other.',blkOk:'Blocked',unblkOk:'Unblocked',blkNote:'You blocked this member. You can\'t message or buy from each other.',blkL:'Blocked members',blkNone:'You haven\'t blocked anyone.',noContact:'You can\'t contact this member.',shop:'View shop'},
th:{needSql:'ต้องอัปเดตฐานข้อมูลก่อน: รัน upgrade-trust.sql ใน Supabase',rate:'สินค้าเป็นอย่างไรบ้าง?',rateS:'รีวิวจะแสดงในร้านของ {s} พร้อมชื่อผู้ใช้ของคุณ',ph:'ตรงตามรายละเอียดไหม ส่งเร็วไหม (ไม่บังคับ)',send:'โพสต์รีวิว',upd:'บันทึก',pick:'แตะเลือกดาวก่อน',thanks:'ขอบคุณ โพสต์รีวิวแล้ว',yours:'รีวิวของคุณ',edit:'แก้ไข',cancel:'ยกเลิก',
verP:'ซื้อจริง',star:'{n} ดาว',
repItem:'รายงานสินค้านี้',repUser:'รายงาน',repT:'รายงานสินค้า',repTU:'รายงานสมาชิก',repS:'มีเพียงทีม SaiMai ที่เห็น และเราจะไม่บอกสมาชิกว่าใครเป็นผู้รายงาน',why:'มีปัญหาอะไร?',
r_fake:'ของปลอมหรือของเลียนแบบ',r_misleading:'ไม่ตรงตามรายละเอียด',r_banned:'สินค้าต้องห้าม',r_scam:'หลอกลวงหรือให้จ่ายเงินนอก SaiMai',r_rude:'หยาบคายหรือคุกคาม',r_other:'อื่น ๆ',det:'รายละเอียดเพิ่มเติม (ไม่บังคับ)',repSend:'ส่งรายงาน',repPick:'เลือกเหตุผลก่อน',repOk:'ส่งรายงานแล้ว ขอบคุณ',also:'บล็อกสมาชิกนี้ด้วย',login:'เข้าสู่ระบบก่อน',
block:'บล็อก',unblock:'เลิกบล็อก',blkQ:'บล็อก {n}? คุณจะไม่เห็นสินค้าและแชตของเขา และจะส่งข้อความหรือซื้อขายกันไม่ได้',blkOk:'บล็อกแล้ว',unblkOk:'เลิกบล็อกแล้ว',blkNote:'คุณบล็อกสมาชิกนี้อยู่ จึงส่งข้อความหรือซื้อขายกันไม่ได้',blkL:'สมาชิกที่บล็อก',blkNone:'คุณยังไม่ได้บล็อกใคร',noContact:'ติดต่อสมาชิกคนนี้ไม่ได้',shop:'ดูร้าน'}};
const tr=k=>TR[L][k];
const trErr=r=>{const m=r.error.message+' '+(r.error.code||'');return /relation|does not exist|find the (function|table)|schema cache|PGRST20[25]/i.test(m)?tr('needSql'):/contact this member/i.test(m)?tr('noContact'):r.error.message};

/* ---------- reviews ---------- */
S.rvs={};       // seller id -> their reviews (null = loading)
S.myrv=null;    // your own reviews by order id (null = not loaded)
S.rf=null;      // the review you're writing: {oid,n,txt}
function rvOf(id){if(!(id in S.rvs)&&sb){S.rvs[id]=null;sb.from('reviews').select('*').eq('seller',id).order('created_at',{ascending:false}).limit(100).then(async r=>{S.rvs[id]=r.error?[]:r.data||[];
await pfLoad(S.rvs[id].map(x=>x.reviewer));if(S.sp&&S.sp.id===id&&!S.d)render()})}return S.rvs[id]}
function rvList(rs){if(!rs)return `<div class="empty">${pg('load')}</div>`;if(!rs.length)return `<div class="empty">${pg('noRevsL')}</div>`;
return `<div class="rvs">${rs.map(r=>{const p=S.pf[r.reviewer]||{},n=S.names[r.reviewer]||pg('buyer');return `<div class="rv"><div class="rvh">${avatar(p.avatar,n)}<span class="lin"><b>${esc(n)}</b><span class="sub">${ordDate(r.created_at)} · ✓ ${tr('verP')}</span></span>${stars(r.stars)}</div>${r.body?`<p>${esc(r.body)}</p>`:''}</div>`}).join('')}</div>`}
async function myRvLoad(){const uid=S.u.id;S.myrv={};const r=await sb.from('reviews').select('*').eq('reviewer',uid);if(!S.u||S.u.id!==uid)return;
if(!r.error)(r.data||[]).forEach(x=>S.myrv[x.order_id]=x);if(S.v==='account'&&S.as==='orders'&&!pageHTML())render()}
// on a received order: write a review, or see and edit yours
function rvBox(o){if(o.status!=='delivered'||!o.seller||!sb)return '';if(S.myrv===null)myRvLoad();const mine=S.myrv&&S.myrv[o.id],f=S.rf&&S.rf.oid===o.id?S.rf:null;
if(mine&&!f)return `<div class="cobox"><div class="rvh"><b class="lin">${tr('yours')}</b>${stars(mine.stars)}</div>${mine.body?`<div>${esc(mine.body)}</div>`:''}<button class="chip" style="align-self:flex-start" data-a="rvedit" data-id="${o.id}">✎ ${tr('edit')}</button></div>`;
const n=f?f.n:0;return `<div class="cobox rvform"><b>${tr('rate')}</b><div class="sub">${esc(tr('rateS').replace('{s}',o.seller_name||pg('member')))}</div>
<div class="starpick" role="group" aria-label="${tr('rate')}">${[1,2,3,4,5].map(k=>`<button type="button" class="${k<=n?'on':''}" data-a="rvstar" data-id="${k}" data-o="${o.id}" aria-pressed="${k===n}" aria-label="${tr('star').replace('{n}',k)}">★</button>`).join('')}</div>
<textarea id="rvtxt" data-o="${o.id}" maxlength="500" rows="3" placeholder="${tr('ph')}">${esc(f?f.txt:'')}</textarea>
<div class="acts"><button class="btn" data-a="rvsend" data-id="${o.id}">${mine?tr('upd'):tr('send')}</button>${mine?`<button class="btn o" data-a="rvcancel">${tr('cancel')}</button>`:''}</div></div>`}
const rfFor=oid=>S.rf&&S.rf.oid===oid?S.rf:(S.rf={oid,n:0,txt:''});
async function rvSend(oid){const f=rfFor(oid);if(!f.n){toast(tr('pick'));return}if(f.busy)return;f.busy=true;
const r=await sb.rpc('leave_review',{oid,n:f.n,txt:f.txt.trim()});f.busy=false;if(r.error){toast(trErr(r));return}
const o=(S.ord.list||[]).find(x=>x.id===oid);S.myrv=S.myrv||{};S.myrv[oid]={order_id:oid,stars:f.n,body:f.txt.trim(),...(r.data||{})};S.rf=null;
if(o){delete S.rvs[o.seller];statReload(o.seller)}render();toast(tr('thanks'))}

/* ---------- report ---------- */
S.rp=null; // {k:'item'|'user', id, why, txt, blk}
const REPS=['fake','misleading','banned','scam','rude','other'];
const rpUid=p=>p.k==='user'?p.id:(items.find(i=>i.id===+p.id)||{}).sellerId;
function reportHTML(){const p=S.rp;return `<div class="ov" data-a="rpbg"><div class="sheet" role="dialog" aria-modal="true" aria-label="${tr(p.k==='item'?'repT':'repTU')}"><div class="in"><h2>${tr(p.k==='item'?'repT':'repTU')}</h2><div class="sub">${tr('repS')}</div>
<b>${tr('why')}</b>${REPS.map(r=>`<label class="chk"><input type="radio" name="rpwhy" value="${r}"${p.why===r?' checked':''}> <span>${tr('r_'+r)}</span></label>`).join('')}
<textarea id="rptxt" maxlength="500" rows="3" placeholder="${tr('det')}" aria-label="${tr('det')}">${esc(p.txt||'')}</textarea>
${S.blk.has(rpUid(p))?'':`<label class="chk"><input type="checkbox" id="rpblk"${p.blk?' checked':''}> <span>${tr('also')}</span></label>`}
<div class="acts"><button class="btn" data-a="rpsend">${tr('repSend')}</button><button class="btn o" data-a="rpx">${tr('cancel')}</button></div></div></div></div>`}
async function rpSend(){const p=S.rp;if(!p.why){toast(tr('repPick'));return}if(p.busy)return;p.busy=true;const uid=rpUid(p),i=p.k==='item'?items.find(x=>x.id===+p.id):null;
const r=await sb.rpc('send_report',{lid:i?i.db:null,uid:uid||null,why:p.why,txt:(p.txt||'').trim()});p.busy=false;if(r.error){toast(trErr(r));return}
S.rp=null;if(p.blk&&uid&&!S.blk.has(uid)&&!await blkSet(uid,true))return;render();toast(tr('repOk'))}

/* ---------- block ---------- */
S.blk=new Set();S.blkFor=null; // who you blocked, and whose list it is
const blkOther=o=>S.u&&o.seller===S.u.id?o.buyer:o.seller;
async function blkLoad(){if(!sb||!S.u||S.blkFor===S.u.id)return;const uid=S.u.id,r=await sb.from('blocks').select('blocked').eq('blocker',uid);if(!S.u||S.u.id!==uid)return;
S.blkFor=uid;S.blk=new Set(r.error?[]:(r.data||[]).map(x=>x.blocked));if(S.blk.size){pfLoad([...S.blk]);if(S.v==='browse'&&!pageHTML())grid()}}
async function blkSet(id,on){const r=on?await sb.from('blocks').insert({blocked:id}):await sb.from('blocks').delete().eq('blocker',S.u.id).eq('blocked',id);
if(r.error){toast(trErr(r));return false}
if(on){S.blk.add(id);S.ib.offers.filter(o=>blkOther(o)===id).forEach(o=>delete S.nt.un[o.id]);S.ib.offers=S.ib.offers.filter(o=>blkOther(o)!==id);if(!S.ib.offers.some(o=>o.id===S.ib.th))S.ib.th=null;pfLoad([id])}
else{S.blk.delete(id);loadOffers()}render();return true}
const blkBox=()=>`<div class="sset"><h3>${tr('blkL')}</h3>${S.blk.size?[...S.blk].map(id=>`<div class="blkrow"><b class="lin">${uname(id,pg('member'))}</b><button class="btn o" data-a="block" data-id="${esc(id)}">${tr('unblock')}</button></div>`).join(''):`<div class="sub">${tr('blkNone')}</div>`}</div>`;
// row under a chat's title
const chatActs=o=>{const id=blkOther(o);return `<div class="shopacts">${o.buyer===S.u.id?`<button class="chip" data-a="shop" data-id="${esc(id)}">${tr('shop')}</button>`:''}<button class="chip" data-a="report" data-k="user" data-id="${esc(id)}">⚑ ${tr('repUser')}</button><button class="chip" data-a="block" data-id="${esc(id)}">🚫 ${tr('block')}</button></div>`};

/* ---------- events ---------- */
document.addEventListener('click',async e=>{const el=e.target.closest('[data-a]');if(!el)return;const a=el.dataset.a,id=el.dataset.id;
if(a==='logout'){S.myrv=null;S.rf=null;S.blk=new Set();S.blkFor=null}
else if(a==='rvstar'){rfFor(+el.dataset.o).n=+id;render()}
else if(a==='rvedit'){const r=S.myrv[+id];S.rf={oid:+id,n:r.stars,txt:r.body||''};render()}
else if(a==='rvcancel'){S.rf=null;render()}
else if(a==='rvsend')rvSend(+id);
else if(a==='report'){if(!S.u){toast(tr('login'));return}S.rp={k:el.dataset.k,id,why:'',txt:'',blk:false};render()}
else if(a==='rpbg'){if(e.target===el){S.rp=null;render()}}
else if(a==='rpx'){S.rp=null;render()}
else if(a==='rpsend')rpSend();
else if(a==='block'){if(!S.u){toast(tr('login'));return}const on=!S.blk.has(id);if(on&&!confirm(tr('blkQ').replace('{n}',shopName(id))))return;if(await blkSet(id,on))toast(tr(on?'blkOk':'unblkOk'))}});
document.addEventListener('input',e=>{const g=e.target;if(g.id==='rvtxt')rfFor(+g.dataset.o).txt=g.value;else if(S.rp){if(g.id==='rptxt')S.rp.txt=g.value;else if(g.name==='rpwhy')S.rp.why=g.value;else if(g.id==='rpblk')S.rp.blk=g.checked}});

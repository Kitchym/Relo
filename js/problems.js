/* "All sales are final", with exceptions: cancel when the seller is late, "There's a problem" on an order,
   and the team's page for deciding problems. Needs upgrade-safe-orders.sql. */
const DAYS=3; // days to ship, and days to report a problem after receiving (the same 3 days are in the SQL)
const PRB={en:{final:'All sales are final',finalS:'You can\'t cancel, return or get a refund because you changed your mind or it doesn\'t fit. Check the size, photos and flaws first.',cover:'You\'re covered if:',c1:'the seller doesn\'t ship within {d} days',c2:'it never arrives',c3:'it\'s the wrong item, a fake, or has damage the listing didn\'t mention',cS:'Report it within {d} days of receiving it. The SaiMai team decides.',
shipBy:'The seller has until {t} to ship. After that you can cancel.',late:'The seller is late. You can wait, or cancel this order.',cancel:'Cancel order',cancelQ:'Cancel this order? This can\'t be undone.',cancelled:'Order cancelled',
sBy:'Ship by {t}. After that the buyer can cancel.',sLate:'You\'re late. The buyer can cancel this order at any time, so ship it now.',sCx:'The buyer cancelled because it wasn\'t shipped in time. To sell it again, open My listings and put it back on sale.',
btn:'There\'s a problem',until:'You can report a problem until {t}.',what:'What\'s wrong?',k_missing:'It never arrived',k_wrong:'It\'s the wrong item',k_fake:'It\'s a fake',k_damaged:'It has damage the listing didn\'t mention',
ph:'Tell us what happened. The seller and the SaiMai team will see this.',send:'Send to the SaiMai team',x:'Back',pick:'Choose what\'s wrong.',more:'Tell us a bit more (at least 5 characters).',sent:'Sent. The SaiMai team will look at it.',
t_open:'The SaiMai team is checking this',t_solved:'Problem solved',t_refund:'Refund approved',t_closed:'No refund',said:'Buyer',sSaid:'Seller',team:'SaiMai team',sorted:'It\'s sorted out',sortedQ:'Close this problem? Only do this if you\'re happy with the order.',sortedD:'Problem closed',
rep:'Your side (the buyer and the SaiMai team will see this)',repSend:'Send reply',repOk:'Reply sent',chip:'Problem',notNow:'That\'s not possible any more. The order may have changed.',needSql:'This needs a database update: run upgrade-safe-orders.sql in Supabase.',
q:'Order problems',qs:'Orders buyers reported',qn:'{n} to decide',qNone:'No problems to decide.',ord:'Order',shipped:'Shipped',got:'Received',none:'no',noRep:'The seller hasn\'t answered yet.',note:'Your reason (the buyer and seller will see this)',yes:'Approve refund',no:'No refund',yesQ:'Approve a refund for this order?',noQ:'Close this without a refund?',needNote:'Write a short reason first.',decided:'Decision saved',demo:'This only marks the order as refunded. SaiMai doesn\'t handle real money yet.',
sold:'Sorry, something in your order was just sold, so we took it out.',price:'A price changed. Check the new total, then pay.',own:'You can\'t buy your own item.',sample:'Sample items can\'t be ordered, so we took them out.',addr:'Choose your delivery address again.',hasOrd:'Someone ordered this item, so it can\'t go back on sale.'},
th:{final:'ซื้อแล้วไม่รับคืน',finalS:'หากเปลี่ยนใจหรือใส่ไม่พอดี จะยกเลิก คืนสินค้า หรือขอเงินคืนไม่ได้ ดูไซส์ รูป และตำหนิให้ดีก่อนซื้อ',cover:'คุณได้รับการดูแลหาก:',c1:'ผู้ขายไม่ส่งของภายใน {d} วัน',c2:'ไม่ได้รับสินค้า',c3:'ได้ของผิด ของปลอม หรือมีความเสียหายที่ไม่ได้แจ้งไว้',cS:'แจ้งภายใน {d} วันหลังได้รับของ ทีม SaiMai จะเป็นผู้ตัดสิน',
shipBy:'ผู้ขายต้องส่งภายใน {t} หลังจากนั้นคุณยกเลิกได้',late:'ผู้ขายส่งช้ากว่ากำหนด คุณจะรอหรือยกเลิกก็ได้',cancel:'ยกเลิกคำสั่งซื้อ',cancelQ:'ยกเลิกคำสั่งซื้อนี้? ย้อนกลับไม่ได้',cancelled:'ยกเลิกคำสั่งซื้อแล้ว',
sBy:'ส่งภายใน {t} หลังจากนั้นผู้ซื้อยกเลิกได้',sLate:'เลยกำหนดส่งแล้ว ผู้ซื้อยกเลิกได้ทุกเมื่อ รีบส่งเลย',sCx:'ผู้ซื้อยกเลิกเพราะไม่ได้ส่งตามกำหนด หากต้องการขายอีกครั้ง ไปที่รายการของฉันแล้วนำกลับมาขาย',
btn:'สินค้ามีปัญหา',until:'แจ้งปัญหาได้ถึง {t}',what:'มีปัญหาอะไร?',k_missing:'ไม่ได้รับสินค้า',k_wrong:'ได้ของผิด',k_fake:'เป็นของปลอม',k_damaged:'มีความเสียหายที่ไม่ได้แจ้งไว้',
ph:'เล่าให้ฟังว่าเกิดอะไรขึ้น ผู้ขายและทีม SaiMai จะเห็นข้อความนี้',send:'ส่งให้ทีม SaiMai',x:'กลับ',pick:'เลือกปัญหาก่อน',more:'เล่าเพิ่มอีกนิด (อย่างน้อย 5 ตัวอักษร)',sent:'ส่งแล้ว ทีม SaiMai จะตรวจสอบให้',
t_open:'ทีม SaiMai กำลังตรวจสอบ',t_solved:'แก้ปัญหาแล้ว',t_refund:'อนุมัติคืนเงินแล้ว',t_closed:'ไม่คืนเงิน',said:'ผู้ซื้อ',sSaid:'ผู้ขาย',team:'ทีม SaiMai',sorted:'แก้ปัญหาได้แล้ว',sortedQ:'ปิดปัญหานี้? กดเมื่อคุณพอใจกับคำสั่งซื้อแล้วเท่านั้น',sortedD:'ปิดปัญหาแล้ว',
rep:'คำชี้แจงของคุณ (ผู้ซื้อและทีม SaiMai จะเห็น)',repSend:'ส่งคำตอบ',repOk:'ส่งคำตอบแล้ว',chip:'มีปัญหา',notNow:'ทำไม่ได้แล้ว คำสั่งซื้ออาจมีการเปลี่ยนแปลง',needSql:'ต้องอัปเดตฐานข้อมูลก่อน: รัน upgrade-safe-orders.sql ใน Supabase',
q:'ปัญหาคำสั่งซื้อ',qs:'คำสั่งซื้อที่ผู้ซื้อแจ้งปัญหา',qn:'รอตัดสิน {n}',qNone:'ไม่มีปัญหาที่รอตัดสิน',ord:'สั่งซื้อ',shipped:'จัดส่ง',got:'ได้รับ',none:'ยัง',noRep:'ผู้ขายยังไม่ได้ตอบ',note:'เหตุผลของคุณ (ผู้ซื้อและผู้ขายจะเห็น)',yes:'อนุมัติคืนเงิน',no:'ไม่คืนเงิน',yesQ:'อนุมัติคืนเงินสำหรับคำสั่งซื้อนี้?',noQ:'ปิดเรื่องนี้โดยไม่คืนเงิน?',needNote:'เขียนเหตุผลสั้น ๆ ก่อน',decided:'บันทึกการตัดสินแล้ว',demo:'ระบบจะบันทึกสถานะว่าคืนเงินเท่านั้น SaiMai ยังไม่ได้จัดการเงินจริง',
sold:'ขออภัย มีสินค้าที่เพิ่งถูกซื้อไป เราจึงนำออกให้แล้ว',price:'ราคามีการเปลี่ยนแปลง ตรวจยอดรวมใหม่ก่อนชำระเงิน',own:'ซื้อสินค้าของตัวเองไม่ได้',sample:'สินค้าตัวอย่างสั่งซื้อไม่ได้ เราจึงนำออกให้แล้ว',addr:'เลือกที่อยู่จัดส่งอีกครั้ง',hasOrd:'มีคนสั่งซื้อสินค้านี้แล้ว จึงนำกลับมาขายไม่ได้'}};
const pb=k=>PRB[L][k].replace('{d}',DAYS);
const pbErr=r=>{const m=r.error.message;return /NOT_NOW/.test(m)?pb('notNow'):/HAS_ORDER/.test(m)?pb('hasOrd'):/does not exist|schema cache|PGRST20|permission denied/i.test(m+' '+(r.error.code||''))?pb('needSql'):m};

// shipping prices come from the database, so checkout always shows what the order will really cost
async function shLoad(){if(!sb)return;const r=await sb.from('ship_prices').select('*').order('pos');if(r.error||!r.data||!r.data.length)return;
SH.splice(0,SH.length,...r.data.map(x=>[x.courier,{s:x.s,m:x.m,l:x.l,xl:x.xl}]));if(S.ship>=SH.length)S.ship=0;if(S.v==='checkout'||S.v==='basket')render()}

/* ---------- checkout ---------- */
const finalBox=()=>`<div class="cobox finalbox"><b>${pb('final')}</b><div class="sub">${pb('finalS')}</div><div class="sub"><b>${pb('cover')}</b><ul><li>${pb('c1')}</li><li>${pb('c2')}</li><li>${pb('c3')}</li></ul>${pb('cS')}</div></div>`;
// what you pay: the seller's price, or your accepted offer if that's lower (the database decides the same way)
const buyPrice=i=>{const o=S.u&&S.ib.offers.find(x=>x.listing===i.db&&x.buyer===S.u.id&&x.status==='accepted');return o?Math.min(o.amount,i.price):i.price};
// take items out of the checkout (and the baskets) when they can't be bought; false = nothing left
function coDrop(bad){const c=S.co,ids=c.items.filter(x=>{const i=items.find(y=>y.id===x.id);return !i||bad(i)}).map(x=>x.id);if(!ids.length)return true;
c.items=c.items.filter(x=>!ids.includes(x.id));S.bks.forEach(b=>b.items=b.items.filter(x=>!ids.includes(x.id)));bkSave();
if(c.items.length)return true;S.co=null;S.v=c.src==='basket'?'basket':'browse';return false}
// the order was refused: get the real prices and what's left, and go back to the review step
async function coRefused(r){const m=r.error.message;await Promise.all([loadDb(),loadOffers(),shLoad()]);if(!S.co)return m;S.co.step='review';
if(/SOLD/.test(m)){coDrop(i=>i.sold);return pb('sold')}if(/\bOWN\b/.test(m)){coDrop(i=>i.sellerId===S.u.id);return pb('own')}
if(/PRICE/.test(m))return pb('price');if(/ADDRESS/.test(m)){S.ads=null;adLoad();return pb('addr')}
return /contact this member/.test(m)?tr('noContact'):pbErr(r)}

/* ---------- on an order ---------- */
S.prb={};    // order id -> its problem
S.pf2=null;  // the report you're writing: {oid,kind,txt}
S.prp={};    // order id -> the seller's reply while typing
async function pbLoad(ids){if(!ids.length)return;const r=await sb.from('order_problems').select('id,order_id,kind,details,reply,status,note,created_at,decided_at').in('order_id',ids);
if(r.error)return;ids.forEach(id=>delete S.prb[id]);r.data.forEach(p=>S.prb[p.order_id]=p)}
const pbEnd=d=>new Date(new Date(d).getTime()+DAYS*864e5);
const pbWhen=d=>d.toLocaleString(L==='th'?'th-TH':'en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const pbLate=o=>o.status==='paid'&&new Date()>pbEnd(o.created_at);
const pbChip=o=>S.prb[o.id]&&S.prb[o.id].status==='open'?`<span class="stc st-oprob">⚠ ${pb('chip')}</span>`:'';
const pbSay=(who,txt)=>txt?`<div class="pbsay"><b>${who}</b><span>${esc(txt)}</span></div>`:'';
const pbInfo=p=>`<b>${p.status==='open'?'⚠':p.status==='refund'?'↩':'✓'} ${pb('t_'+p.status)}</b><div class="sub">${pb('k_'+p.kind)} · ${ordDate(p.created_at)}</div>${pbSay(pb('said'),p.details)}${pbSay(pb('sSaid'),p.reply)}${pbSay(pb('team'),p.note)}`;
// buyer's view
function pbBuyer(o){const p=S.prb[o.id],f=S.pf2&&S.pf2.oid===o.id?S.pf2:null;
if(o.status==='paid')return pbLate(o)?`<div class="cobox"><span>⏰ ${pb('late')}</span><button class="btn o mydel" data-a="pbcancel" data-id="${o.id}">${pb('cancel')}</button></div>`:`<div class="cobox"><span class="sub">⏳ ${pb('shipBy').replace('{t}',pbWhen(pbEnd(o.created_at)))}</span></div>`;
const box=p&&p.status!=='solved'?`<div class="cobox">${pbInfo(p)}${p.status==='open'?`<button class="btn o" data-a="pbsolved" data-id="${o.id}">✓ ${pb('sorted')}</button>`:''}</div>`:'';if(box)return box;
const end=o.status==='delivered'&&o.delivered_at?pbEnd(o.delivered_at):null;if(!(o.status==='shipped'||end&&new Date()<end))return '';
if(!f)return `<div class="cobox">${end?`<span class="sub">${pb('until').replace('{t}',pbWhen(end))}</span>`:''}<button class="btn o" data-a="pbform" data-id="${o.id}">⚠ ${pb('btn')}</button></div>`;
return `<div class="cobox"><b>${pb('what')}</b>${['missing','wrong','fake','damaged'].filter(k=>k!=='missing'||o.status==='shipped').map(k=>`<label class="chk"><input type="radio" name="pbkind" value="${k}"${f.kind===k?' checked':''}> <span>${pb('k_'+k)}</span></label>`).join('')}
<textarea id="pbtxt" maxlength="500" rows="4" placeholder="${pb('ph')}" aria-label="${pb('ph')}">${esc(f.txt)}</textarea><div class="acts"><button class="btn" data-a="pbsend" data-id="${o.id}">${pb('send')}</button><button class="btn o" data-a="pbx">${pb('x')}</button></div></div>`}
// seller's view
function pbSeller(o){const p=S.prb[o.id];if(o.status==='paid')return `<div class="cobox"><span${pbLate(o)?'':' class="sub"'}>${pbLate(o)?'⏰ '+pb('sLate'):'⏳ '+pb('sBy').replace('{t}',pbWhen(pbEnd(o.created_at)))}</span></div>`;
if(o.status==='cancelled')return `<div class="cobox"><span class="sub">${pb('sCx')}</span></div>`;if(!p)return '';
return `<div class="cobox">${pbInfo(p)}${p.status==='open'?`<label class="brlab">${pb('rep')}<textarea class="pi" id="pbrep" data-o="${o.id}" maxlength="500" rows="3">${esc(o.id in S.prp?S.prp[o.id]:p.reply||'')}</textarea></label><button class="btn" data-a="pbreply" data-id="${o.id}">${pb('repSend')}</button>`:''}</div>`}

/* ---------- the team's page: Account > Order problems ---------- */
const pmList=()=>S.tm.probs||[];
const pmRow=()=>S.tm.is?mrow('acgo','probs','⚠️',pb('q'),pb('qs'),pmList().length?`<span class="badge">${pb('qn').replace('{n}',pmList().length)}</span>`:''):'';
S.pmn={}; // problem id -> the reason while typing
function probsHTML(){const l=pmList(),d=x=>x?ordDate(x):pb('none');return `${acBack()}<h2 style="margin-top:12px">${pb('q')}${l.length?` (${l.length})`:''}</h2>${l.length?`<div class="sub" style="margin-bottom:10px">${pb('demo')}</div>`+l.map(x=>{const f=(x.items||[])[0]||{},i=items.find(y=>y.db===f.db);
return `<div class="cobox"><div class="rvh"><span class="lth">${ordPic(f)}</span><span class="lin"><b>${esc(f.title||'')}${x.items.length>1?' '+od('more').replace('{n}',x.items.length-1):''}</b><span class="sub">${od('order')} #${x.order_id} · ${baht(x.total)}</span></span></div>
<b>⚠ ${pb('k_'+x.kind)}</b>${pbSay(pb('said')+' · '+esc(S.names[x.buyer]||pg('member')),x.details)}${x.reply?pbSay(pb('sSaid')+' · '+esc(S.names[x.seller]||pg('member')),x.reply):`<div class="sub">${pb('noRep')}</div>`}
<div class="sub">${pb('ord')}: ${d(x.ordered_at)} · ${pb('shipped')}: ${d(x.shipped_at)} · ${pb('got')}: ${d(x.delivered_at)}<br>${od('track')}: ${esc(x.courier)} ${esc(x.tracking||'—')}</div>
<div class="shopacts">${i?`<button class="chip" data-a="open" data-id="${i.id}">${br('view')}</button>`:''}${x.seller?`<button class="chip" data-a="shop" data-id="${esc(x.seller)}">${tr('shop')}</button>`:''}</div>
<label class="brlab">${pb('note')}<textarea class="pi" data-pmn="${x.id}" maxlength="500" rows="2">${esc(S.pmn[x.id]||'')}</textarea></label>
<div class="acts"><button class="btn" data-a="pmyes" data-id="${x.id}">${pb('yes')}</button><button class="btn o" data-a="pmno" data-id="${x.id}">${pb('no')}</button></div></div>`}).join(''):`<div class="empty">${pb('qNone')}</div>`}`}

/* ---------- events ---------- */
document.addEventListener('input',e=>{const g=e.target;if(g.id==='pbtxt'&&S.pf2)S.pf2.txt=g.value;else if(g.name==='pbkind'&&S.pf2)S.pf2.kind=g.value;else if(g.id==='pbrep')S.prp[g.dataset.o]=g.value;else if(g.dataset.pmn)S.pmn[g.dataset.pmn]=g.value});
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(!el)return;if(el.dataset.a==='logout'){S.prb={};S.pf2=null;S.prp={};S.pmn={}}else if(['nav','acgo','ordback'].includes(el.dataset.a))S.pf2=null},true);
document.addEventListener('click',async e=>{const el=e.target.closest('[data-a]');if(!el||!S.u)return;const a=el.dataset.a,id=+el.dataset.id;
if(a==='acgo'&&el.dataset.id==='probs'){tmLoad();return}
if(a==='pbform'){S.pf2={oid:id,kind:'',txt:''};render();return}if(a==='pbx'){S.pf2=null;render();return}
let fn,arg,ok;
if(a==='pbcancel'){if(!confirm(pb('cancelQ')))return;fn='order_cancel_late';arg={oid:id};ok='cancelled'}
else if(a==='pbsend'){const f=S.pf2;if(!f.kind){toast(pb('pick'));return}if(f.txt.trim().length<5){toast(pb('more'));return}fn='problem_open';arg={oid:id,why:f.kind,txt:f.txt.trim()};ok='sent'}
else if(a==='pbsolved'){if(!confirm(pb('sortedQ')))return;fn='problem_solved';arg={oid:id};ok='sortedD'}
else if(a==='pbreply'){fn='problem_reply';arg={oid:id,txt:($('#pbrep').value||'').trim()};ok='repOk'}
else if(a==='pmyes'||a==='pmno'){const n=(S.pmn[id]||'').trim();if(n.length<3){toast(pb('needNote'));return}if(!confirm(pb(a==='pmyes'?'yesQ':'noQ')))return;fn='problem_decide';arg={pid:id,refund:a==='pmyes',txt:n};ok='decided'}
else return;
if(el.disabled)return;el.disabled=true;const r=await sb.rpc(fn,arg);el.disabled=false;const bad=r.error?pbErr(r):'';
if(!bad){if(a==='pbsend')S.pf2=null;if(a==='pbreply')delete S.prp[id];if(document.activeElement)document.activeElement.blur()}
if(a==='pbreply')await salLoad(false);else if(a[1]==='m')await tmLoad();else await ordLoad();render();toast(bad||pb(ok))});

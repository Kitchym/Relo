/* "Message seller" on a listing, and messages between buyer and seller on an order. Needs upgrade-chat.sql.
   The first message opens the chat; after that it's a normal chat in the Inbox (chat.js).
   A chat without an offer is an "offer" with status 'chat' and no amount. */
const MSG={en:{ask:'Message seller',toS:'Message seller',toB:'Message buyer',open:'Open chat',about:'About',ph:'Write your message',send:'Send message',x:'Cancel',empty:'Write a message first.',sent:'Message sent',login:'Log in to message sellers.',
state:'No offer yet',offer:'Make an offer',needSql:'Messaging needs a database update: run upgrade-chat.sql in Supabase.',sold:'This item has been sold.',many:'You\'ve started a lot of chats today. Try again tomorrow.',gone:'This listing was removed, so you can\'t start a chat about it.',
q:['Is this still available?','Can you send the measurements?','Are there any flaws not in the photos?','Is it true to size?'],qB:['When will you ship it?','Can you check the tracking number?','It arrived, thank you!'],qS:['Thanks for your order! I\'ll ship it soon.','I\'ve sent your parcel.','Is your address correct?']},
th:{ask:'ส่งข้อความหาผู้ขาย',toS:'ส่งข้อความหาผู้ขาย',toB:'ส่งข้อความหาผู้ซื้อ',open:'เปิดแชต',about:'เรื่อง',ph:'พิมพ์ข้อความของคุณ',send:'ส่งข้อความ',x:'ยกเลิก',empty:'พิมพ์ข้อความก่อน',sent:'ส่งข้อความแล้ว',login:'เข้าสู่ระบบเพื่อส่งข้อความหาผู้ขาย',
state:'ยังไม่มีข้อเสนอ',offer:'เสนอราคา',needSql:'ต้องอัปเดตฐานข้อมูลก่อน: รัน upgrade-chat.sql ใน Supabase',sold:'สินค้านี้ขายแล้ว',many:'วันนี้คุณเริ่มแชตหลายรายการแล้ว ลองใหม่พรุ่งนี้',gone:'รายการนี้ถูกลบแล้ว จึงเริ่มแชตไม่ได้',
q:['ยังมีอยู่ไหม?','ขอขนาดที่วัดได้หน่อยได้ไหม?','มีตำหนิที่ไม่เห็นในรูปไหม?','ไซส์ตรงตามป้ายไหม?'],qB:['จะส่งเมื่อไหร่?','ช่วยเช็กเลขพัสดุให้หน่อยได้ไหม?','ได้รับของแล้ว ขอบคุณ!'],qS:['ขอบคุณที่สั่งซื้อ จะรีบส่งให้เลย','ส่งพัสดุแล้ว','ที่อยู่ถูกต้องไหม?']}};
const mg=k=>MSG[L][k];
S.ms=null; // the message you're writing: {lid} or {oid}, side:'q'|'qB'|'qS', title, txt
const mgErr=r=>{const m=r.error.message+' '+(r.error.code||'');return /schema cache|PGRST20|does not exist/i.test(m)?mg('needSql'):/contact this member/.test(m)?tr('noContact'):/been sold/.test(m)?mg('sold'):/Too many/.test(m)?mg('many'):/Listing not found/.test(m)?mg('gone'):/own item/.test(m)?u('own'):r.error.message};

// item page: jump to your chat, or start one
function msgBtn(i){if(isMine(i))return '';const o=S.u&&chatsOn(i).find(x=>x.buyer===S.u.id);
if(o)return `<button class="btn o msgbtn" data-a="mychat" data-id="${o.id}">💬 ${my('openChat')}</button>`;
return i.sold?'':`<button class="btn o msgbtn" data-a="msgask" data-id="${i.id}">💬 ${mg('ask')}</button>`}
// an order's chat: any chat between the two about one of its items
const ordChat=o=>S.ib.offers.find(x=>x.buyer===o.buyer&&x.seller===o.seller&&(o.items||[]).some(y=>y.db===x.listing));
function ordMsgBtn(o){if(!o.seller||!S.u)return '';const c=ordChat(o),buyer=o.buyer===S.u.id;
return `<button class="btn o" data-a="${c?'mychat':'msgord'}" data-id="${c?c.id:o.id}">💬 ${mg(buyer?'toS':'toB')}${c?ntBadge(S.nt.un[c.id]):''}</button>`}

function messageHTML(){const m=S.ms,l=mg(m.side==='qS'?'toB':'toS');return `<div class="ov" data-a="msgbg"><div class="sheet" role="dialog" aria-modal="true" aria-label="${l}"><div class="in"><h2>${l}</h2><div class="sub">${mg('about')} <b>${esc(m.title)}</b></div>
<div class="msgq">${mg(m.side).map((x,k)=>`<button type="button" class="chip" data-a="msgq" data-id="${k}">${esc(x)}</button>`).join('')}</div>
<textarea id="msgt" class="pi" rows="3" maxlength="1000" placeholder="${mg('ph')}" aria-label="${mg('ph')}">${esc(m.txt)}</textarea>
<div class="acts"><button class="btn" data-a="msgsend">${mg('send')}</button><button class="btn o" data-a="msgx">${mg('x')}</button></div></div></div></div>`}
function msgOpen(m){S.ms={txt:'',...m};render();const e=$('#msgt');if(e)e.focus()}
async function msgSend(){const m=S.ms;if(m.busy)return;const txt=m.txt.trim();if(!txt){toast(mg('empty'));return}
m.busy=true;const r=await sb.rpc('start_chat',{lid:m.lid||null,oid:m.oid||null,txt});m.busy=false;if(r.error){toast(mgErr(r));return}
if(S.ms!==m){loadOffers();return} // closed meanwhile
const id=(Array.isArray(r.data)?r.data[0]:r.data).id;S.ms=null;S.d=null;S.v='inbox';await loadOffers();openThread(id);toast(mg('sent'))}

document.addEventListener('input',e=>{if(e.target.id==='msgt'&&S.ms)S.ms.txt=e.target.value});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&S.ms){S.ms=null;render()}});
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(!el)return;const a=el.dataset.a,id=+el.dataset.id;
if(a==='msgask'){const i=items.find(x=>x.id===id);if(!i)return;if(!i.db){toast(u('sample'));return}
if(!S.u){S.d=null;S.v='account';render();toast(mg('login'));return}msgOpen({lid:i.db,side:'q',title:nm(i)})}
else if(a==='msgord'){const o=[...(S.ord.list||[]),...(S.sal.list||[])].find(x=>x.id===id);if(o)msgOpen({oid:o.id,side:o.buyer===S.u.id?'qB':'qS',title:od('order')+' #'+o.id})}
else if(!S.ms)return;
else if(a==='msgq'){const x=mg(S.ms.side)[id],c=S.ms.txt.trim(),i=$('#msgt');if(!c.includes(x))S.ms.txt=c?c+' '+x:x;i.value=S.ms.txt;i.focus()}
else if(a==='msgsend')msgSend();
else if(a==='msgx'||(a==='msgbg'&&e.target===el)){S.ms=null;render()}});

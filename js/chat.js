/* Inbox: offers, counteroffers and live chat (needs Supabase) */

/* ---------- Offer amount box: used for a new offer and for counteroffers ----------
   Buyers can offer at most 60% off the listed price; the database checks this too (setup.sql). */
const OFFMAX=0.6,offMin=p=>Math.ceil(p*(1-OFFMAX));
const baht=v=>'฿'+(+v).toLocaleString();
// hint under the box: "20% off · You can offer ฿1,000–฿2,500", or what's wrong with the amount
function offHint(lo,hi,p,v){const rng=`${t('offRange')} ${baht(lo)}–${baht(hi)}`;
if(!v)return {ok:false,txt:rng};
if(v<lo)return {ok:false,txt:(lo===offMin(p)?t('offLow'):rng)};
if(v>hi)return {ok:false,txt:t('offHigh')+' · '+rng};
const pct=Math.round((1-v/p)*100);return {ok:true,txt:(pct>0?pct+'% '+t('offOff')+' · ':'')+rng}}
function offBox(p,lo,hi,val,act,label){const h=offHint(lo,hi,p,val),chips=[5,10,15].map(x=>Math.round(p*(100-x)/100)).filter(v=>v>=lo&&v<=hi);
return `<div class="offbox" data-lo="${lo}" data-hi="${hi}" data-p="${p}">${chips.length?`<div class="offpicks">${chips.map(v=>`<button type="button" class="chip offpk${v===val?' on':''}" data-a="offpick" data-id="${v}" aria-pressed="${v===val}">${baht(v)}<span class="offtag">−${Math.round((1-v/p)*100)}%</span></button>`).join('')}</div>`:''}
<label class="offin"><span>฿</span><input id="offv" type="number" inputmode="numeric" min="${lo}" max="${hi}" step="1" value="${val}" aria-label="${t('offAmt')}"></label>
<div class="sub${h.ok?'':' err'}" id="offhint">${esc(h.txt)}</div><button class="btn" data-a="${act}" id="offgo"${h.ok?'':' disabled'}>${label}</button></div>`}
// re-check the amount as it's typed; offVal() gives the amount if it's allowed, else 0
function offCheck(){const b=$('.offbox'),i=$('#offv');if(!b||!i)return 0;const v=Math.round(+i.value),h=offHint(+b.dataset.lo,+b.dataset.hi,+b.dataset.p,v);
document.querySelectorAll("[data-a=offpick]").forEach(c=>{const on=+c.dataset.id===v;c.classList.toggle("on",on);c.setAttribute("aria-pressed",on)});const e=$('#offhint');e.textContent=h.txt;e.classList.toggle('err',!h.ok);$('#offgo').disabled=!h.ok;return h.ok?v:0}
const offVal=()=>offCheck();
document.addEventListener('input',e=>{if(e.target.id==='offv')offCheck()});
document.addEventListener('click',e=>{const el=e.target.closest('[data-a=offpick]');if(el){$('#offv').value=el.dataset.id;offCheck()}});

/* ---------- Offers ---------- */
/* ---------- Offers ----------
   One chat per buyer per item: making another offer on the same item goes into the same chat.
   Offers and answers go through two database functions (make_offer, respond_offer) that check the rules
   and add a line to the chat ("§offer 1200", "§counter 1700", "§accept 1400", "§decline"). */
const needSql=r=>/contact this member/.test(r.error.message)?tr('noContact'):/make_offer|respond_offer|function/.test(r.error.message)?u('needSql'):r.error.message;
async function offerSend(amount){const i=items.find(x=>x.id===S.d.id);S.d.m='view';
if(!i||!i.db){render();toast(u('sample'));return}
if(!S.u){S.d=null;S.v='account';render();toast(u('loginFirst'));return}
if(i.sellerId===S.u.id){render();toast(u('own'));return}
const r=await sb.rpc('make_offer',{lid:i.db,amt:amount});
if(r.error){render();toast(needSql(r));return}
S.d=null;S.v='inbox';await loadOffers();openThread(r.data.id);toast(t('sent')+' '+baht(amount))}
function loadOffers(){if(!sb||!S.u)return Promise.resolve();return blkLoad().then(()=>sb.from('offers').select('*,listings(title,price)').order('id',{ascending:false})).then(r=>{if(r.error)toast(r.error.message);S.ib.offers=(r.data||[]).filter(o=>!S.blk.has(blkOther(o)));if(S.v==='inbox'&&!S.ib.th)render();loadNames()})}

// Whose move is it? pending = seller answers the buyer's offer; countered = buyer answers the seller's counteroffer
const myTurn=o=>(o.status==='pending'&&o.seller===S.u.id)||(o.status==='countered'&&o.buyer===S.u.id);
// one-line summary of where an offer stands, from my point of view
function offState(o){const sl=o.seller===S.u.id;if(o.status==='chat')return mg('state');
if(o.status==='accepted')return u('dealAt')+' '+baht(o.amount);
if(o.status==='declined')return u('st_declined')+' · '+baht(o.amount);
if(o.status==='countered')return (sl?u('youCo'):u('theyCo'))+' '+baht(o.counter)+' · '+(sl?u('buyerOff'):u('youOff'))+' '+baht(o.amount);
return (sl?u('recv'):u('youOff'))+' '+baht(o.amount)}
// the price range for my next counteroffer / new offer, or null if I can't make one now
function coRange(o){const p=o.listings?o.listings.price:0,sl=o.seller===S.u.id;let r=null;
if(o.status==='chat'){const i=itemOf(o);return sl||!i||i.sold||!p?null:[offMin(p),p]}                              // only asked questions so far: the buyer can make an offer
if(o.status==='declined')r=sl?[o.amount+1,p-1]:[offMin(p),p];              // after a decline: seller offers another price, buyer makes a new offer
else if(myTurn(o))r=sl?[o.amount+1,(o.counter||p)-1]:[Math.max(o.amount+1,offMin(p)),o.counter-1];
return r&&r[0]<=r[1]?r:null}

function inboxHTML(){const b=S.ib;if(!S.u)return `<div class="empty">${u('loginFirst')}<br><br><button class="btn" data-a="nav" data-id="account">${u('acct')}</button></div>`;
if(b.th)return threadHTML();
if(!b.offers.length)return `<h2>${u('inbox')}</h2><div class="empty">${MODE()==='sell'?md('noChatS'):md('noChatB')}</div>`;
return `<h2>${u('inbox')}${ntHead()}</h2>${ntAsk()}${unAsk()}${modeOther()}${inboxFilterBar()}${inboxList().length?"":`<div class="empty">${md(MODE()==="sell"?"noChatS":"noChatB")}</div>`}<div style="display:flex;flex-direction:column;gap:8px">${inboxList().map(o=>`<button class="seller${S.nt.un[o.id]?' unread':''}" style="text-align:left;width:100%" data-a="thread" data-id="${o.id}">${inboxThumb(o)}<div style="flex:1;min-width:0"><div class="cname"><b>${chatName(o)}</b><span>· ${esc(o.listings?o.listings.title:'')}</span></div><div class="sub">${esc(offState(o))}</div></div>${myTurn(o)?`<span class="badge">${u('yourTurn')}</span>`:''}${ntBadge(S.nt.un[o.id])}</button>`).join('')}</div>`}
function threadHTML(){const b=S.ib,o=b.offers.find(x=>x.id===b.th);if(!o)return '';const p=o.listings?o.listings.price:0;
return `<div class="thead"><button class="btn o" data-a="tback">${t('back')}</button><div class="lin"><b class="tname">${chatName(o)}</b><span class="sub">${roleOf(o)} · ${esc(o.listings?o.listings.title:'')}</span></div></div>${lstCard(o)}${chatActs(o)}
<div class="sub">${esc(offState(o))}</div>
<div id="msgs" class="msgs"></div><div class="acts"><input id="mi" class="pi" style="flex:1;width:auto" placeholder="${u('typeMsg')}" maxlength="1000"><button class="btn" data-a="msg">${u('send')}</button></div>`}
// The reply card that sits in the chat right under the latest offer: Accept / Counter / Decline (and the price box), or "Waiting for…"
function offCard(o){const b=S.ib,p=o.listings?o.listings.price:0,sl=o.seller===S.u.id,turn=myTurn(o),rg=coRange(o),dec=o.status==='declined'||o.status==='chat';
if(o.status==='accepted'&&!sl){const it=items.find(i=>i.db===o.listing);return it?`<div class="offcard"><div class="offq">${u('dealAt')} <b>${baht(o.amount)}</b></div><div class="offacts"><button class="btn" data-a="bkadd" data-id="${it.id}" data-p="${o.amount}">${inBk(it.id)?bt('bkIn'):bt('bkDealAdd')+' '+baht(o.amount)}</button></div></div>`:''} // buyer: put the deal in the basket
if(!turn&&!(dec&&rg))return o.status==='pending'||o.status==='countered'?`<div class="offwait">${o.status==='pending'?u('waitSeller'):u('waitBuyer')}</div>`:'';
const take=o.status==='countered'?o.counter:o.amount,coLab=o.status==='chat'?mg('offer'):dec?(sl?u('another'):u('newOff')):u('counter');
return `<div class="offcard">${turn?`<div class="offq">${o.status==='countered'?u('theyCo'):u('recv')} <b>${baht(take)}</b></div>`:''}<div class="offacts">${turn?`<button class="btn" data-a="accept">${u('accept')}</button>`:''}${rg?`<button class="btn o" data-a="cotog" aria-expanded="${b.co}">${coLab}</button>`:''}${turn?`<button class="btn o" data-a="decline">${u('decline')}</button>`:''}</div>
${b.co&&rg?offBox(p,rg[0],rg[1],dec&&!sl?Math.round(p*.9):Math.round((rg[0]+rg[1])/2),'cosend',dec&&!sl?t('sendOff'):u('sendCo')):''}</div>`}
// an offer event line in the chat, e.g. "Buyer offered ฿1,200" / "You countered ฿1,700"
function evText(m,o){const [k,v]=m.body.slice(1).split(' '),who=m.sender===S.u.id?u('you'):m.sender===o.seller?u('seller'):u('buyer');
return who+' '+(u('ev_'+k)||k)+(v?' '+baht(v):'')}
function paintMsgs(){const e=$('#msgs');if(!e)return;const me=S.u.id,o=S.ib.offers.find(x=>x.id===S.ib.th)||{},ms=S.ib.msgs;
const typed=$('#offv')&&$('#offv').value; // keep what's typed in the price box when a new message arrives
let last=-1;ms.forEach((m,k)=>{if(m.body[0]==='§')last=k});
const rows=ms.map(m=>m.body[0]==='§'?evCard(m,o)||`<div class="mev${m.body.startsWith('§accept')?' ok':''}">${esc(evText(m,o))}</div>`:`<div class="msg${m.sender===me?' me':''}">${esc(m.body)}</div>`);
rows.splice(last+1,0,o.id?offCard(o):'');
e.innerHTML=rows.join('')+(ms.length?'':`<div class="sub" style="align-self:center">${u('noMsg')}</div>`);
if(S.ib.th&&!document.hidden)markRead(S.ib.th); // this chat is on screen: count it as read
if(typed&&$('#offv')){$('#offv').value=typed;offCheck()}
const c=$('.offcard');if(S.ib.co&&c)c.scrollIntoView({block:'nearest'});else e.scrollTop=e.scrollHeight}
function loadMsgs(id){return sb.from('messages').select('*').eq('offer',id).order('id').then(r=>{if(S.ib.th===id){S.ib.msgs=r.data||[];paintMsgs()}})}
function openThread(id){const b=S.ib;b.th=id;b.co=false;b.msgs=[];render();paintMsgs();if(b.ch)sb.removeChannel(b.ch);
loadMsgs(id);
b.ch=sb.channel('o'+id).on('postgres_changes',{event:'INSERT',schema:'public',table:'messages',filter:'offer=eq.'+id},p=>{if(!b.msgs.some(m=>m.id===p.new.id)){b.msgs.push(p.new);paintMsgs()}}).on('postgres_changes',{event:'UPDATE',schema:'public',table:'offers',filter:'id=eq.'+id},p=>{const o=b.offers.find(x=>x.id===id);if(o){const {listings,...rest}=p.new;Object.assign(o,rest);b.co=false;render();paintMsgs()}}).subscribe()}
// accept / decline / counter (or the buyer's new offer after a decline): the database checks whose turn it is and the amount
async function respond(act,amt){const b=S.ib,o=b.offers.find(x=>x.id===b.th);if(!o)return;
const buyerNew=act==='counter'&&(o.status==='declined'||o.status==='chat')&&o.buyer===S.u.id;
const r=buyerNew?await sb.rpc('make_offer',{lid:o.listing,amt}):await sb.rpc('respond_offer',{oid:b.th,act,amt:amt||null});
if(r.error){toast(needSql(r));return}
if(r.data)Object.assign(o,r.data);b.co=false;render();loadMsgs(b.th);if(amt)toast((buyerNew?t('sent'):u('coSent'))+' '+baht(amt))}
document.addEventListener('click',async e=>{const el=e.target.closest('[data-a]');if(!el||!sb)return;const a=el.dataset.a,id=el.dataset.id,b=S.ib;
if(a==='nav'&&id==='inbox'){b.th=null;loadOffers()}
else if(a==='thread')openThread(+id);
else if(a==='tback'){b.th=null;render();loadOffers()}
else if(a==='msg'){const i=$('#mi'),v=i.value.trim();if(!v)return;i.value='';const r=await sb.from('messages').insert({offer:b.th,body:v}).select().single();if(r.error)toast(needSql(r));else if(!b.msgs.some(m=>m.id===r.data.id)){b.msgs.push(r.data);paintMsgs()}}
else if(a==='cotog'){b.co=!b.co;render();paintMsgs();const i=$('#offv');if(i)i.focus()}
else if(a==='accept'||a==='decline')respond(a);
else if(a==='cosend'){const v=offVal();if(v)respond('counter',v)}
});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='mi'){const s=$('[data-a=msg]');if(s)s.click()}});

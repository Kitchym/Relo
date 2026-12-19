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
function offerSend(amount){const i=items.find(x=>x.id===S.d.id);S.d=null;
if(!i||!i.db){render();toast(u('sample'));return}
if(!S.u){S.v='account';render();toast(u('loginFirst'));return}
if(i.sellerId===S.u.id){render();toast(u('own'));return}
sb.from('offers').insert({listing:i.db,seller:i.sellerId,amount}).then(r=>{if(r.error){render();toast(r.error.message)}else{S.v='inbox';S.ib.th=null;render();loadOffers();toast(t('sent')+' '+baht(amount))}})}
function loadOffers(){if(!sb||!S.u)return;sb.from('offers').select('*,listings(title,price)').order('id',{ascending:false}).then(r=>{if(r.error)toast(r.error.message);S.ib.offers=r.data||[];if(S.v==='inbox'&&!S.ib.th)render()})}

// Whose move is it? pending = seller answers the buyer's offer; countered = buyer answers the seller's counteroffer
const myTurn=o=>(o.status==='pending'&&o.seller===S.u.id)||(o.status==='countered'&&o.buyer===S.u.id);
// one-line summary of where an offer stands, from my point of view
function offState(o){const sl=o.seller===S.u.id;
if(o.status==='accepted')return u('dealAt')+' '+baht(o.amount);
if(o.status==='declined')return u('st_declined')+' · '+baht(o.amount);
if(o.status==='countered')return (sl?u('youCo'):u('theyCo'))+' '+baht(o.counter)+' · '+(sl?u('buyerOff'):u('youOff'))+' '+baht(o.amount);
return (sl?u('recv'):u('youOff'))+' '+baht(o.amount)}
// the range a counteroffer can be in: seller goes between the buyer's offer and their own last price; buyer between their last offer and the seller's counter (never below 60% off)
function coRange(o){const p=o.listings?o.listings.price:0;return o.seller===S.u.id?[o.amount+1,(o.counter||p)-1]:[Math.max(o.amount+1,offMin(p)),o.counter-1]}

function inboxHTML(){const b=S.ib;if(!S.u)return `<div class="empty">${u('loginFirst')}<br><br><button class="btn" data-a="nav" data-id="account">${u('acct')}</button></div>`;
if(b.th)return threadHTML();
if(!b.offers.length)return `<h2>${u('inbox')}</h2><div class="empty">${u('noOff')}</div>`;
return `<h2>${u('inbox')}</h2><div style="display:flex;flex-direction:column;gap:8px">${b.offers.map(o=>`<button class="seller" style="text-align:left;width:100%" data-a="thread" data-id="${o.id}"><div style="flex:1"><b>${esc(o.listings?o.listings.title:'')}</b><div class="sub">${esc(offState(o))}</div></div>${myTurn(o)?`<span class="badge">${u('yourTurn')}</span>`:''}</button>`).join('')}</div>`}
function threadHTML(){const b=S.ib,o=b.offers.find(x=>x.id===b.th);if(!o)return '';const p=o.listings?o.listings.price:0,turn=myTurn(o),[lo,hi]=coRange(o);
const wait=(o.status==='pending'||o.status==='countered')&&!turn?`<div class="sub">${o.status==='pending'?u('waitSeller'):u('waitBuyer')}</div>`:'';
const take=o.status==='countered'?o.counter:o.amount;
return `<button class="btn o" data-a="tback">${t('back')}</button><h2 style="margin-top:12px">${esc(o.listings?o.listings.title:'')}</h2>
<div class="sub">${t('listP')} ${baht(p)}</div><div style="font-weight:600;margin-top:4px">${esc(offState(o))}</div>${wait}
${turn?`<div class="acts" style="margin:10px 0"><button class="btn" data-a="accept">${u('accept')} ${baht(take)}</button>${lo<=hi?`<button class="btn o" data-a="cotog" aria-expanded="${b.co}">${u('counter')}</button>`:''}<button class="btn o" data-a="decline">${u('decline')}</button></div>
${b.co&&lo<=hi?offBox(p,lo,hi,Math.round((lo+hi)/2),'cosend',u('sendCo')):''}`:''}
<div id="msgs" style="display:flex;flex-direction:column;gap:6px;margin:12px 0;min-height:120px"></div><div class="acts"><input id="mi" class="pi" style="flex:1;width:auto" placeholder="${u('typeMsg')}" maxlength="1000"><button class="btn" data-a="msg">${u('send')}</button></div>`}
function paintMsgs(){const e=$('#msgs');if(!e)return;const me=S.u.id;e.innerHTML=S.ib.msgs.map(m=>`<div style="align-self:${m.sender===me?'flex-end':'flex-start'};background:${m.sender===me?'var(--ac)':'var(--sf)'};color:${m.sender===me?'var(--on)':'var(--ink)'};border:1px solid var(--ln);border-radius:12px;padding:6px 12px;max-width:80%">${esc(m.body)}</div>`).join('')||`<div class="sub">${u('noMsg')}</div>`}
function openThread(id){const b=S.ib;b.th=id;b.co=false;b.msgs=[];render();paintMsgs();if(b.ch)sb.removeChannel(b.ch);
sb.from('messages').select('*').eq('offer',id).order('id').then(r=>{b.msgs=r.data||[];paintMsgs()});
b.ch=sb.channel('o'+id).on('postgres_changes',{event:'INSERT',schema:'public',table:'messages',filter:'offer=eq.'+id},p=>{if(!b.msgs.some(m=>m.id===p.new.id)){b.msgs.push(p.new);paintMsgs()}}).on('postgres_changes',{event:'UPDATE',schema:'public',table:'offers',filter:'id=eq.'+id},p=>{const o=b.offers.find(x=>x.id===id);if(o){const {listings,...rest}=p.new;Object.assign(o,rest);b.co=false;render();paintMsgs()}}).subscribe()}
// accept / decline / counter: one database function checks it's your turn and the amount is allowed
async function respond(act,amt){const b=S.ib,r=await sb.rpc('respond_offer',{oid:b.th,act,amt:amt||null});
if(r.error){toast(/respond_offer/.test(r.error.message)?u('needSql'):r.error.message);return}
const o=b.offers.find(x=>x.id===b.th);if(o&&r.data)Object.assign(o,r.data);b.co=false;render();paintMsgs();if(act==='counter')toast(u('coSent')+' '+baht(amt))}
document.addEventListener('click',async e=>{const el=e.target.closest('[data-a]');if(!el||!sb)return;const a=el.dataset.a,id=el.dataset.id,b=S.ib;
if(a==='nav'&&id==='inbox'){b.th=null;loadOffers()}
else if(a==='thread')openThread(+id);
else if(a==='tback'){b.th=null;render()}
else if(a==='msg'){const i=$('#mi'),v=i.value.trim();if(!v)return;i.value='';const r=await sb.from('messages').insert({offer:b.th,body:v}).select().single();if(r.error)toast(r.error.message);else if(!b.msgs.some(m=>m.id===r.data.id)){b.msgs.push(r.data);paintMsgs()}}
else if(a==='cotog'){b.co=!b.co;render();paintMsgs();const i=$('#offv');if(i)i.focus()}
else if(a==='accept'||a==='decline')respond(a);
else if(a==='cosend'){const v=offVal();if(v)respond('counter',v)}
});

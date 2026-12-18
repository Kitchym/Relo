/* Inbox: offers and live chat (needs Supabase) */
function offerSend(amount){const i=items.find(x=>x.id===S.d.id);S.d=null;
if(!i||!i.db){render();toast(u('sample'));return}
if(!S.u){S.v='account';render();toast(u('loginFirst'));return}
if(i.sellerId===S.u.id){render();toast(u('own'));return}
sb.from('offers').insert({listing:i.db,seller:i.sellerId,amount}).then(r=>{if(r.error){render();toast(r.error.message)}else{S.v='inbox';S.ib.th=null;render();loadOffers();toast(t('sent')+' ฿'+amount.toLocaleString())}})}
function loadOffers(){if(!sb||!S.u)return;sb.from('offers').select('*,listings(title)').order('id',{ascending:false}).then(r=>{if(r.error)toast(r.error.message);S.ib.offers=r.data||[];if(S.v==='inbox'&&!S.ib.th)render()})}
function inboxHTML(){const b=S.ib;if(!S.u)return `<div class="empty">${u('loginFirst')}<br><br><button class="btn" data-a="nav" data-id="account">${u('acct')}</button></div>`;
if(b.th)return threadHTML();
if(!b.offers.length)return `<h2>${u('inbox')}</h2><div class="empty">${u('noOff')}</div>`;
return `<h2>${u('inbox')}</h2><div style="display:flex;flex-direction:column;gap:8px">${b.offers.map(o=>`<button class="seller" style="text-align:left;width:100%" data-a="thread" data-id="${o.id}"><div><b>${esc(o.listings?o.listings.title:'')}</b><div class="sub">${o.buyer===S.u.id?u('youOff'):u('recv')} ฿${o.amount.toLocaleString()}, ${u('st_'+o.status)}</div></div></button>`).join('')}</div>`}
function threadHTML(){const b=S.ib,o=b.offers.find(x=>x.id===b.th);if(!o)return '';const sl=o.seller===S.u.id;
return `<button class="btn o" data-a="tback">${t('back')}</button><h2 style="margin-top:12px">${esc(o.listings?o.listings.title:'')}</h2><div class="sub">฿${o.amount.toLocaleString()}, ${u('st_'+o.status)}</div>${sl&&o.status==='pending'?`<div class="acts" style="margin:10px 0"><button class="btn" data-a="accept">${u('accept')}</button><button class="btn o" data-a="decline">${u('decline')}</button></div>`:''}<div id="msgs" style="display:flex;flex-direction:column;gap:6px;margin:12px 0;min-height:120px"></div><div class="acts"><input id="mi" class="pi" style="flex:1;width:auto" placeholder="${u('typeMsg')}" maxlength="1000"><button class="btn" data-a="msg">${u('send')}</button></div>`}
function paintMsgs(){const e=$('#msgs');if(!e)return;const me=S.u.id;e.innerHTML=S.ib.msgs.map(m=>`<div style="align-self:${m.sender===me?'flex-end':'flex-start'};background:${m.sender===me?'var(--ac)':'var(--sf)'};color:${m.sender===me?'var(--on)':'var(--ink)'};border:1px solid var(--ln);border-radius:12px;padding:6px 12px;max-width:80%">${esc(m.body)}</div>`).join('')||`<div class="sub">${u('noMsg')}</div>`}
function openThread(id){const b=S.ib;b.th=id;b.msgs=[];render();paintMsgs();if(b.ch)sb.removeChannel(b.ch);
sb.from('messages').select('*').eq('offer',id).order('id').then(r=>{b.msgs=r.data||[];paintMsgs()});
b.ch=sb.channel('o'+id).on('postgres_changes',{event:'INSERT',schema:'public',table:'messages',filter:'offer=eq.'+id},p=>{if(!b.msgs.some(m=>m.id===p.new.id)){b.msgs.push(p.new);paintMsgs()}}).on('postgres_changes',{event:'UPDATE',schema:'public',table:'offers',filter:'id=eq.'+id},p=>{const o=b.offers.find(x=>x.id===id);if(o){o.status=p.new.status;render();paintMsgs()}}).subscribe()}
document.addEventListener('click',async e=>{const el=e.target.closest('[data-a]');if(!el||!sb)return;const a=el.dataset.a,id=el.dataset.id,b=S.ib;
if(a==='nav'&&id==='inbox'){b.th=null;loadOffers()}
else if(a==='thread')openThread(+id);
else if(a==='tback'){b.th=null;render()}
else if(a==='msg'){const i=$('#mi'),v=i.value.trim();if(!v)return;i.value='';const r=await sb.from('messages').insert({offer:b.th,body:v}).select().single();if(r.error)toast(r.error.message);else if(!b.msgs.some(m=>m.id===r.data.id)){b.msgs.push(r.data);paintMsgs()}}
else if(a==='accept'||a==='decline'){const st=a==='accept'?'accepted':'declined',r=await sb.from('offers').update({status:st}).eq('id',b.th);if(r.error)toast(r.error.message);else{b.offers.find(o=>o.id===b.th).status=st;render();paintMsgs()}}
});

/* Message notifications (needs Supabase + login): unread counts per chat, and a live alert when a message arrives.
   What you've read is remembered on this device (localStorage 'relo_rd' = {chat id: last message id seen}).
   Alerts: a toast while you're on the page; a browser notification when Relo is in a background tab (if allowed). */
const NT={en:{ntOn:'Turn on notifications',ntHint:'Get a pop-up when someone messages you, even when Relo is in another tab.',ntOk:'Notifications are on',ntNo:'Notifications are blocked in your browser settings.',ntNew:'New message',ntNewN:'{n} new messages',ntNew1:'1 new message'},
th:{ntOn:'เปิดการแจ้งเตือน',ntHint:'รับการแจ้งเตือนเมื่อมีคนส่งข้อความถึงคุณ แม้เปิด Relo ไว้ในแท็บอื่น',ntOk:'เปิดการแจ้งเตือนแล้ว',ntNo:'การแจ้งเตือนถูกปิดในการตั้งค่าเบราว์เซอร์',ntNew:'ข้อความใหม่',ntNewN:'{n} ข้อความใหม่',ntNew1:'1 ข้อความใหม่'}};
const nt=k=>NT[L][k];
S.nt={un:{},ch:null,uid:null,seen:new Set(),max:0}; // unread count per chat, live channel, whose account it's for
const NT_TITLE=document.title;
let RD=(()=>{try{return JSON.parse(localStorage.getItem('relo_rd'))||{}}catch(e){return{}}})();
const rdSave=()=>{try{localStorage.setItem('relo_rd',JSON.stringify(RD))}catch(e){}};
const unTotal=()=>Object.values(S.nt.un).reduce((a,b)=>a+b,0); // unread messages, all chats
const unChats=()=>Object.keys(S.nt.un).filter(k=>S.nt.un[k]>0).length; // chats with something unread
const canNotify=()=>'Notification' in window;

// small red count: on the bottom Inbox tab it's the number of chats with unread messages; on each chat, its unread messages
const ntBadge=n=>n?`<span class="nb">${n>99?'99+':n}</span>`:'';
// update the counts on screen without redrawing the whole page (so nothing you're typing is lost)
function ntPaint(){const n=unChats(),b=document.querySelector('nav [data-id=inbox]');
if(b)b.innerHTML=u('inbox')+ntBadge(n);document.title=(n?`(${n}) `:'')+NT_TITLE;
if(S.v==='inbox'&&!S.ib.th&&!S.d){const g=$('#grid');if(g)g.innerHTML=inboxHTML()}}

// the open chat counts as read
function markRead(oid){const ms=S.ib.msgs,last=ms.length?ms[ms.length-1].id:0;
if(last>(RD[oid]||0)){RD[oid]=last;rdSave()}if(S.nt.un[oid]){delete S.nt.un[oid];ntPaint()}}

// count unread: messages from the other person newer than the last one you saw in that chat
async function ntLoad(){if(!sb||!S.u)return;await loadOffers();const r=await sb.from('messages').select('id,offer,sender').neq('sender',S.u.id).order('id');if(r.error)return;
const first=localStorage.getItem('relo_rd')===null,un={},wait=new Set(S.ib.offers.filter(myTurn).map(o=>o.id));
(r.data||[]).forEach(m=>{S.nt.seen.add(m.id);S.nt.max=Math.max(S.nt.max,m.id);
// first time on this device: start with everything read, except offers still waiting for your answer
if(first&&!wait.has(m.offer)){RD[m.offer]=Math.max(RD[m.offer]||0,m.id);return}
if(m.id>(RD[m.offer]||0)&&!(S.v==='inbox'&&S.ib.th===m.offer))un[m.offer]=(un[m.offer]||0)+1});
if(first)rdSave();S.nt.un=un;ntPaint()}

// backup for the live channel (phones often drop it): every 15s, fetch messages newer than the last one we know of
async function ntPoll(){if(!sb||!S.u||document.hidden||!S.nt.uid)return;
const r=await sb.from('messages').select('id,offer,sender,body').neq('sender',S.u.id).gt('id',S.nt.max).order('id');if(r.error||!r.data)return;r.data.forEach(ntNew)}
setInterval(ntPoll,15000);

// a new message arrived (from the live channel or the 15s check; each message is handled once)
function ntNew(m){if(!S.u||m.sender===S.u.id||S.nt.seen.has(m.id))return;S.nt.seen.add(m.id);S.nt.max=Math.max(S.nt.max,m.id);
const open=S.v==='inbox'&&S.ib.th===m.offer;
if(open&&!document.hidden){RD[m.offer]=Math.max(RD[m.offer]||0,m.id);rdSave()}else{S.nt.un[m.offer]=(S.nt.un[m.offer]||0)+1;ntPaint()}
const ev=m.body[0]==='§',alert=o=>{const title=(ev?'🏷️ ':'')+(o?chatNameText(o)+(o.listings?' · '+o.listings.title:''):'Relo'),body=m.body[0]==='§'?evText(m,o||{}):m.body;
if(document.hidden&&canNotify()&&Notification.permission==='granted'){const n=new Notification(title,{body,tag:'relo-'+m.offer});
n.onclick=()=>{window.focus();S.d=null;S.v='inbox';openThread(m.offer);n.close()}}
else if(!open)toast(`${ev?'':'💬 '}${title}: ${body.length>60?body.slice(0,60)+'…':body}`)};
const o=S.ib.offers.find(x=>x.id===m.offer);
// offer steps change the chat's status, and a brand-new chat isn't in the list yet: reload the list
if(!o||m.body[0]==='§')loadOffers().then(loadNames).then(()=>{alert(S.ib.offers.find(x=>x.id===m.offer));ntPaint()});else alert(o)}

// start / stop when you log in / out
function ntUser(){if(!sb)return;const id=S.u?S.u.id:null;if(id===S.nt.uid)return;
if(S.nt.ch)sb.removeChannel(S.nt.ch);S.nt={un:{},ch:null,uid:id,seen:new Set(),max:0};ntPaint();if(!id)return;
ntLoad();
S.nt.ch=sb.channel('nt-'+id).on('postgres_changes',{event:'INSERT',schema:'public',table:'messages'},p=>ntNew(p.new)).subscribe()}
// coming back to the tab: re-count, in case anything was missed while away
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&S.u){if(S.v==='inbox'&&S.ib.th)markRead(S.ib.th);ntLoad()}});

// inbox banner asking to allow browser notifications
const ntAsk=()=>canNotify()&&Notification.permission==='default'?`<div class="ntask"><div><b>🔔 ${nt('ntOn')}</b><div class="sub">${nt('ntHint')}</div></div><button class="btn" data-a="ntperm">${nt('ntOn')}</button></div>`:'';
document.addEventListener('click',e=>{const el=e.target.closest('[data-a=ntperm]');if(!el)return;
Notification.requestPermission().then(p=>{toast(p==='granted'?nt('ntOk'):nt('ntNo'));ntPaint()})});
// next to the Inbox heading: total unread messages
const ntHead=()=>{const n=unTotal();return n?`<span class="nthead">${n===1?nt('ntNew1'):nt('ntNewN').replace('{n}',n)}</span>`:''};

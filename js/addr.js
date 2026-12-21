/* Delivery addresses (Account > Addresses, and "Deliver to" at checkout).
   - Private table 'addresses' (upgrade-addresses.sql): only the owner can read it.
   - Postcode autofill: Thai subdistricts/districts/provinces from github.com/kongvut/thai-province-data (MIT),
     loaded only when the address form opens.
   - Optional map pin: OpenStreetMap + Leaflet (free, no key). Only the area (subdistrict, district, province)
     is sent to OpenStreetMap's search to centre the map, never the house number, name or phone. */
const AD={en:{addrs:'Addresses',addrSub:'Where your orders get delivered',addrN:'{n} saved',addrNone:'No addresses yet',add:'+ Add an address',editA:'Edit address',newA:'New address',
fname:'Full name',phone:'Phone',pc:'Postcode',pcPh:'5 digits',sub:'Subdistrict',pickSub:'Choose subdistrict',dist:'District',prov:'Province',line:'House no., building, street',linePh:'e.g. 99/1 Soi Ari 4, Phahonyothin Rd',
pcLoading:'Finding your area…',pcNone:'No area found for this postcode.',pcFail:'Couldn\'t load the postcode list. Check your connection.',
pin:'📍 Pin on map (optional)',pinHide:'Hide map',pinHelp:'Drag the pin or tap the map to mark your door. Helps couriers find you.',pinSet:'Pinned',myLoc:'Use my location',locFail:'Couldn\'t get your location.',
def:'Use as my default address',defTag:'Default',setDef:'Make default',edit:'Edit',del:'Delete',delQ:'Delete this address?',save:'Save address',saved:'Address saved',
bad:'Fill in name, phone (9–10 digits), postcode, subdistrict and address.',needSql:'Addresses need a database update: run upgrade-addresses.sql in Supabase.',
shipTo:'Deliver to',change:'Change',loginAddr:'Log in to choose a delivery address.',addFirst:'+ Add a delivery address',priv:'🔒 Only you can see your addresses.'},
th:{addrs:'ที่อยู่',addrSub:'ที่อยู่สำหรับจัดส่ง',addrN:'บันทึกไว้ {n} ที่',addrNone:'ยังไม่มีที่อยู่',add:'+ เพิ่มที่อยู่',editA:'แก้ไขที่อยู่',newA:'ที่อยู่ใหม่',
fname:'ชื่อ-นามสกุล',phone:'เบอร์โทร',pc:'รหัสไปรษณีย์',pcPh:'5 หลัก',sub:'ตำบล/แขวง',pickSub:'เลือกตำบล/แขวง',dist:'อำเภอ/เขต',prov:'จังหวัด',line:'บ้านเลขที่ อาคาร ถนน',linePh:'เช่น 99/1 ซอยอารีย์ 4 ถนนพหลโยธิน',
pcLoading:'กำลังค้นหาพื้นที่…',pcNone:'ไม่พบพื้นที่ของรหัสไปรษณีย์นี้',pcFail:'โหลดรายการรหัสไปรษณีย์ไม่ได้ ตรวจสอบอินเทอร์เน็ต',
pin:'📍 ปักหมุดบนแผนที่ (ไม่บังคับ)',pinHide:'ซ่อนแผนที่',pinHelp:'ลากหมุดหรือแตะแผนที่ตรงหน้าบ้านคุณ ช่วยให้คนส่งของหาเจอ',pinSet:'ปักหมุดแล้ว',myLoc:'ใช้ตำแหน่งของฉัน',locFail:'หาตำแหน่งของคุณไม่ได้',
def:'ตั้งเป็นที่อยู่หลัก',defTag:'ที่อยู่หลัก',setDef:'ตั้งเป็นที่อยู่หลัก',edit:'แก้ไข',del:'ลบ',delQ:'ลบที่อยู่นี้?',save:'บันทึกที่อยู่',saved:'บันทึกที่อยู่แล้ว',
bad:'กรอกชื่อ เบอร์โทร (9–10 หลัก) รหัสไปรษณีย์ ตำบล และที่อยู่ให้ครบ',needSql:'ต้องอัปเดตฐานข้อมูลก่อน: รัน upgrade-addresses.sql ใน Supabase',
shipTo:'จัดส่งที่',change:'เปลี่ยน',loginAddr:'เข้าสู่ระบบเพื่อเลือกที่อยู่จัดส่ง',addFirst:'+ เพิ่มที่อยู่จัดส่ง',priv:'🔒 มีแค่คุณที่เห็นที่อยู่ของคุณ'}};
const ad=k=>AD[L][k];
S.ads=null;  // your saved addresses (null = not loaded)
S.af=null;   // the address form while you fill it in
S.adSel=null;// address picked at checkout
S.adRet=null;// where to go back to after adding an address from checkout

/* ---------- postcode list ---------- */
const GEO_URL='https://cdn.jsdelivr.net/gh/kongvut/thai-province-data@5c6c1085ab91656d502fe2b3295152f2f6cbee0c/api/latest/';
let GEO=null; // postcode -> [{s:{th,en}, d:{th,en}, p:{th,en}}]
function geoLoad(){if(GEO)return Promise.resolve(GEO);if(!geoLoad.p)geoLoad.p=Promise.all(['sub_district','district','province'].map(f=>fetch(GEO_URL+f+'.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json()})))
.then(([s,d,p])=>{const P=new Map(p.map(x=>[x.id,x.name])),D=new Map(d.map(x=>[x.id,x])),z={};
s.forEach(x=>{const dd=D.get(x.district_id);if(x.deleted_at||!dd||!x.zip_code)return;(z[x.zip_code]=z[x.zip_code]||[]).push({s:x.name,d:dd.name,p:P.get(dd.province_id)})});return GEO=z})
.catch(e=>{geoLoad.p=null;throw e});return geoLoad.p}
const nmL=n=>n?(L==='th'?n.th:n.en||n.th):'';
// look up the typed postcode; one match fills in by itself, several give a choice of subdistrict
async function pcLookup(){const f=S.af;f.opts=null;f.pcMsg='';f.pick=null;if(!/^\d{5}$/.test(f.postcode||'')){render();return}
f.pcMsg=ad('pcLoading');render();
try{const z=await geoLoad(),o=z[+f.postcode]||[];if(S.af!==f)return;f.opts=o;f.pcMsg=o.length?'':ad('pcNone');if(o.length===1)f.pick=0}catch(e){f.pcMsg=ad('pcFail')}
render();const s=$('[data-ad=pick]');if(s&&f.opts&&f.opts.length>1)s.focus()}

/* ---------- loading and saving ---------- */
async function adLoad(){if(!sb||!S.u)return;const r=await sb.from('addresses').select('*').order('is_default',{ascending:false}).order('id');
S.adErr=r.error?(/relation|does not exist|schema cache|PGRST205/i.test(r.error.message+' '+(r.error.code||''))?ad('needSql'):r.error.message):'';S.ads=r.data||[];
if(S.adSel&&!S.ads.some(a=>a.id===S.adSel))S.adSel=null;render()}
const adText=a=>`${esc(a.line)}, ${esc(L==='en'&&a.area_en?a.area_en:`${a.subdistrict} ${a.district} ${a.province}`)} ${esc(a.postcode)}`;
function adNew(a){const x=a||{};S.af={id:x.id||null,name:x.name||'',phone:x.phone||'',postcode:x.postcode||'',line:x.line||'',lat:x.lat||null,lng:x.lng||null,is_default:a?x.is_default:!(S.ads&&S.ads.length),
 opts:x.id?[{s:{th:x.subdistrict,en:''},d:{th:x.district,en:''},p:{th:x.province,en:''},en:x.area_en}]:null,pick:x.id?0:null,mapOn:!!x.lat}}
// check the form in S.af; returns the address to save, or null if something is missing
function adRow(){const f=S.af,o=f.opts&&f.pick!=null?f.opts[f.pick]:null,phone=(f.phone||'').replace(/[\s-]/g,'');
if(!f.name.trim()||!/^\+?\d{9,14}$/.test(phone)||!/^\d{5}$/.test(f.postcode)||!o||!f.line.trim())return null;
return {name:f.name.trim(),phone,postcode:f.postcode,line:f.line.trim(),subdistrict:o.s.th,district:o.d.th,province:o.p.th,
 area_en:o.en||(o.s.en?`${o.s.en}, ${o.d.en}, ${o.p.en}`:null),lat:f.lat,lng:f.lng,is_default:!!f.is_default}}
async function adSave(){const f=S.af,row=adRow();if(!row){toast(ad('bad'));return}
const r=f.id?await sb.from('addresses').update(row).eq('id',f.id).select().single():await sb.from('addresses').insert(row).select().single();
if(r.error){toast(/relation|does not exist|schema cache|PGRST205/i.test(r.error.message+' '+(r.error.code||''))?ad('needSql'):r.error.message);return}
if(row.is_default)await sb.from('addresses').update({is_default:false}).neq('id',r.data.id); // only one default
S.af=null;toast(ad('saved'));
if(S.adRet){const b=S.adRet;S.adRet=null;S.adSel=r.data.id;S.v=b.v;S.d=b.d;S.bkPay=b.bkPay;S.as=null}else S.as='addr';
await adLoad()}

/* ---------- Account > Addresses ---------- */
function addrListHTML(){if(S.ads===null){adLoad();return `${acBack()}<h2 style="margin-top:12px">${ad('addrs')}</h2><div class="empty">…</div>`}
return `${acBack()}<h2 style="margin-top:12px">${ad('addrs')}</h2><div class="sub" style="margin-bottom:8px">${ad('priv')}</div>${S.adErr?`<div class="er">${esc(S.adErr)}</div>`:''}
<div class="mylist">${S.ads.map(a=>`<div class="adcard${a.is_default?' def':''}"><div class="lin"><b>${esc(a.name)} · ${esc(a.phone)}${a.is_default?` <span class="badge">${ad('defTag')}</span>`:''}${a.lat?` <span class="stc">${ad('pinSet')}</span>`:''}</b><span class="sub">${adText(a)}</span></div>
<div class="myacts"><button class="chip" data-a="adedit" data-id="${a.id}">${ad('edit')}</button>${a.is_default?'':`<button class="chip" data-a="addef" data-id="${a.id}">${ad('setDef')}</button>`}<button class="chip mydel" data-a="addel" data-id="${a.id}">${ad('del')}</button></div></div>`).join('')}</div>
${S.adErr?'':`<button class="btn" style="width:100%;margin-top:12px" data-a="adadd">${ad('add')}</button>`}`}

/* ---------- the address form ---------- */
// the fields, also used by the seller setup (verify.js)
const adName=lab=>`<label>${lab}<input data-ad="name" autocomplete="name" maxlength="80" value="${esc(S.af.name)}"></label>`;
const adPhone=()=>`<label>${ad('phone')}<input data-ad="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="15" placeholder="08x xxx xxxx" value="${esc(S.af.phone)}"></label>`;
function adArea(){const f=S.af,o=f.opts,one=o&&f.pick!=null?o[f.pick]:null;return `<label>${ad('pc')}<input data-ad="postcode" inputmode="numeric" autocomplete="postal-code" maxlength="5" placeholder="${ad('pcPh')}" value="${esc(f.postcode)}"></label>
${f.pcMsg?`<div class="sub">${esc(f.pcMsg)}</div>`:''}
${o&&o.length>1?`<label>${ad('sub')}<select data-ad="pick"><option value="">${ad('pickSub')}</option>${o.map((x,k)=>`<option value="${k}"${k===f.pick?' selected':''}>${esc(nmL(x.s))}</option>`).join('')}</select></label>`:''}
${one?`<div class="adarea">${o.length===1?`<div><span class="sub">${ad('sub')}</span><b>${esc(nmL(one.s))}</b></div>`:''}<div><span class="sub">${ad('dist')}</span><b>${esc(nmL(one.d))}</b></div><div><span class="sub">${ad('prov')}</span><b>${esc(nmL(one.p))}</b></div></div>`:''}
<label>${ad('line')}<textarea data-ad="line" rows="2" maxlength="200" autocomplete="street-address" placeholder="${ad('linePh')}">${esc(f.line)}</textarea></label>
<div class="adpin">${f.mapOn?`<div class="sub">${ad('pinHelp')}</div><div id="admap" class="admap"></div><div class="myacts"><button class="chip" data-a="adloc">📍 ${ad('myLoc')}</button><button class="chip" data-a="adpin">${ad('pinHide')}</button></div>`:`<button class="btn o" data-a="adpin">${ad('pin')}${f.lat?' ✓':''}</button>`}</div>`}
function addrFormHTML(){if(!S.af)adNew();const f=S.af,back=S.adRet?`<button class="btn o" data-a="adcancel">${t('back')}</button>`:`<button class="btn o" data-a="acgo" data-id="addr">${t('back')}</button>`;
setTimeout(adMapInit); // draw the map after the page is drawn
return `${back}<h2 style="margin-top:12px">${f.id?ad('editA'):ad('newA')}</h2><div class="form">
${adName(ad('fname'))}
${adPhone()}
${adArea()}
<label class="chk"><input type="checkbox" data-ad="is_default"${f.is_default?' checked':''}> ${ad('def')}</label>
<div class="sub">${ad('priv')}</div>
<button class="btn" data-a="adsave">${ad('save')}</button></div>`}

/* ---------- map pin (Leaflet + OpenStreetMap) ---------- */
function leafletLoad(){if(window.L&&window.L.map)return Promise.resolve(window.L);if(leafletLoad.p)return leafletLoad.p;
const css=document.createElement('link');Object.assign(css,{rel:'stylesheet',href:'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css',integrity:'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=',crossOrigin:''});document.head.appendChild(css);
return leafletLoad.p=new Promise((res,rej)=>{const s=document.createElement('script');Object.assign(s,{src:'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js',integrity:'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=',crossOrigin:''});
s.onload=()=>res(window.L);s.onerror=()=>{leafletLoad.p=null;rej()};document.head.appendChild(s)})}
// centre of the chosen area, from OpenStreetMap's search (area only, never the house number)
async function areaCentre(o){try{const q=`${o.s.th} ${o.d.th} ${o.p.th}`;const r=await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=th&q='+encodeURIComponent(q));const j=await r.json();if(j[0])return [+j[0].lat,+j[0].lon]}catch(e){}return null}
async function adMapInit(){const el=$('#admap'),f=S.af;if(!el||!f||el.dataset.on)return;el.dataset.on=1;
let LF;try{LF=await leafletLoad()}catch(e){el.textContent='Map unavailable';return}
if(!document.body.contains(el))return;
let c=f.lat?[f.lat,f.lng]:null,z=17;const o=f.opts&&f.pick!=null?f.opts[f.pick]:null;
if(!c){c=(o&&await areaCentre(o))||[13.7563,100.5018];z=o?15:11}
if(!document.body.contains(el))return;
const m=LF.map(el).setView(c,z);LF.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap'}).addTo(m);
const mk=LF.marker(c,{draggable:true}).addTo(m),put=ll=>{f.lat=+ll.lat.toFixed(6);f.lng=+ll.lng.toFixed(6);mk.setLatLng(ll)};
if(f.lat)put({lat:f.lat,lng:f.lng});mk.on('dragend',()=>put(mk.getLatLng()));m.on('click',e=>put(e.latlng));el._m=m;el._put=put}

/* ---------- checkout: "Deliver to" ---------- */
function shipTo(){const h=`<div class="sub">${ad('shipTo')}</div>`;
if(!S.u)return h+`<div class="shipto"><span class="sub">${ad('loginAddr')}</span><button class="btn o" data-a="nav" data-id="account">${u('login')}</button></div>`;
if(S.ads===null){adLoad();return h+`<div class="shipto">…</div>`}
if(!S.ads.length)return h+`<button class="btn o" style="width:100%" data-a="adfromco">${ad('addFirst')}</button>`;
const a=S.ads.find(x=>x.id===S.adSel)||S.ads[0];S.adSel=a.id;
return h+`<div class="shipto"><div class="lin"><b>${esc(a.name)} · ${esc(a.phone)}</b><span class="sub">${adText(a)}</span></div></div>
<div class="myacts">${S.ads.length>1?`<select class="adsel" data-a="adsel" aria-label="${ad('change')}">${S.ads.map(x=>`<option value="${x.id}"${x.id===a.id?' selected':''}>${esc(x.name)} · ${esc(x.line.slice(0,24))}…</option>`).join('')}</select>`:''}<button class="chip" data-a="adfromco">${ad('add')}</button></div>`}

/* ---------- events ---------- */
document.addEventListener('click',async e=>{const el=e.target.closest('[data-a]');if(!el)return;const a=el.dataset.a,id=+el.dataset.id;
if(a==='acgo'&&el.dataset.id==='addr'){S.af=null;if(S.ads===null)adLoad()}
else if(a==='adadd'){adNew();S.as='addrEdit';render();scrollTo(0,0)}
else if(a==='adedit'){adNew(S.ads.find(x=>x.id===id));S.as='addrEdit';render();scrollTo(0,0)}
else if(a==='addel'){if(!confirm(ad('delQ')))return;const r=await sb.from('addresses').delete().eq('id',id);if(r.error)toast(r.error.message);else adLoad()}
else if(a==='addef'){await sb.from('addresses').update({is_default:false}).neq('id',id);await sb.from('addresses').update({is_default:true}).eq('id',id);adLoad()}
else if(a==='adsave')adSave();
else if(a==='adpin'){S.af.mapOn=!S.af.mapOn;render()}
else if(a==='adloc'){if(!navigator.geolocation){toast(ad('locFail'));return}navigator.geolocation.getCurrentPosition(p=>{const m=$('#admap');if(m&&m._put){const ll={lat:p.coords.latitude,lng:p.coords.longitude};m._put(ll);m._m.setView([ll.lat,ll.lng],18)}},()=>toast(ad('locFail')),{enableHighAccuracy:true,timeout:10000})}
// from checkout: add an address, then come back to the same checkout
else if(a==='adfromco'){S.adRet={v:S.v,d:S.d,bkPay:S.bkPay};adNew();S.d=null;S.v='account';S.as='addrEdit';render();scrollTo(0,0)}
else if(a==='adcancel'){const b=S.adRet;S.adRet=null;S.af=null;S.as=null;S.v=b.v;S.d=b.d;S.bkPay=b.bkPay;render()}});
document.addEventListener('input',e=>{const k=e.target.dataset.ad;if(!k||!S.af)return;const f=S.af;
if(k==='is_default'){f.is_default=e.target.checked;return}
if(k==='pick'){f.pick=e.target.value===''?null:+e.target.value;render();return}
if(k==='postcode'){const v=e.target.value.replace(/\D/g,'').slice(0,5);if(v!==e.target.value)e.target.value=v;const was=f.postcode;f.postcode=v;if(v.length===5&&v!==was)pcLookup();else if(v.length<5&&f.opts){f.opts=null;f.pick=null;f.pcMsg='';render();const i=$('[data-ad=postcode]');if(i){i.focus();i.setSelectionRange(v.length,v.length)}}return}
f[k]=e.target.value});
document.addEventListener('change',e=>{if(e.target.dataset.a==='adsel'){S.adSel=+e.target.value;render()}});
// leaving the account area drops the address form; logging out forgets your addresses
document.addEventListener('click',e=>{const n=e.target.closest('[data-a=logout]');if(n){S.ads=null;S.af=null;S.adSel=null}},true);

/* Description fields on the sell form, and editing a listing you already posted (S.f.edit = its id). */
const ED={en:{editT:'Edit listing',edit:'Edit',save:'Save changes',cancel:'Cancel',saved:'Changes saved',desc:'Description',descPh:'How it fits, the fabric, how often you\'ve worn it, why you\'re selling…',meas:'Measurements',flaws:'Flaws',flawsPh:'Stains, holes, fading, missing buttons. Leave empty if there are none.',
m_top:'e.g. chest 52 cm, length 70 cm, shoulders 45 cm',m_bot:'e.g. waist 76 cm, hips 98 cm, length 100 cm',m_dress:'e.g. chest 88 cm, waist 72 cm, length 110 cm',m_shoe:'e.g. insole 26 cm',m_other:'e.g. 30 × 25 × 10 cm'},
th:{editT:'แก้ไขรายการ',edit:'แก้ไข',save:'บันทึกการแก้ไข',cancel:'ยกเลิก',saved:'บันทึกแล้ว',desc:'รายละเอียด',descPh:'ใส่แล้วทรงเป็นอย่างไร เนื้อผ้า ใส่กี่ครั้ง ทำไมถึงขาย…',meas:'ขนาดที่วัดได้',flaws:'ตำหนิ',flawsPh:'รอยเปื้อน รู สีซีด กระดุมหาย เว้นว่างไว้ถ้าไม่มี',
m_top:'เช่น อก 52 ซม. ยาว 70 ซม. ไหล่ 45 ซม.',m_bot:'เช่น เอว 76 ซม. สะโพก 98 ซม. ยาว 100 ซม.',m_dress:'เช่น อก 88 ซม. เอว 72 ซม. ยาว 110 ซม.',m_shoe:'เช่น พื้นใน 26 ซม.',m_other:'เช่น 30 × 25 × 10 ซม.'}};
const ed=k=>ED[L][k];
const measPh=c=>ed(['tops','outerwear'].includes(c)?'m_top':['pants','shorts','skirts'].includes(c)?'m_bot':c==='dresses'?'m_dress':c==='shoes'?'m_shoe':'m_other');
const descFields=f=>`<label>${ed('desc')}<textarea data-f="desc" rows="4" maxlength="1000" placeholder="${ed('descPh')}">${esc(f.desc||'')}</textarea></label>
<label>${ed('meas')}<input data-f="meas" maxlength="200" placeholder="${measPh(f.cat)}" value="${esc(f.meas||'')}"></label>
<label>${ed('flaws')}<textarea data-f="flaws" rows="2" maxlength="300" placeholder="${ed('flawsPh')}">${esc(f.flaws||'')}</textarea></label>`;
const txtOf=f=>({desc:(f.desc||'').trim(),meas:(f.meas||'').trim(),flaws:(f.flaws||'').trim()});
S.f0=null; // a half-written new listing, kept while you edit another one
function editStart(i){if(!S.f.edit)S.f0=S.f;
S.f={edit:i.id,title:i.en,price:i.price,cat:i.cat,size:i.size,cond:i.cond,g:i.g,clr:i.clr,brand:i.brand==='—'?'':i.brand,other:i.brand!=='—'&&!!BR.length&&!brFind(i.brand),ps:psOf(i),loc:i.loc,photos:[...photosOf(i)],desc:i.de||'',meas:i.meas||'',flaws:i.flaws||''};
pgClose();S.v='sell';render();scrollTo(0,0)}
function editEnd(){if(S.f.edit){S.f=S.f0||DF();S.f0=null}}
async function editSave(){const f=S.f,i=items.find(x=>x.id===f.edit);if(!i||f.busy)return;
const title=f.title.trim(),price=Math.round(+f.price),info={brand:(f.brand||'').trim()||'—',cat:f.cat,size:f.size,cond:f.cond,g:f.g,clr:f.clr,loc:f.loc||i.loc,ps:psOf(f),...txtOf(f)};
let photos=f.photos||[];
if(i.db){f.busy=true;render();const fail=m=>{f.busy=false;if(S.f===f)render();toast(m)};
try{photos=await phUpload(photos)}catch(e){fail(phErr(e));return}
// start from the row as it is now, so an order that just marked it sold isn't undone
const cur=await sb.from('listings').select('data').eq('id',i.db).maybeSingle();if(cur.error||!cur.data){fail(cur.error?cur.error.message:pg('gone'));return}
const data={...cur.data.data,...info,photos},r=await sb.from('listings').update({title,price,data}).eq('id',i.db);if(r.error){fail(r.error.message);return}
const drop=photosOf(i).filter(p=>!photos.includes(p)).map(p=>(p.split('/object/public/photos/')[1]||'')).filter(Boolean);if(drop.length)sb.storage.from('photos').remove(drop);
i.raw=data;i.sold=!!data.sold;f.busy=false}
const {desc,...rest}=info;Object.assign(i,rest,{en:title,th:title,price,de:desc,dt:desc,photos});
if(S.f===f){editEnd();if(S.v==='sell'&&!pageHTML()){S.v='mine';S.mt='sale';urlSync();S.d={id:i.id,m:'view'};render();scrollTo(0,0)}else render()}else render();
toast(ed('saved'))}
// the Sell tab always starts a new listing (capture: before the page is redrawn)
document.addEventListener('click',e=>{if(e.target.closest('[data-a=nav],[data-a=mode]'))editEnd()},true);
document.addEventListener('click',e=>{const el=e.target.closest('[data-a=myedit],[data-a=edcancel]');if(!el)return;
if(el.dataset.a==='edcancel'){const id=S.f.edit;editEnd();S.v='mine';urlSync();S.d={id,m:'view'};render();scrollTo(0,0);return}
const i=items.find(x=>x.id===+el.dataset.id);if(i&&isMine(i)&&!i.sold)editStart(i)});

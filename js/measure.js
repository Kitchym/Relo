/* Measurements: separate boxes that change with the type of clothing (in cm, measured lying flat).
   Saved on the listing as data.mz = {chest:52, length:70, …}; data.meas keeps any extra notes (older listings only have that). */
const MZ={tops:['chest','length','shoulder','sleeve'],outerwear:['chest','length','shoulder','sleeve'],dresses:['chest','waist','hips','length'],
pants:['waist','hips','rise','inseam','hem'],shorts:['waist','hips','rise','inseam'],skirts:['waist','hips','length'],shoes:['insole','width'],bags:['bw','bh','bd','strap']};
const MZT={en:{prc:'Price Suggestion',prcT:'Price Suggestion is still being built. Soon Relo will suggest a price from similar items.',optional:'optional',nAdded:'{n} added',auto:'Auto Measure',soon:'Coming soon',autoT:'Auto Measure is still being built. Soon you\'ll be able to measure from a photo.',flat:'In cm, with the item lying flat. Fill in what you can.',notes:'Other notes',notesPh:'e.g. stretchy waist, runs small',cm:'cm',
chest:'Chest (armpit to armpit)',length:'Length',shoulder:'Shoulders',sleeve:'Sleeve',waist:'Waist',hips:'Hips',rise:'Rise',inseam:'Inside leg',hem:'Leg opening',insole:'Insole length',width:'Width',bw:'Width',bh:'Height',bd:'Depth',strap:'Strap drop'},
th:{prc:'แนะนำราคา',prcT:'ฟีเจอร์แนะนำราคากำลังพัฒนา เร็วๆ นี้ Relo จะแนะนำราคาจากสินค้าที่คล้ายกัน',optional:'ไม่บังคับ',nAdded:'กรอกแล้ว {n}',auto:'วัดขนาดอัตโนมัติ',soon:'เร็วๆ นี้',autoT:'ฟีเจอร์วัดขนาดอัตโนมัติกำลังพัฒนา เร็วๆ นี้จะวัดจากรูปได้',flat:'หน่วยเป็นซม. วัดตอนวางราบ กรอกเท่าที่วัดได้',notes:'หมายเหตุอื่นๆ',notesPh:'เช่น เอวยืดได้ ไซส์เล็กกว่าป้าย',cm:'ซม.',
chest:'อก (รักแร้ถึงรักแร้)',length:'ความยาว',shoulder:'ไหล่',sleeve:'แขน',waist:'เอว',hips:'สะโพก',rise:'เป้า',inseam:'ความยาวขาด้านใน',hem:'ปลายขา',insole:'ความยาวพื้นใน',width:'ความกว้าง',bw:'กว้าง',bh:'สูง',bd:'ลึก',strap:'ความยาวสายสะพาย'}};
const mz=k=>MZT[L][k];
// only the boxes for this type of clothing, with a sensible number in them
const mzOf=(cat,v)=>{const o={};(MZ[cat]||[]).forEach(k=>{const n=Math.round(+((v||{})[k])*2)/2;if(n>0&&n<=300)o[k]=n});return o};
// starts folded away; opens by itself if something is already filled in
const mzOpen=f=>f.mzo!=null?f.mzo:!!(Object.keys(mzOf(f.cat,f.mz)).length||f.meas);
const foldBtn=(k,open,label,note)=>`<button type="button" class="fold" data-a="fold" data-id="${k}" aria-expanded="${open}"><span class="ocar" aria-hidden="true">▸</span><b>${label}</b>${note?`<span class="sub">${note}</span>`:''}</button>`;
const mzFields=f=>{const ks=MZ[f.cat]||[],v=f.mz||{},open=mzOpen(f),n=Object.keys(mzOf(f.cat,f.mz)).length;return `<fieldset class="mzset${open?' open':''}"><div class="mzhead"><legend class="vh">${ed('meas')}</legend>${foldBtn('mzo',open,ed('meas'),n?mz('nAdded').replace('{n}',n):mz('optional'))}${f.cat==='tops'?`<button type="button" class="mzauto amgo" data-a="amopen">📷 ${mz('auto')}</button>`:`<button type="button" class="mzauto" data-a="mzauto" aria-disabled="true" title="${mz('autoT')}">🔒 ${mz('auto')}<span>${mz('soon')}</span></button>`}</div>${open?`<div class="sub">${mz('flat')}</div>
${ks.length?`<div class="mzgrid">${ks.map(k=>`<label>${mz(k)}<span class="mzin"><input data-mz="${k}" type="number" inputmode="decimal" min="0" max="300" step="0.5" value="${esc(v[k]==null?'':v[k])}"><i>${mz('cm')}</i></span></label>`).join('')}</div>`:''}
<label>${mz('notes')}<input data-f="meas" maxlength="200" placeholder="${mz('notesPh')}" value="${esc(f.meas||'')}"></label>`:''}</fieldset>`};
document.addEventListener('click',e=>{const el=e.target.closest('[data-a=fold]');if(!el)return;const k=el.dataset.id,f=S.f;f[k]=el.getAttribute('aria-expanded')!=='true';const y=scrollY;render();scrollTo(0,y)});
// on the listing page
const mzShow=i=>{const v=mzOf(i.cat,i.mz),ks=Object.keys(v);if(!ks.length&&!i.meas)return '';
return `<div class="dsec"><h3>${pg('meas')}</h3>${ks.length?`<div class="mzlist">${ks.map(k=>`<span>${mz(k)}<b>${v[k]} ${mz('cm')}</b></span>`).join('')}</div>`:''}${i.meas?`<p>${esc(i.meas)}</p>`:''}</div>`};
document.addEventListener('click',e=>{if(e.target.closest('[data-a=mzauto]'))toast(mz('autoT'));const p=e.target.closest('[data-a=prcsug]');if(p){e.preventDefault();toast(mz('prcT'))}});
// a greyed-out "coming soon" button
const lockBtn=(a,label,tip)=>`<button type="button" class="mzauto" data-a="${a}" aria-disabled="true" title="${tip}">🔒 ${label}<span>${mz('soon')}</span></button>`;
document.addEventListener('input',e=>{const k=e.target.dataset.mz;if(k)S.f.mz={...(S.f.mz||{}),[k]:e.target.value}});

/* Measurements: separate boxes that change with the type of clothing (in cm, measured lying flat).
   Saved on the listing as data.mz = {chest:52, length:70, …}; data.meas keeps any extra notes (older listings only have that). */
const MZ={tops:['chest','length','shoulder','sleeve'],outerwear:['chest','length','shoulder','sleeve'],dresses:['chest','waist','hips','length'],
pants:['waist','hips','rise','inseam','hem'],shorts:['waist','hips','rise','inseam'],skirts:['waist','hips','length'],shoes:['insole','width'],bags:['bw','bh','bd','strap']};
const MZT={en:{auto:'Auto measure',soon:'Coming soon',autoT:'Auto measure is still being built. Soon you\'ll be able to measure from a photo.',flat:'In cm, with the item lying flat. Fill in what you can.',notes:'Other notes',notesPh:'e.g. stretchy waist, runs small',cm:'cm',
chest:'Chest (armpit to armpit)',length:'Length',shoulder:'Shoulders',sleeve:'Sleeve',waist:'Waist',hips:'Hips',rise:'Rise',inseam:'Inside leg',hem:'Leg opening',insole:'Insole length',width:'Width',bw:'Width',bh:'Height',bd:'Depth',strap:'Strap drop'},
th:{auto:'วัดขนาดอัตโนมัติ',soon:'เร็วๆ นี้',autoT:'ฟีเจอร์วัดขนาดอัตโนมัติกำลังพัฒนา เร็วๆ นี้จะวัดจากรูปได้',flat:'หน่วยเป็นซม. วัดตอนวางราบ กรอกเท่าที่วัดได้',notes:'หมายเหตุอื่นๆ',notesPh:'เช่น เอวยืดได้ ไซส์เล็กกว่าป้าย',cm:'ซม.',
chest:'อก (รักแร้ถึงรักแร้)',length:'ความยาว',shoulder:'ไหล่',sleeve:'แขน',waist:'เอว',hips:'สะโพก',rise:'เป้า',inseam:'ความยาวขาด้านใน',hem:'ปลายขา',insole:'ความยาวพื้นใน',width:'ความกว้าง',bw:'กว้าง',bh:'สูง',bd:'ลึก',strap:'ความยาวสายสะพาย'}};
const mz=k=>MZT[L][k];
// only the boxes for this type of clothing, with a sensible number in them
const mzOf=(cat,v)=>{const o={};(MZ[cat]||[]).forEach(k=>{const n=Math.round(+((v||{})[k])*2)/2;if(n>0&&n<=300)o[k]=n});return o};
const mzFields=f=>{const ks=MZ[f.cat]||[],v=f.mz||{};return `<fieldset class="mzset"><div class="mzhead"><legend>${ed('meas')}</legend><button type="button" class="mzauto" data-a="mzauto" aria-disabled="true" title="${mz('autoT')}">🔒 ${mz('auto')}<span>${mz('soon')}</span></button></div><div class="sub">${mz('flat')}</div>
${ks.length?`<div class="mzgrid">${ks.map(k=>`<label>${mz(k)}<span class="mzin"><input data-mz="${k}" type="number" inputmode="decimal" min="0" max="300" step="0.5" value="${esc(v[k]==null?'':v[k])}"><i>${mz('cm')}</i></span></label>`).join('')}</div>`:''}
<label>${mz('notes')}<input data-f="meas" maxlength="200" placeholder="${mz('notesPh')}" value="${esc(f.meas||'')}"></label></fieldset>`};
// on the listing page
const mzShow=i=>{const v=mzOf(i.cat,i.mz),ks=Object.keys(v);if(!ks.length&&!i.meas)return '';
return `<div class="dsec"><h3>${pg('meas')}</h3>${ks.length?`<div class="mzlist">${ks.map(k=>`<span>${mz(k)}<b>${v[k]} ${mz('cm')}</b></span>`).join('')}</div>`:''}${i.meas?`<p>${esc(i.meas)}</p>`:''}</div>`};
document.addEventListener('click',e=>{if(e.target.closest('[data-a=mzauto]'))toast(mz('autoT'))});
document.addEventListener('input',e=>{const k=e.target.dataset.mz;if(k)S.f.mz={...(S.f.mz||{}),[k]:e.target.value}});

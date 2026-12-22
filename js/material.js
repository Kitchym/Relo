/* Material composition (optional): pick materials from a list and set each one's percentage.
   Saved on the listing as data.mat = [{m:'cotton',p:60},{m:'polyester',p:40}]. "Scan care tag" is a locked button for now. */
const MATS=['cotton','orgcotton','linen','silk','wool','merino','cashmere','alpaca','mohair','angora','hemp','ramie','viscose','modal','lyocell','bamboo','cupro','acetate',
'polyester','rpolyester','nylon','acrylic','elastane','pu','leather','suede','fauxleather','down','feather','fur','fauxfur','rubber','metallic','other'];
const MTT={en:{t:'Material',opt:'optional',hint:'From the care label. Add each material and its percentage.',add:'+ Add material',pick:'Choose material',rm:'Remove',tot:'Total {n}%',over:'Total is over 100%',scan:'Scan care tag',soon:'Coming soon',scanT:'Scanning the care tag is still being built. Soon you\'ll be able to fill this in from a photo of the label.',
cotton:'Cotton',orgcotton:'Organic cotton',linen:'Linen',silk:'Silk',wool:'Wool',merino:'Merino wool',cashmere:'Cashmere',alpaca:'Alpaca',mohair:'Mohair',angora:'Angora',hemp:'Hemp',ramie:'Ramie',viscose:'Viscose / rayon',modal:'Modal',lyocell:'Lyocell (Tencel)',bamboo:'Bamboo',cupro:'Cupro',acetate:'Acetate',
polyester:'Polyester',rpolyester:'Recycled polyester',nylon:'Nylon / polyamide',acrylic:'Acrylic',elastane:'Elastane / spandex',pu:'Polyurethane',leather:'Leather',suede:'Suede',fauxleather:'Faux leather',down:'Down',feather:'Feather',fur:'Fur',fauxfur:'Faux fur',rubber:'Rubber',metallic:'Metallic fibre',other:'Other'},
th:{t:'วัสดุ',opt:'ไม่บังคับ',hint:'ดูจากป้ายวิธีดูแล เพิ่มวัสดุแต่ละชนิดและเปอร์เซ็นต์',add:'+ เพิ่มวัสดุ',pick:'เลือกวัสดุ',rm:'ลบ',tot:'รวม {n}%',over:'รวมเกิน 100%',scan:'สแกนป้ายผ้า',soon:'เร็วๆ นี้',scanT:'ฟีเจอร์สแกนป้ายผ้ากำลังพัฒนา เร็วๆ นี้จะกรอกส่วนนี้จากรูปป้ายได้',
cotton:'ฝ้าย',orgcotton:'ฝ้ายออร์แกนิก',linen:'ลินิน',silk:'ไหม',wool:'ขนแกะ (วูล)',merino:'วูลเมอริโน',cashmere:'แคชเมียร์',alpaca:'อัลปาก้า',mohair:'โมแฮร์',angora:'แองโกร่า',hemp:'ใยกัญชง',ramie:'รามี',viscose:'วิสโคส / เรยอน',modal:'โมดาล',lyocell:'ไลโอเซลล์ (เทนเซล)',bamboo:'ใยไผ่',cupro:'คิวโปร',acetate:'อะซิเตท',
polyester:'โพลีเอสเตอร์',rpolyester:'โพลีเอสเตอร์รีไซเคิล',nylon:'ไนลอน / โพลีเอไมด์',acrylic:'อะคริลิก',elastane:'อีลาสเทน / สแปนเด็กซ์',pu:'โพลียูรีเทน',leather:'หนังแท้',suede:'หนังกลับ',fauxleather:'หนังเทียม',down:'ขนเป็ด/ห่าน (ดาวน์)',feather:'ขนนก',fur:'ขนเฟอร์แท้',fauxfur:'ขนเฟอร์เทียม',rubber:'ยาง',metallic:'เส้นใยโลหะ',other:'อื่นๆ'}};
const mt=k=>MTT[L][k];
// only rows with a known material and 1–100%, each material once
const matOf=a=>{const seen=new Set();return (a||[]).map(x=>({m:x.m,p:Math.round(+x.p)})).filter(x=>MATS.includes(x.m)&&x.p>=1&&x.p<=100&&!seen.has(x.m)&&seen.add(x.m))};
const matTot=a=>(a||[]).reduce((s,x)=>s+(Math.round(+x.p)||0),0);
const matTotHTML=a=>{const n=matTot(a);return `<span class="${n>100?'err':''}">${n>100?mt('over'):mt('tot').replace('{n}',n)}</span>`};
const matFields=f=>{const a=f.mat||[],open=f.mato!=null?f.mato:!!matOf(a).length,ok=matOf(a);return `<fieldset class="mzset matset${open?' open':''}"><div class="mzhead"><legend class="vh">${mt('t')}</legend>${foldBtn('mato',open,mt('t'),ok.length?ok.map(x=>x.p+'% '+esc(mt(x.m))).join(' · '):mt('opt'))}<button type="button" class="mzauto" data-a="matscan" aria-disabled="true" title="${mt('scanT')}">🔒 ${mt('scan')}<span>${mt('soon')}</span></button></div>${open?`<div class="sub">${mt('hint')}</div>
${a.map((x,k)=>`<div class="matrow"><select data-mat="${k}" aria-label="${mt('pick')}"><option value="">${mt('pick')}</option>${MATS.map(m=>`<option value="${m}"${m===x.m?' selected':''}${m!==x.m&&a.some(y=>y.m===m)?' disabled':''}>${mt(m)}</option>`).join('')}</select>
<div class="matp"><input type="range" min="1" max="100" step="1" data-matp="${k}" value="${x.p||50}" aria-label="%"><span class="mzin"><input type="number" inputmode="numeric" min="1" max="100" data-matn="${k}" value="${x.p||''}" aria-label="%"><i>%</i></span>
<button type="button" class="chip" data-a="matrm" data-id="${k}" aria-label="${mt('rm')}">×</button></div></div>`).join('')}
<div class="matfoot"><button type="button" class="chip" data-a="matadd">${mt('add')}</button>${a.length?`<span id="mattot" class="sub">${matTotHTML(a)}</span>`:''}</div>`:''}</fieldset>`};
// on the listing page: "60% Cotton · 40% Polyester"
const matShow=i=>{const a=matOf(i.mat);return a.length?`<div class="dsec"><h3>${mt('t')}</h3><p>${a.map(x=>`${x.p}% ${esc(mt(x.m))}`).join(' · ')}</p></div>`:''};

document.addEventListener('click',e=>{const el=e.target.closest('[data-a=matadd],[data-a=matrm],[data-a=matscan]');if(!el)return;const a=el.dataset.a,f=S.f;
if(a==='matscan'){toast(mt('scanT'));return}
f.mat=[...(f.mat||[])];
if(a==='matadd'){const left=Math.max(1,100-matTot(f.mat));f.mat.push({m:'',p:Math.min(100,left)})}else f.mat.splice(+el.dataset.id,1);
const y=scrollY;render();scrollTo(0,y);if(a==='matadd'){const s=document.querySelector(`[data-mat="${f.mat.length-1}"]`);if(s)s.focus()}});
document.addEventListener('input',e=>{const g=e.target,f=S.f,k=g.dataset.mat??g.dataset.matp??g.dataset.matn;if(k==null||!f.mat||!f.mat[k])return;
if(g.dataset.mat!=null){f.mat[k]={...f.mat[k],m:g.value};const y=scrollY;render();scrollTo(0,y);return} // redraw so a material can't be picked twice
let v=Math.round(+g.value);if(g.dataset.matn!=null&&g.value==='')v='';else v=Math.max(1,Math.min(100,v||1));f.mat[k]={...f.mat[k],p:v};
// keep the slider and the number box in step without redrawing (so typing isn't interrupted)
const r=document.querySelector(`[data-matp="${k}"]`),n=document.querySelector(`[data-matn="${k}"]`);if(r&&g!==r&&v!=='')r.value=v;if(n&&g!==n)n.value=v;
const t=document.getElementById('mattot');if(t)t.innerHTML=matTotHTML(f.mat)});

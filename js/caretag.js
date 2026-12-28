/* Auto Care Tag: photograph the care label, read the text in the browser (Tesseract.js, English + Thai),
   and fill in the material composition after the seller has checked it. The photo stays on the device.
   The reader is only downloaded the first time someone uses the button. */
const CTT={en:{how:'Fill the screen with the part of the label that lists the materials. Keep the text upright, sharp and well lit.',shoot:'Take photo',retake:'Retake',starting:'Starting camera…',close:'Close',
nocam:'Couldn\'t open the camera. Allow camera access for this site and try again, or pick a photo instead.',retry:'Try again',pick:'Upload a photo',reading:'Reading the label… the first time can take a little while.',
found:'Check this against the label. If the label lists a lining too, only the first part is filled in.',none:'Couldn\'t find any materials with percentages. Move closer, use more light and try again.',
part:'This doesn\'t add up to 100%, so something may have been missed.',use:'Use these',fail:'Couldn\'t load the label reader. Check your internet connection and try again.'},
th:{how:'ให้ส่วนของป้ายที่บอกชนิดผ้าเต็มจอ ตัวหนังสือตั้งตรง คมชัด และมีแสงพอ',shoot:'ถ่ายรูป',retake:'ถ่ายใหม่',starting:'กำลังเปิดกล้อง…',close:'ปิด',
nocam:'เปิดกล้องไม่ได้ กรุณาอนุญาตให้เว็บไซต์ใช้กล้องแล้วลองอีกครั้ง หรือเลือกรูปแทน',retry:'ลองอีกครั้ง',pick:'อัปโหลดรูป',reading:'กำลังอ่านป้าย… ครั้งแรกอาจใช้เวลาสักครู่',
found:'กรุณาตรวจเทียบกับป้าย ถ้าป้ายมีซับใน ระบบจะกรอกเฉพาะส่วนแรก',none:'ไม่พบชนิดผ้าและเปอร์เซ็นต์ ลองขยับให้ใกล้ขึ้น เพิ่มแสง แล้วถ่ายใหม่',
part:'ผลรวมไม่ถึง 100% อาจอ่านตกไปบางอย่าง',use:'ใช้ข้อมูลนี้',fail:'โหลดตัวอ่านป้ายไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง'}};
const ct=k=>CTT[L][k];
// words as they appear on labels; longer phrases are tried first so "organic cotton" beats "cotton"
const CTW={orgcotton:['organic cotton','ฝ้ายออร์แกนิก'],cotton:['cotton','ฝ้าย','คอตตอน'],linen:['linen','flax','ลินิน'],silk:['silk','ไหม'],
merino:['merino wool','merino','เมอริโน'],wool:['wool','ขนแกะ','ขนสัตว์','วูล'],cashmere:['cashmere','แคชเมียร์'],alpaca:['alpaca','อัลปาก้า'],mohair:['mohair','โมแฮร์'],angora:['angora','แองโกร่า'],
hemp:['hemp','กัญชง'],ramie:['ramie','รามี'],viscose:['viscose','rayon','วิสโคส','เรยอน'],modal:['modal','โมดาล'],lyocell:['lyocell','tencel','ไลโอเซลล์','เทนเซล'],bamboo:['bamboo','ใยไผ่'],cupro:['cupro','คิวโปร'],
acetate:['acetate','อะซิเตท'],rpolyester:['recycled polyester','โพลีเอสเตอร์รีไซเคิล'],polyester:['polyester','โพลีเอสเตอร์','โพลิเอสเตอร์','โพลีเอสเทอร์'],nylon:['nylon','polyamide','ไนลอน','โพลีเอไมด์'],
acrylic:['acrylic','อะคริลิก','อะคริลิค'],elastane:['elastane','elasthanne','spandex','lycra','อีลาสเทน','อีลาสเทน','สแปนเด็กซ์'],pu:['polyurethane','โพลียูรีเทน'],
fauxleather:['faux leather','หนังเทียม'],suede:['suede','หนังกลับ'],leather:['leather','หนังแท้'],down:['down','ดาวน์'],feather:['feathers','feather','ขนนก'],fauxfur:['faux fur','ขนเฟอร์เทียม'],fur:['fur','ขนเฟอร์'],rubber:['rubber','ยาง'],metallic:['metallic','metallised','metallized']};
function ctParse(raw){
let s=(raw||'').toLowerCase().replace(/％/g,'%').replace(/\s+/g,' ');
// the reader often puts spaces between Thai characters
s=s.replace(/([\u0e00-\u0e7f]) (?=[\u0e00-\u0e7f])/g,'$1');
// letter O or l read in place of 0 or 1 inside a percentage
s=s.replace(/\b[0-9ol|]{1,3} ?%/g,x=>/[0-9]/.test(x)?x.replace(/o/g,'0').replace(/[l|]/g,'1'):x);
const words=Object.entries(CTW).flatMap(([m,w])=>w.map(x=>[m,x])).sort((a,b)=>b[1].length-a[1].length);
const mats=[],taken=[];
for(const [m,w] of words){const re=new RegExp(/^[a-z]/.test(w)?`(?<![a-z])${w}(?![a-z])`:w,'g');let x;
while((x=re.exec(s))){const a=x.index,b=a+w.length;if(!taken.some(([c,d])=>a<d&&b>c)){taken.push([a,b]);mats.push({m,a,b})}}}
mats.sort((x,y)=>x.a-y.a);
const pcts=[...s.matchAll(/(\d{1,3})(?:\.\d+)? ?%/g)].map(x=>({p:+x[1],a:x.index,b:x.index+x[0].length})).filter(x=>x.p>=1&&x.p<=100);
if(!mats.length||!pcts.length)return[];
const first=pcts[0].a<mats[0].a,out=[],seen=new Set();let total=0;
for(let k=0;k<pcts.length;k++){const p=pcts[k];
const hit=first?mats.find(m=>m.a>=p.b&&m.a-p.b<=40&&(k+1>=pcts.length||m.a<pcts[k+1].a))
:[...mats].reverse().find(m=>m.b<=p.a&&p.a-m.b<=40&&(k===0||m.a>=pcts[k-1].b));
if(!hit||seen.has(hit.m))continue;
if(total+p.p>100)break; // a second part of the garment (lining, trim) starts here
seen.add(hit.m);total+=p.p;out.push({m:hit.m,p:p.p});if(total===100)break}
return out}

let ctS=null,ctW=null; // open scanner; the text reader, kept for the next photo
function ctReader(){if(ctW)return ctW;
ctW=new Promise((ok,no)=>{if(window.Tesseract)return ok();const sc=document.createElement('script');sc.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';sc.onload=ok;sc.onerror=()=>{sc.remove();no(new Error('load'))};document.head.appendChild(sc)})
.then(()=>Tesseract.createWorker(['eng','tha']));
ctW.catch(()=>{ctW=null});return ctW}
function ctOpen(){ctClose();const el=document.createElement('div');el.className='ov amov';
el.innerHTML=`<div class="sheet" role="dialog" aria-modal="true" aria-label="${mt('scan')}"><div class="in"></div></div>`;
document.body.appendChild(el);ctS={el,stream:null,res:[]};el.addEventListener('click',ctClick);ctCamera()}
function ctStop(){if(ctS&&ctS.stream){ctS.stream.getTracks().forEach(x=>x.stop());ctS.stream=null}}
function ctClose(){if(ctS){ctStop();ctS.el.remove();ctS=null}}
const ctBox=html=>{ctS.el.querySelector('.in').innerHTML=`<h2>${mt('scan')}</h2>${html}`};
const ctBtn=(a,label,o)=>`<button type="button" class="btn${o?' o':''}" data-ct="${a}">${label}</button>`;
async function ctCamera(){const s=ctS;ctStop();
ctBox(`<div class="sub">${ct('how')}</div><video class="amvid" playsinline muted autoplay></video><div class="sub ammsg" aria-live="polite">${ct('starting')}</div><button type="button" class="btn" data-ct="shoot" disabled>📷 ${ct('shoot')}</button>${ctFile()}${ctBtn('close',ct('close'),1)}`);
ctPick(s);
const v=s.el.querySelector('video'),mine=()=>ctS===s&&v.isConnected;
try{const st=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1440}}});
if(!mine()||s.stream){st.getTracks().forEach(x=>x.stop());return}
s.stream=st;v.srcObject=st;v.addEventListener('loadeddata',()=>{if(!mine())return;s.el.querySelector('[data-ct=shoot]').disabled=false;s.el.querySelector('.ammsg').textContent=''});await v.play()}
catch(err){if(mine())ctNoCam()}}
const ctFile=()=>`<label class="btn o amfile">🖼 ${ct('pick')}<input type="file" accept="image/*" hidden></label>`;
function ctPick(s){s.el.querySelector('input[type=file]').addEventListener('change',e=>{const file=e.target.files[0];if(!file)return;const url=URL.createObjectURL(file),im=new Image();
im.onerror=()=>{URL.revokeObjectURL(url);toast(t('phBad'))};
im.onload=()=>{URL.revokeObjectURL(url);if(ctS!==s)return;ctStop();const k=Math.min(1,2000/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=im.width*k;c.height=im.height*k;c.getContext('2d').drawImage(im,0,0,c.width,c.height);ctRead(c)};im.src=url})}
function ctNoCam(){const s=ctS;ctStop();
ctBox(`<div class="sub" role="alert">${ct('nocam')}</div>${ctBtn('retake',ct('retry'))}${ctFile()}${ctBtn('close',ct('close'),1)}`);
ctPick(s)}
function ctShoot(){const v=ctS.el.querySelector('video');if(!v||!v.videoWidth)return;
const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);ctStop();ctRead(c)}
async function ctRead(c){const s=ctS,job=s.job=(s.job||0)+1,mine=()=>ctS===s&&s.job===job;
ctBox(`<div class="sub" aria-live="polite">${ct('reading')}</div>${ctBtn('close',ct('close'),1)}`);
let text;
try{const w=await ctReader();text=(await w.recognize(c)).data.text}
catch(err){if(mine())ctBox(`<div class="sub" role="alert">${ct('fail')}</div>${ctBtn('retake',ct('retry'))}${ctBtn('close',ct('close'),1)}`);return}
if(!mine())return;
s.res=ctParse(text);
if(!s.res.length){ctBox(`<div class="sub" role="alert">${ct('none')}</div>${ctBtn('retake','📷 '+ct('retake'))}${ctBtn('close',ct('close'),1)}`);return}
ctBox(`<div class="sub">${ct('found')}</div><ul class="ctres">${s.res.map(x=>`<li><b>${x.p}%</b> ${esc(mt(x.m))}</li>`).join('')}</ul>${matTot(s.res)<100?`<div class="sub err">${ct('part')}</div>`:''}${ctBtn('use',ct('use'))}${ctBtn('retake','📷 '+ct('retake'),1)}${ctBtn('close',ct('close'),1)}`)}
function ctClick(e){const b=e.target.closest('[data-ct]');if(!b){if(e.target===ctS.el)ctClose();return}
const a=b.dataset.ct;
if(a==='close')ctClose();
else if(a==='shoot')ctShoot();
else if(a==='retake')ctCamera();
else if(a==='use'){S.f.mat=ctS.res.map(x=>({...x}));S.f.mato=true;ctClose();const y=scrollY;render();scrollTo(0,y)}}
document.addEventListener('keydown',e=>{if(e.key==='Escape')ctClose()});

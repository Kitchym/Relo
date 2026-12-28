/* Auto Measure, step 1 (T-shirts / tops): measure from a photo with a sheet of A4 paper lying flat beside the item.
   The seller taps the 4 corners of the paper (that fixes scale and camera tilt), then the two ends of each
   measurement. No machine learning yet. The camera opens inside the page; the seller can take a photo there or upload one.
   The photo stays on the device; it is not uploaded. */
const AM={en:{btn:'Measure from photo',t:'Measure from photo',how:'Lay the item flat with a sheet of A4 paper flat beside it. Hold the phone directly above and keep the whole item and paper in the photo.',shoot:'Take photo',retake:'Retake',starting:'Starting camera…',nocam:'Couldn\'t open the camera. Allow camera access for this site and try again, or pick a photo instead.',retry:'Try again',pick:'Upload a photo',
a4:'Tap the 4 corners of the A4 paper ({n}/4)',chest:'Chest: tap one armpit, then the other',length:'Length: tap the top of the shoulder by the collar, then the bottom hem straight below',shoulder:'Shoulders: tap one shoulder seam, then the other',sleeve:'Sleeve: tap the shoulder seam, then the end of the sleeve',
fix:'Drag a dot to adjust it.',undo:'Undo',skip:'Skip',use:'Use these numbers',close:'Close',bad:'Those corners don\'t form a sheet of paper. Tap undo and try again.',check:'These are estimates. Check them with a tape measure before you publish.'},
th:{btn:'วัดจากรูป',t:'วัดขนาดจากรูป',how:'วางเสื้อให้ราบ แล้ววางกระดาษ A4 ราบไว้ข้างๆ ถือโทรศัพท์ถ่ายจากด้านบนตรงๆ ให้เห็นเสื้อและกระดาษครบ',shoot:'ถ่ายรูป',retake:'ถ่ายใหม่',starting:'กำลังเปิดกล้อง…',nocam:'เปิดกล้องไม่ได้ กรุณาอนุญาตให้เว็บไซต์ใช้กล้องแล้วลองอีกครั้ง หรือเลือกรูปแทน',retry:'ลองอีกครั้ง',pick:'อัปโหลดรูป',
a4:'แตะมุมกระดาษ A4 ให้ครบ 4 มุม ({n}/4)',chest:'อก: แตะรักแร้ข้างหนึ่ง แล้วอีกข้าง',length:'ความยาว: แตะจุดบนสุดของไหล่ข้างคอเสื้อ แล้วแตะชายเสื้อด้านล่างตรงกัน',shoulder:'ไหล่: แตะตะเข็บไหล่ข้างหนึ่ง แล้วอีกข้าง',sleeve:'แขน: แตะตะเข็บไหล่ แล้วแตะปลายแขน',
fix:'ลากจุดเพื่อปรับตำแหน่ง',undo:'ย้อนกลับ',skip:'ข้าม',use:'ใช้ค่านี้',close:'ปิด',bad:'มุมที่แตะไม่เป็นแผ่นกระดาษ กดย้อนกลับแล้วลองใหม่',check:'เป็นค่าประมาณ ตรวจด้วยสายวัดก่อนลงขาย'}};
const am=k=>AM[L][k];
const AM_KEYS=['chest','length','shoulder','sleeve'];

/* ---------- math (no page access, so it can be tested on its own) ---------- */
// solve A·x = b (Gaussian elimination); null if there is no single answer
function amSolve(A,b){const n=b.length,M=A.map((r,i)=>[...r,b[i]]);
for(let c=0;c<n;c++){let p=c;for(let r=c+1;r<n;r++)if(Math.abs(M[r][c])>Math.abs(M[p][c]))p=r;if(Math.abs(M[p][c])<1e-9)return null;[M[c],M[p]]=[M[p],M[c]];
for(let r=0;r<n;r++)if(r!==c){const f=M[r][c]/M[c][c];for(let k=c;k<=n;k++)M[r][k]-=f*M[c][k]}}
return M.map((r,i)=>r[n]/r[i])}
// 4 tapped corners (any order) of an A4 sheet -> function turning a photo point into centimetres on the table
function amPlane(c){if(c.length!==4)return null;
const mx=c.reduce((s,p)=>s+p.x,0)/4,my=c.reduce((s,p)=>s+p.y,0)/4,q=[...c].sort((a,b)=>Math.atan2(a.y-my,a.x-mx)-Math.atan2(b.y-my,b.x-mx));
const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),turn=q.map((p,i)=>{const a=q[(i+1)%4],b=q[(i+2)%4];return Math.sign((a.x-p.x)*(b.y-a.y)-(a.y-p.y)*(b.x-a.x))});
if(turn.some(s=>!s||s!==turn[0]))return null; // not a four-sided shape
const long0=d(q[0],q[1])+d(q[2],q[3])>d(q[1],q[2])+d(q[3],q[0]),w=long0?29.7:21,h=long0?21:29.7,to=[[0,0],[w,0],[w,h],[0,h]];
// scale photo pixels to around 1 first, so the equations stay well behaved
const k=d(q[0],q[2])||1,A=[],B=[];
q.forEach((p,i)=>{const x=(p.x-mx)/k,y=(p.y-my)/k,[u,v]=to[i];A.push([x,y,1,0,0,0,-u*x,-u*y]);B.push(u);A.push([0,0,0,x,y,1,-v*x,-v*y]);B.push(v)});
const H=amSolve(A,B);if(!H)return null;
return p=>{const x=(p.x-mx)/k,y=(p.y-my)/k,z=H[6]*x+H[7]*y+1;return {x:(H[0]*x+H[1]*y+H[2])/z,y:(H[3]*x+H[4]*y+H[5])/z}}}
// all taps so far -> {chest:52,…} in cm (nearest 0.5); skipped pairs are null
function amResults(corners,lines){const f=amPlane(corners),o={};if(!f)return o;
AM_KEYS.forEach(k=>{const l=lines[k];if(l&&l.length===2){const a=f(l[0]),b=f(l[1]),v=Math.round(Math.hypot(a.x-b.x,a.y-b.y)*2)/2;if(v>0&&v<=300)o[k]=v}});return o}

/* ---------- the window ---------- */
let amS=null; // {img, corners:[], lines:{}, step:0..4, drag, el}
const amCur=()=>amS.step?amS.lines[AM_KEYS[amS.step-1]]:amS.corners;
function amOpen(){amClose();const el=document.createElement('div');el.className='ov amov';
el.innerHTML=`<div class="sheet" role="dialog" aria-modal="true" aria-label="${am('t')}"><div class="in"></div></div>`;
document.body.appendChild(el);amS={el,img:null,stream:null,corners:[],lines:{},step:0};
el.addEventListener('click',amClick);amCamera()}
function amStop(){if(amS&&amS.stream){amS.stream.getTracks().forEach(x=>x.stop());amS.stream=null}}
function amClose(){if(amS){amStop();amS.el.remove();amS=null}}
// live camera view with a shutter button
async function amCamera(){const s=amS,el=s.el,box=el.querySelector('.in');amStop();s.img=null;s.corners=[];s.lines={};s.step=0;s.drag=null;
box.innerHTML=`<h2>${am('t')}</h2><div class="sub">${am('how')}</div><video class="amvid" playsinline muted autoplay></video><div class="sub ammsg" aria-live="polite">${am('starting')}</div><button type="button" class="btn" data-am="shoot" disabled>📷 ${am('shoot')}</button>${amFile()}<button type="button" class="btn o" data-am="close">${am('close')}</button>`;
amPick(s);
const v=box.querySelector('video'),mine=()=>amS===s&&v.isConnected;
try{const st=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1440}}});
// closed (or opened again) while the permission question was showing: switch the camera straight off
if(!mine()||s.stream){st.getTracks().forEach(x=>x.stop());return}
s.stream=st;v.srcObject=st;v.addEventListener('loadeddata',()=>{if(!mine())return;box.querySelector('[data-am=shoot]').disabled=false;box.querySelector('.ammsg').textContent=''});await v.play()}
catch(err){if(mine())amNoCam()}}
const amFile=()=>`<label class="btn o amfile">🖼 ${am('pick')}<input type="file" accept="image/*" hidden></label>`;
function amPick(s){s.el.querySelector('input[type=file]').addEventListener('change',e=>{const file=e.target.files[0];if(!file)return;const url=URL.createObjectURL(file),im=new Image();
im.onerror=()=>{URL.revokeObjectURL(url);toast(t('phBad'))};
im.onload=()=>{URL.revokeObjectURL(url);if(amS!==s)return;amStop();s.img=im;amBuild()};im.src=url})}
function amNoCam(){const s=amS,el=s.el;amStop();
el.querySelector('.in').innerHTML=`<h2>${am('t')}</h2><div class="sub" role="alert">${am('nocam')}</div><button type="button" class="btn" data-am="retake">${am('retry')}</button>${amFile()}<button type="button" class="btn o" data-am="close">${am('close')}</button>`;
amPick(s)}
function amShoot(){const v=amS.el.querySelector('video');if(!v||!v.videoWidth)return;
const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);amStop();amS.img=c;amBuild()}
function amBuild(){const {el,img}=amS,s=Math.min(1,2000/Math.max(img.width,img.height));
el.querySelector('.in').innerHTML=`<h2>${am('t')}</h2><div class="amask" aria-live="polite"></div><canvas class="amcv" width="${Math.round(img.width*s)}" height="${Math.round(img.height*s)}"></canvas><div class="sub">${am('fix')}</div><div class="amres"></div>
<div class="acts"><button type="button" class="btn o" data-am="undo">${am('undo')}</button><button type="button" class="btn o" data-am="skip">${am('skip')}</button><button type="button" class="btn" data-am="use">${am('use')}</button></div><div class="acts"><button type="button" class="btn o" data-am="retake">📷 ${am('retake')}</button><button type="button" class="btn o" data-am="close">${am('close')}</button></div>`;
const cv=el.querySelector('canvas');
const at=e=>{const r=cv.getBoundingClientRect();return {x:(e.clientX-r.left)*cv.width/r.width,y:(e.clientY-r.top)*cv.height/r.height}};
const grab=()=>24*cv.width/cv.getBoundingClientRect().width; // 24 screen pixels
cv.addEventListener('pointerdown',e=>{e.preventDefault();cv.setPointerCapture(e.pointerId);const p=at(e),all=[...amS.corners,...Object.values(amS.lines).flat()];
let hit=null,best=grab();all.forEach(q=>{const d=Math.hypot(q.x-p.x,q.y-p.y);if(d<best){best=d;hit=q}});
// a new dot when not on an old one; a sleeve may start on the shoulder dot, so copy it instead of dragging it
const cur=amCur(),room=amS.step?amS.step<=AM_KEYS.length&&(!cur||cur.length<2):cur.length<4;
if(room&&(!hit||amS.step&&!(cur||[]).includes(hit))){const q=hit?{x:hit.x,y:hit.y}:p;if(amS.step)(amS.lines[AM_KEYS[amS.step-1]]=cur||[]).push(q);else cur.push(q);amS.drag=q}
else amS.drag=hit;amDraw()});
cv.addEventListener('pointermove',e=>{if(!amS||!amS.drag)return;Object.assign(amS.drag,at(e));amDraw()});
const up=()=>{if(!amS||!amS.drag)return;amS.drag=null;
if(!amS.step&&amS.corners.length===4&&amPlane(amS.corners))amS.step=1;else if(amS.step&&amS.step<=AM_KEYS.length&&(amCur()||[]).length===2)amS.step++;amDraw()};
cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);amDraw()}
function amDraw(){const {el,img,corners,lines,step,drag}=amS,cv=el.querySelector('canvas'),g=cv.getContext('2d'),u=cv.width/400;
g.drawImage(img,0,0,cv.width,cv.height);
const dot=(p,c)=>{g.beginPath();g.arc(p.x,p.y,4*u,0,7);g.strokeStyle=c;g.lineWidth=1.5*u;g.stroke();g.fillStyle=c;g.fillRect(p.x-u/2,p.y-u/2,u,u)};
const path=(ps,c,close)=>{if(ps.length<2)return;g.beginPath();ps.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));if(close)g.closePath();g.strokeStyle=c;g.lineWidth=u;g.stroke()};
path(corners,'#00b7ff',corners.length===4);corners.forEach(p=>dot(p,'#00b7ff'));
AM_KEYS.forEach(k=>{const l=lines[k]||[];path(l,'#ff2d55');l.forEach(p=>dot(p,'#ff2d55'))});
// magnifier in a top corner, so your finger doesn't hide the point
if(drag){const R=55*u,x=drag.x<cv.width/2?cv.width-R-4*u:R+4*u,y=R+4*u;g.save();g.beginPath();g.arc(x,y,R,0,7);g.clip();g.fillStyle='#000';g.fillRect(x-R,y-R,2*R,2*R);
g.drawImage(cv,drag.x-R/3,drag.y-R/3,2*R/3,2*R/3,x-R,y-R,2*R,2*R);g.restore();g.strokeStyle='#fff';g.lineWidth=u;g.beginPath();g.arc(x,y,R,0,7);g.moveTo(x-8*u,y);g.lineTo(x+8*u,y);g.moveTo(x,y-8*u);g.lineTo(x,y+8*u);g.stroke()}
const res=amResults(corners,lines),n=Object.keys(res).length;
el.querySelector('.amask').textContent=step===0?(corners.length===4?am('bad'):am('a4').replace('{n}',corners.length)):step>AM_KEYS.length?am('check'):am(AM_KEYS[step-1]);
el.querySelector('.amres').innerHTML=AM_KEYS.filter(k=>res[k]).map(k=>`<span>${mz(k)} <b>${res[k]} ${mz('cm')}</b></span>`).join('');
el.querySelector('[data-am=use]').disabled=!n;el.querySelector('[data-am=skip]').disabled=step<1||step>AM_KEYS.length;el.querySelector('[data-am=undo]').disabled=!corners.length}
function amUndo(){const s=amS,l=s.step&&s.lines[AM_KEYS[s.step-1]];
if(l&&l.length){l.pop();return}
if(s.step>1){s.step--;const p=s.lines[AM_KEYS[s.step-1]];if(p)p.pop();return}
s.step=0;s.corners.pop()}
function amClick(e){const b=e.target.closest('[data-am]');if(!b)return;const a=b.dataset.am;
if(a==='close')amClose();
else if(a==='shoot')amShoot();
else if(a==='retake')amCamera();
else if(a==='undo'){amUndo();amDraw()}
else if(a==='skip'){delete amS.lines[AM_KEYS[amS.step-1]];amS.step++;amDraw()}
else if(a==='use'){const res=amResults(amS.corners,amS.lines);S.f.mz={...(S.f.mz||{}),...res};S.f.mzo=true;amClose();const y=scrollY;render();scrollTo(0,y);toast(am('check'))}}
document.addEventListener('click',e=>{if(e.target.closest('[data-a=amopen]'))amOpen()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')amClose()});

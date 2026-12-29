/* Home: the welcome banner and picture tiles at the top of Browse.
   Shown only when nothing is searched or filtered, so it never pushes results down while someone is shopping.
   Each tile uses the photo of a listing in that category (so real photos appear once members post). */
const HM={en:{h:'Old clothes. New stories.',p:'Find your next favourite fit.',go:'Explore SaiMai',kids:'Kids'},
th:{h:'เสื้อผ้าเก่า เรื่องราวใหม่',p:'ค้นหาชิ้นโปรดชิ้นต่อไปของคุณ',go:'สำรวจ SaiMai',kids:'เด็ก'}};
const hm=k=>HM[L][k];
const homeOn=()=>!S.q.trim()&&!S.cat.length&&!S.size.length&&!S.g.length&&!S.brand.length&&!S.clr.length&&!S.cond.length&&!S.min&&!S.max;
const hmPic=f=>{const i=items.find(x=>!x.sold&&photosOf(x).length&&f(x));return i?`<img src="${esc(photosOf(i)[0])}" alt="" loading="lazy">`:'<span class="hmph"></span>'};
function homeHTML(){
const tiles=CATS.map(c=>`<button class="htile" data-a="cat" data-id="${c}">${hmPic(x=>x.cat===c&&x.g!=='k')}<b>${esc(t(c))}</b></button>`).join('')
 +`<button class="htile" data-a="hkids">${hmPic(x=>x.g==='k')}<b>${hm('kids')}</b></button>`;
return `<section class="hero"><h2>${hm('h')}</h2><p>${hm('p')}</p><button class="btn hgo" data-a="hgo">${hm('go')}</button></section>
<div class="htiles">${tiles}</div>`}
const filters0=filters;filters=function(){return (homeOn()?homeHTML():'')+filters0()};
document.addEventListener('click',e=>{const el=e.target.closest('[data-a=hgo],[data-a=hkids]');if(!el)return;
if(el.dataset.a==='hkids'){S.g=['k'];render();scrollTo(0,0);return}
const g=$('#grid');if(g)g.scrollIntoView({behavior:'smooth',block:'start'})});

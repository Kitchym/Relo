/* Colours: the full list (used by the buyer's Color filter and the sell form) and the real colour of each one, shown as a circle.
   CMAP (data.js) is the darker background used for items without photos; SWC is the colour as it really looks. */
CLRS.splice(0,CLRS.length,'black','charcoal','grey','silver','white','cream','beige','khaki','camel','brown','burgundy','red','coral','orange','mustard','yellow','gold',
'olive','green','mint','teal','turquoise','lightblue','blue','denim','navy','lilac','purple','pink','multi');
const SWC={black:'#111',charcoal:'#3B3F45',grey:'#9AA0A6',silver:'linear-gradient(135deg,#E8E8E8,#A9ADB3 50%,#EDEDED)',white:'#FFF',cream:'#F6EFD9',beige:'#D9C3A0',khaki:'#B4A576',camel:'#C19A6B',brown:'#6F4A2F',
burgundy:'#7A1F30',red:'#D0312D',coral:'#F27B6B',orange:'#F28C28',mustard:'#D6A21E',yellow:'#F7D84A',gold:'linear-gradient(135deg,#F4D77A,#B8902F 50%,#F2DA8C)',
olive:'#6B7334',green:'#2E8B4E',mint:'#A8E6CF',teal:'#127475',turquoise:'#3CC7C5',lightblue:'#A7C8EB',blue:'#2F64D0',denim:'#4A6A8F',navy:'#1D2B53',lilac:'#C8A8E0',purple:'#6C3FA0',pink:'#F2A7C3',
multi:'conic-gradient(#D0312D,#F7D84A,#2E8B4E,#2F64D0,#6C3FA0,#D0312D)'};
// darker versions for the picture tiles (white text-icon sits on them)
Object.assign(CMAP,{charcoal:'#3B3F45',silver:'#8A9099',cream:'#B8A98A',khaki:'#8F8458',camel:'#A07A4E',burgundy:'#7A1F30',coral:'#D9685A',orange:'#D9782A',mustard:'#B88A1A',yellow:'#C9A82E',gold:'#B08A2E',
olive:'#5E6630',mint:'#4F9C84',teal:'#127475',turquoise:'#2A9C9A',lightblue:'#5E8FC2',denim:'#4A6A8F',navy:'#1D2B53',lilac:'#9A7BB8'});
Object.assign(T.en,{k_charcoal:'Charcoal',k_silver:'Silver',k_cream:'Cream',k_khaki:'Khaki',k_camel:'Camel',k_burgundy:'Burgundy',k_coral:'Coral',k_orange:'Orange',k_mustard:'Mustard',k_yellow:'Yellow',k_gold:'Gold',
k_olive:'Olive',k_mint:'Mint',k_teal:'Teal',k_turquoise:'Turquoise',k_lightblue:'Light blue',k_denim:'Denim blue',k_navy:'Navy',k_lilac:'Lilac'});
Object.assign(T.th,{k_charcoal:'เทาเข้ม',k_silver:'เงิน',k_cream:'ครีม',k_khaki:'กากี',k_camel:'น้ำตาลอ่อน (คาเมล)',k_burgundy:'แดงเลือดหมู',k_coral:'ส้มอมชมพู (คอรัล)',k_orange:'ส้ม',k_mustard:'เหลืองมัสตาร์ด',k_yellow:'เหลือง',k_gold:'ทอง',
k_olive:'เขียวขี้ม้า',k_mint:'เขียวมิ้นต์',k_teal:'เขียวหัวเป็ด',k_turquoise:'เทอร์ควอยซ์',k_lightblue:'ฟ้า',k_denim:'สียีนส์',k_navy:'กรมท่า',k_lilac:'ม่วงอ่อน (ไลแลค)'});
T.en.k_blue='Blue';T.th.k_blue='น้ำเงิน';
// a colour circle
const swatch=c=>`<span class="dot" style="background:${SWC[c]||CMAP[c]||'#ccc'}"></span>`;

/* Sell form: a colour picker with circles (a normal <select> can't show them) */
const clrBox=f=>`<div class="clrpick"><span class="lbl">${t('color')}</span><button type="button" class="clrbtn" data-a="clrdd" aria-haspopup="listbox" aria-expanded="${!!f.clrOpen}">${swatch(f.clr)}<span>${t('k_'+f.clr)}</span><span class="ocar" aria-hidden="true">▾</span></button>
${f.clrOpen?`<div class="clrlist" role="listbox" aria-label="${t('color')}">${CLRS.map(c=>`<button type="button" role="option" aria-selected="${c===f.clr}" class="clropt${c===f.clr?' on':''}" data-a="clrset" data-id="${c}">${swatch(c)}<span>${t('k_'+c)}</span></button>`).join('')}</div>`:''}</div>`;
document.addEventListener('click',e=>{const el=e.target.closest('[data-a=clrdd],[data-a=clrset]'),f=S.f;
if(!el){if(f&&f.clrOpen&&!e.target.closest('.clrlist')){f.clrOpen=false;const y=scrollY;render();scrollTo(0,y)}return}
if(el.dataset.a==='clrset'){f.clr=el.dataset.id;f.clrOpen=false}else f.clrOpen=!f.clrOpen;
const y=scrollY;render();scrollTo(0,y);if(f.clrOpen){const o=$('.clropt.on');if(o)o.scrollIntoView({block:'nearest'})}else{const b=$('.clrbtn');if(b)b.focus()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&S.f&&S.f.clrOpen){S.f.clrOpen=false;render()}});

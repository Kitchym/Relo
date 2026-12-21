/* Privacy policy and terms (#privacy, #terms), English and Thai.
   DRAFT: written to match what the app does today. Have a Thai lawyer check both before real sales start,
   and update them whenever the app collects something new or real payment is switched on. */
const LEGAL={contact:'',updated:{en:'21 December 2026',th:'21 ธันวาคม 2569'}}; // contact: PUT YOUR RELO EMAIL HERE (people will see it)
const LGT={en:{privacy:'Privacy policy',terms:'Terms of use',upd:'Last updated',agree:'By signing up you agree to the {t} and have read the {p}.',contact:'Contact',noContact:'A contact email will be added here.'},
th:{privacy:'นโยบายความเป็นส่วนตัว',terms:'ข้อกำหนดการใช้งาน',upd:'อัปเดตล่าสุด',agree:'การสมัครหมายถึงคุณยอมรับ{t} และได้อ่าน{p}แล้ว',contact:'ติดต่อ',noContact:'จะเพิ่มอีเมลติดต่อที่นี่'}};
const lg=k=>LGT[L][k];
// each section: [heading, text] or [heading, [bullet, bullet, …]]
const LEGAL_TXT={en:{privacy:[
['Who we are','Relo is a marketplace where people in Thailand buy and sell secondhand fashion. This page explains what we know about you, why, and what you can do about it under Thailand\'s Personal Data Protection Act (PDPA).'],
['What we collect',['Account: your email, username and password. Passwords are stored scrambled, so we can\'t read them.','Profile (if you add it): photo, a short text about you, location.','Listings, reviews, offers, chat messages, blocks and reports you make.','Delivery addresses: name, phone number, address and map pin.','Orders: what was bought, the price, courier, tracking number and delivery address.','Sellers: legal name, phone, ship-from address, type and number of your government ID, a photo of the ID and a selfie.','On your own device: saved items, baskets, saved searches and which chats you\'ve read. These stay in your browser.']],
['Why we use it',['To run your account and the marketplace, and to handle your orders.','To check that sellers are who they say they are. We ask for your consent before you send ID photos.','To deal with reports, scams and problems with orders.']],
['Who can see what',['Everyone: your username, profile photo, text and location, your listings, whether you\'re a verified seller, your number of sales, and reviews you write or receive.','The other person in a chat: your messages and offers.','The seller of an order: your name, phone and delivery address, so they can send it.','Only you and the Relo team: your email, ID, selfie and seller details. Buyers never see your ID.','Only the Relo team: reports.','We don\'t sell your data.']],
['Services we use',['Supabase stores the accounts, database and photos.','GitHub Pages hosts the website. jsDelivr and Google Fonts deliver code and fonts.','OpenStreetMap shows the map and looks up the area you choose for an address.','These services may keep data on servers outside Thailand, and can see technical details such as your IP address when your browser connects to them.']],
['How long we keep it','We keep your data while you have an account. When you delete your account, your profile, listings, photos, chats, addresses, reviews, orders you placed and ID documents are deleted. A seller you bought from may already have written down your delivery details, and orders placed with you as a seller stay in the buyer\'s history. Reports are kept, but no longer linked to your account. Backups can take longer to clear.'],
['Your rights','You can ask to see, correct, get a copy of, limit or delete your data, object to how it\'s used, and take back your consent at any time. You can edit your profile, addresses and seller details in the app, and delete your account in Account › Settings. You can also complain to Thailand\'s Personal Data Protection Committee (PDPC).'],
['Changes','If we change this page in an important way, we\'ll tell you in the app.']],
terms:[
['Using Relo','Relo lets members sell secondhand fashion to each other. The sale is between the buyer and the seller. Relo provides the website and is not the owner or seller of the items. You must be 20 or older, or have a parent or guardian\'s permission.'],
['Test version','Relo is still being tested. Payment in the app is a demo: no money is taken or held by Relo yet. Items from sample sellers aren\'t for sale.'],
['Your account','Use correct details, keep your password private and don\'t use someone else\'s account or ID. You\'re responsible for what happens in your account.'],
['Selling',['Only sell things you own and have with you.','Use your own photos, describe the item honestly and show any flaws.','Send the item promptly after it\'s ordered and add the real tracking number.','Send correct ID and address details before listing.']],
['Not allowed',['Fakes, copies and stolen goods.','Anything illegal to sell in Thailand, weapons, drugs, and unsafe or recalled items.','Used underwear, and anything that isn\'t fashion.','Asking people to pay outside Relo, scams, spam, threats or harassment.','Fake reviews, or reviewing yourself with another account.']],
['Offers and orders','When an offer is accepted, both sides are expected to go through with it. Prices are in Thai baht. Shipping prices are estimates by parcel size. Tap "I got my order" only when the parcel has arrived.'],
['Problems with an order','Message the seller first. If you can\'t agree, report the member and tell us what happened. Nothing here takes away your rights under Thai consumer law.'],
['Reviews and content','Reviews must be about a real order. You keep the rights to your photos and text, and let Relo show them in the app so people can see your listings. We may remove listings, reviews or accounts that break these rules.'],
['Our responsibility','We try to keep Relo working and safe, but we can\'t promise that it will always be available or that every member is honest. As far as the law allows, Relo isn\'t responsible for losses from deals between members.'],
['Law','Thai law applies to these terms.']]},
th:{privacy:[
['เราเป็นใคร','Relo เป็นตลาดซื้อขายแฟชั่นมือสองระหว่างคนในประเทศไทย หน้านี้อธิบายว่าเรามีข้อมูลอะไรของคุณ ใช้ทำอะไร และคุณมีสิทธิอะไรตามพระราชบัญญัติคุ้มครองข้อมูลส่วนบุคคล (PDPA)'],
['ข้อมูลที่เราเก็บ',['บัญชี: อีเมล ชื่อผู้ใช้ และรหัสผ่าน รหัสผ่านถูกเข้ารหัสไว้ เราอ่านไม่ได้','โปรไฟล์ (ถ้าคุณเพิ่ม): รูป ข้อความแนะนำตัว และพื้นที่ที่อยู่','รายการสินค้า รีวิว ข้อเสนอ ข้อความแชต การบล็อก และรายงานของคุณ','ที่อยู่จัดส่ง: ชื่อ เบอร์โทร ที่อยู่ และหมุดบนแผนที่','คำสั่งซื้อ: สินค้า ราคา ขนส่ง เลขพัสดุ และที่อยู่จัดส่ง','ผู้ขาย: ชื่อตามบัตร เบอร์โทร ที่อยู่ส่งของ ประเภทและเลขบัตรที่ออกโดยราชการ รูปบัตร และรูปเซลฟี่','ในเครื่องของคุณ: สินค้าที่บันทึก ตะกร้า การค้นหาที่บันทึก และแชตที่อ่านแล้ว ข้อมูลนี้อยู่ในเบราว์เซอร์ของคุณ']],
['เราใช้ข้อมูลทำอะไร',['เพื่อให้บัญชีและตลาดทำงานได้ และจัดการคำสั่งซื้อของคุณ','เพื่อตรวจว่าผู้ขายเป็นตัวจริง เราขอความยินยอมก่อนที่คุณจะส่งรูปบัตร','เพื่อจัดการรายงาน การหลอกลวง และปัญหาเรื่องคำสั่งซื้อ']],
['ใครเห็นอะไรบ้าง',['ทุกคน: ชื่อผู้ใช้ รูป ข้อความแนะนำตัวและพื้นที่ในโปรไฟล์ รายการสินค้า สถานะผู้ขายที่ยืนยันแล้ว จำนวนที่ขายได้ และรีวิวที่คุณเขียนหรือได้รับ','คู่สนทนาในแชต: ข้อความและข้อเสนอของคุณ','ผู้ขายของคำสั่งซื้อ: ชื่อ เบอร์โทร และที่อยู่จัดส่งของคุณ เพื่อส่งของ','เฉพาะคุณและทีม Relo: อีเมล บัตร รูปเซลฟี่ และข้อมูลผู้ขาย ผู้ซื้อไม่เห็นบัตรของคุณ','เฉพาะทีม Relo: รายงาน','เราไม่ขายข้อมูลของคุณ']],
['บริการที่เราใช้',['Supabase เก็บบัญชี ฐานข้อมูล และรูปภาพ','GitHub Pages ให้บริการเว็บไซต์ ส่วน jsDelivr และ Google Fonts ส่งโค้ดและฟอนต์','OpenStreetMap แสดงแผนที่และค้นหาพื้นที่ที่คุณเลือกในที่อยู่','บริการเหล่านี้อาจเก็บข้อมูลไว้บนเซิร์ฟเวอร์นอกประเทศไทย และเห็นข้อมูลทางเทคนิค เช่น ไอพีแอดเดรส เมื่อเบราว์เซอร์ของคุณเชื่อมต่อ']],
['เก็บไว้นานแค่ไหน','เราเก็บข้อมูลไว้ตราบที่คุณมีบัญชี เมื่อคุณลบบัญชี โปรไฟล์ รายการสินค้า รูป แชต ที่อยู่ รีวิว คำสั่งซื้อที่คุณสั่ง และเอกสารยืนยันตัวตนจะถูกลบ ผู้ขายที่คุณเคยซื้ออาจจดข้อมูลจัดส่งไว้แล้ว และคำสั่งซื้อที่มีคนสั่งจากคุณจะยังอยู่ในประวัติของผู้ซื้อ รายงานจะยังเก็บไว้แต่ไม่เชื่อมกับบัญชีของคุณ ข้อมูลสำรองอาจใช้เวลาลบนานกว่านั้น'],
['สิทธิของคุณ','คุณขอดู แก้ไข รับสำเนา จำกัดการใช้ หรือลบข้อมูล คัดค้านการใช้ข้อมูล และถอนความยินยอมได้ทุกเมื่อ คุณแก้ไขโปรไฟล์ ที่อยู่ และข้อมูลผู้ขายได้ในแอป และลบบัญชีได้ที่ บัญชี › ตั้งค่า คุณยังร้องเรียนต่อสำนักงานคณะกรรมการคุ้มครองข้อมูลส่วนบุคคล (สคส.) ได้'],
['การเปลี่ยนแปลง','หากเราแก้ไขหน้านี้ในเรื่องสำคัญ เราจะแจ้งในแอป']],
terms:[
['การใช้ Relo','Relo ให้สมาชิกซื้อขายแฟชั่นมือสองกันเอง การซื้อขายเป็นเรื่องระหว่างผู้ซื้อกับผู้ขาย Relo เป็นผู้ให้บริการเว็บไซต์ ไม่ใช่เจ้าของหรือผู้ขายสินค้า คุณต้องมีอายุ 20 ปีขึ้นไป หรือได้รับอนุญาตจากผู้ปกครอง'],
['เวอร์ชันทดลอง','Relo ยังอยู่ในช่วงทดลอง การชำระเงินในแอปเป็นการสาธิต Relo ยังไม่รับหรือถือเงินใด ๆ สินค้าจากผู้ขายตัวอย่างไม่ได้ขายจริง'],
['บัญชีของคุณ','ใช้ข้อมูลจริง เก็บรหัสผ่านเป็นความลับ และห้ามใช้บัญชีหรือบัตรของคนอื่น คุณรับผิดชอบสิ่งที่เกิดขึ้นในบัญชีของคุณ'],
['การขาย',['ขายเฉพาะของที่เป็นของคุณและอยู่กับคุณ','ใช้รูปที่ถ่ายเอง บรรยายสินค้าตามจริง และบอกตำหนิทั้งหมด','ส่งของโดยเร็วหลังมีคำสั่งซื้อ และใส่เลขพัสดุจริง','ส่งข้อมูลบัตรและที่อยู่ที่ถูกต้องก่อนลงขาย']],
['สิ่งที่ห้าม',['ของปลอม ของเลียนแบบ และของที่ถูกขโมย','สิ่งที่กฎหมายไทยห้ามขาย อาวุธ ยาเสพติด และสินค้าที่ไม่ปลอดภัยหรือถูกเรียกคืน','ชุดชั้นในใช้แล้ว และสิ่งที่ไม่ใช่แฟชั่น','การให้จ่ายเงินนอก Relo การหลอกลวง สแปม การข่มขู่หรือคุกคาม','รีวิวปลอม หรือรีวิวตัวเองด้วยบัญชีอื่น']],
['ข้อเสนอและคำสั่งซื้อ','เมื่อตกลงราคาแล้ว ทั้งสองฝ่ายควรซื้อขายตามที่ตกลง ราคาเป็นเงินบาท ค่าส่งเป็นราคาประมาณตามขนาดพัสดุ กด "ได้รับสินค้าแล้ว" เมื่อพัสดุถึงมือแล้วเท่านั้น'],
['ปัญหาเรื่องคำสั่งซื้อ','ส่งข้อความหาผู้ขายก่อน หากตกลงกันไม่ได้ ให้รายงานสมาชิกและเล่าให้เราฟังว่าเกิดอะไรขึ้น ข้อกำหนดนี้ไม่ตัดสิทธิของคุณตามกฎหมายคุ้มครองผู้บริโภค'],
['รีวิวและเนื้อหา','รีวิวต้องมาจากคำสั่งซื้อจริง รูปและข้อความยังเป็นของคุณ โดยคุณอนุญาตให้ Relo แสดงในแอปเพื่อให้คนเห็นสินค้าของคุณ เราอาจลบรายการ รีวิว หรือบัญชีที่ทำผิดข้อกำหนด'],
['ความรับผิดชอบของเรา','เราพยายามให้ Relo ใช้งานได้และปลอดภัย แต่รับประกันไม่ได้ว่าจะใช้งานได้ตลอดเวลาหรือสมาชิกทุกคนจะซื่อสัตย์ เท่าที่กฎหมายอนุญาต Relo ไม่รับผิดชอบต่อความเสียหายจากการซื้อขายระหว่างสมาชิก'],
['กฎหมาย','ข้อกำหนดนี้อยู่ภายใต้กฎหมายไทย']]}};
const lgLink=k=>`<a class="lnk" href="#${k}" data-a="legal" data-id="${k}">${lg(k)}</a>`;
const lgFoot=()=>`<div class="legalf">${lgLink('privacy')} · ${lgLink('terms')}</div>`;
const lgAgree=()=>`<div class="sub" style="text-align:center">${lg('agree').replace('{t}',lgLink('terms')).replace('{p}',lgLink('privacy'))}</div>`;
function legalHTML(){const k=S.lg;return `<div class="phead">${pgBack()}</div><article class="legal"><h2>${lg(k)}</h2><div class="sub">${lg('upd')} ${LEGAL.updated[L]}</div>
${LEGAL_TXT[L][k].map(([h,x])=>`<h3>${esc(h)}</h3>${Array.isArray(x)?`<ul>${x.map(l=>`<li>${esc(l)}</li>`).join('')}</ul>`:`<p>${esc(x)}</p>`}`).join('')}
<h3>${lg('contact')}</h3><p>${LEGAL.contact?`<a href="mailto:${esc(LEGAL.contact)}">${esc(LEGAL.contact)}</a>`:lg('noContact')}</p>
<p style="margin-top:20px">${lgLink(k==='privacy'?'terms':'privacy')}</p></article>`}

/* Asking prices (THB) from public Thai secondhand listings, gathered by hand on 2026-12-28.
   These are what sellers asked, not what buyers paid. No seller details are stored.
   Condition is mostly not stated on the source pages, so it is not used.
   Row: [type, brand, price, page it was seen on]. ex = ennxo.com/product/, jz = jeansza.com */
const PRC_DATE={en:'Dec 2026',th:'ธ.ค. 2026'};
const PRC_DATA=[
['tops','uniqlo',80,'ex626679'],['tops','uniqlo',160,'ex626679'],['tops','uniqlo',200,'ex868203'],['tops','uniqlo',250,'ex1037405'],
['tops','uniqlo',290,'ex868203'],['tops','uniqlo',350,'ex626702'],['tops','uniqlo',390,'ex868203'],
['pants','uniqlo',160,'ex626679'],['pants','uniqlo',299,'ex683158'],['pants','uniqlo',350,'ex626348'],['pants','uniqlo',350,'ex683158'],['pants','uniqlo',500,'ex683158'],
['outerwear','uniqlo',350,'ex626679'],['outerwear','uniqlo',350,'ex1127141'],['outerwear','uniqlo',390,'ex1110542'],['outerwear','uniqlo',420,'ex1127141'],['outerwear','uniqlo',550,'ex626702'],
['tops','nike',100,'ex1004989'],['tops','nike',150,'ex1004989'],['tops','nike',150,'ex1141424'],['tops','nike',200,'ex364841'],['tops','nike',370,'ex618268'],
['shoes','nike',350,'ex1004989'],['shoes','nike',480,'ex1108386'],['shoes','nike',500,'ex1004989'],['shoes','nike',550,'ex637046'],['shoes','nike',1000,'ex1085422'],
['shoes','nike',1290,'ex1004989'],['shoes','nike',2200,'ex1004989'],['shoes','nike',2600,'ex1004989'],['shoes','nike',2700,'ex1082889'],['shoes','nike',2800,'ex1085422'],
['shoes','adidas',450,'ex542997'],['shoes','adidas',1100,'ex660224'],['shoes','adidas',1290,'ex1148852'],['shoes','adidas',1300,'ex1148852'],
['shoes','adidas',1400,'ex1148852'],['shoes','adidas',1450,'ex660224'],['shoes','adidas',1650,'ex660224'],
['pants','levis',190,'ex1136728'],['pants','levis',350,'ex1183743'],['pants','levis',390,'ex662499'],['pants','levis',450,'jz'],['pants','levis',500,'ex1110306'],
['pants','levis',590,'jz/jeansza-shop-th/levi-s-501-size-standard-w31-w34'],['pants','levis',690,'jz'],['pants','levis',990,'ex662499'],['pants','levis',3000,'ex662499'],['pants','levis',3500,'ex1100528']];

const seed = [
  ['فراولة طازجة','فواكه','٢٥٠ جم','strawberry',1250],
  ['بروكلي أخضر','خضروات','٥٠٠ جم','broccoli',790],
  ['كرواسون بالزبدة','مخبوزات','حبتان','croissant',600],
  ['حليب كامل الدسم','ألبان','١ لتر','glass_of_milk',650],
  ['تفاح أحمر','فواكه','١ كجم','apple',950],
  ['أفوكادو','فواكه','حبة','avocado',450],
  ['طماطم محلية','خضروات','١ كجم','tomato',500],
  ['جبن شيدر','ألبان','٢٠٠ جم','cheese_wedge',1500],
  ['موز','فواكه','١ كجم','banana',650],
  ['خبز فرنسي','مخبوزات','رغيف','baguette_bread',350],
  ['جزر','خضروات','١ كجم','carrot',495],
  ['عصير استوائي','مشروبات','٥٠٠ مل','tropical_drink',800]
].map(([name,category,unit,id,price])=>({name,category,unit,id,price}));


const names=['Fresh strawberries','Broccoli','Butter croissants','Whole milk','Red apples','Avocado','Local tomatoes','Cheddar','Bananas','Baguette','Carrots','Tropical juice'];
const units=['250 g','500 g','2 pcs','1 L','1 kg','1 pc','1 kg','200 g','1 kg','1 pc','1 kg','500 ml'];

const pictures=[...seed.map(p=>p.id),'basket'];
const db=read('qitaf-catalog',null) || {
  products:seed.map((p,i)=>({...p,image:p.id,english:names[i],unitEn:units[i],discount:offers[p.id]||0})),
  groups:[...new Set(seed.map(p=>p.category))].map((name,i)=>({name,english:['Fruit','Vegetables','Bakery','Dairy','Drinks'][i]})),
  users:[],brand:'قطاف',brandEn:'Qitaf'
};
const stages=['جديد','قيد التجهيز','خرج للتوصيل','تم التسليم','ملغي'];
const escapeText=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function registerProfile(name){
  if(name && !db.users.some(u=>u.name===name)){
    db.users.push({name});
    localStorage.setItem('qitaf-catalog',JSON.stringify(db));
  }
}
registerProfile(state.profile);
const brand=escapeText(t(db.brand,db.brandEn));

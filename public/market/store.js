
const englishNames={strawberry:'Strawberries',apple:'Apples',banana:'Bananas',carrot:'Carrots',avocado:'Avocado',broccoli:'Broccoli',croissant:'Butter croissant',glass_of_milk:'Fresh milk',basket:'Milk carton',tomato:'Tomatoes',baguette_bread:'Baguette',cheese_wedge:'Cheddar',tropical_drink:'Tropical juice'};
const lexicon={'بحث في الطلبات':'Search orders','سجل الطلبات':'Order history','تحديث':'Refresh',
 'دخول / حساب':'Sign in','كاش':'Cash','حوالة بنكية':'Bank transfer','شيكل':'Shekel','دولار':'Dollar','الكل':'All','العروض':'Offers','المفضلة':'Favorites','تواصل':'Contact','نسخ الرسالة':'Copy message','النص للنسخ فقط':'Copy only, no direct sending','نسخ':'Copy',
 'تسجيل الدخول':'Sign in','إنشاء حساب':'Create account','حساب عميل':'Customer account','الاسم':'Name','الهاتف':'Phone','رقم الهاتف':'Phone number','البريد الإلكتروني':'Email','كلمة المرور':'Password','خروج':'Sign out','دخول':'Sign in','تسجيل':'Register','لديّ حساب':'Sign in instead','تأكيد الطلب':'Place order',
 'طلباتي':'My orders','السوق':'Shop','المنتج':'Item','الإجمالي':'Total','الصنف':'Product','الكمية':'Quantity','سعر الوحدة':'Unit price','القيمة':'Amount','فاتورة':'Receipt','التوصيل':'Delivery','طباعة الفاتورة':'Print receipt','الطلب':'Order','المرتجع':'Refund','الصافي':'Net','لا توجد سجلات بعد':'No records yet','سجل الطلبات':'Orders','رقم':'No.','التاريخ':'Date','العميل':'Customer','المصدر':'Source','الدفع':'Payment','الحالة':'Status','عرض':'View','جديد':'New','جاهز':'Ready','في الطريق':'On the way','مكتمل':'Complete','ملغي':'Cancelled','مرتجع':'Returned',
 'الموقع':'Location','موقعي':'Locate me','الخريطة':'Map','حساب الطريق':'Route quote','الشراء كزائر':'Guest checkout','سلّتي':'Cart','استلام من المحل':'Store pickup','توصيل للمنزل':'Delivery','طريقة الدفع':'Payment','كل الأقسام':'All categories','الترتيب':'Sort','الأقل سعرًا':'Price ↑','الأعلى سعرًا':'Price ↓','تحديث':'Refresh','ابحث عن منتج':'Search products','اختر المنتجات لإضافتها هنا':'Select products to add them here','لا توجد منتجات مطابقة':'No matching items','خط العرض':'Latitude','خط الطول':'Longitude','إيصال الحوالة':'Transfer receipt','قطعة':'piece','عبوة':'pack','كرتونة':'carton','كجم':'kg','متاح':'Available','جملة من':'Wholesale from','غير متاح':'Unavailable','العنوان داخل':'Address in','فلسطين':'Palestine','استلام من الفرع أو توصيل إلى':'Pickup or delivery to','توصيل':'Delivery','رام الله':'Ramallah','البيرة':'Al-Bireh','نابلس':'Nablus','وسط':'Central','مواد غذائية':'Groceries','طازج':'Fresh','الحوالة':'Transfer','قيد المراجعة':'Pending','معتمدة':'Approved','مرفوضة':'Rejected','كم':'km','مشمولة':'Included','الضريبة':'Tax','منتهي':'Expired','فتح موقع العميل':'View location','تمت العملية بنجاح':'Success'
};
const translations=new RegExp(Object.keys(lexicon).sort((a,b)=>b.length-a.length).join('|'),'g');
let english=localStorage.getItem('market-lang')==='en';
let viewFilter='all',orderBy=0;
const localLikes=()=>JSON.parse(localStorage.getItem('market-favorites')||'[]');
const likes=()=>role==='customer'?data.likes:localLikes();
const labelOf=p=>english&&page==='shop'?p.english||englishNames[p.image]||p.name:p.name;
const discounted=(p,n)=>Math.round(n*(100-p.discount)/100);

function translate(){
 if(!english||!['shop','orders'].includes(page)||!['customer','guest'].includes(role))return;
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 let node;
 while(node=walker.nextNode()){
  if(node.parentElement.closest('script,.leaflet-container,[data-cmd=language]'))continue;
  if(/[\u0600-\u06ff]/.test(node.data))node.data=node.data.replace(translations,m=>lexicon[m]);
 }
 for(const el of document.querySelectorAll('[placeholder]'))el.placeholder=lexicon[el.placeholder]||el.placeholder;
}
const translator=new MutationObserver(translate);
translator.observe(document.body,{childList:true,subtree:true});
async function storeAction(cmd,id){
 if(cmd==='language'){english=!english;localStorage.setItem('market-lang',english?'en':'ar');render()}
 if(cmd==='browse')$('#browse').focus();
 if(cmd==='night'){
  const dark=document.body.classList.toggle('dark');
  localStorage.setItem('market-night',String(dark));
  const button=$('[data-cmd=night]');
  button.setAttribute('aria-pressed',dark);
  button.innerHTML=icon(dark?'sun':'moon');
 }
 if(cmd==='group'||cmd==='filter'){
  if(cmd==='filter'){
   viewFilter=id;
   if(page!=='shop'){page='shop';render()}
   $('#query').value='';
  }
  const selected=cmd==='group'?id:'';
  for(const button of document.querySelectorAll('#filters button'))button.setAttribute('aria-pressed',button.dataset.id===selected);
  catalog();
  if(cmd==='filter')$('#browse').focus();
 }
 if(cmd==='contact')modal('تواصل','<p>النص للنسخ فقط</p><textarea id="text"></textarea>'+btn('copy','نسخ الرسالة'));
 if(cmd==='copy'){try{await navigator.clipboard.writeText($('#text').value);$('#popup').close()}catch{$('#text').select()}}
 if(cmd==='like'){
  try{
   if(role==='customer')data.likes=(await auxiliary('like',{id})).likes;
   else {
    const set=new Set(localLikes());if(set.has(+id))set.delete(+id);else set.add(+id);
    localStorage.setItem('market-favorites',JSON.stringify([...set]));
   }
   if(page==='shop'){
    catalog();
    (document.querySelector('[data-cmd=like][data-id="'+id+'"]')||$('#browse')).focus({preventScroll:true});
   }
  }catch(e){notify(e.message)}
 }
}


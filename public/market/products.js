const normalizeSearch=value=>String(value??'').normalize('NFKC').trim().toLowerCase()
 .replace(/[أإآٱ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي')
 .replace(/[\u0640\u064b-\u065f\u0670]/g,'').replace(/\s+/g,' ');
const categoryKinds=[
 ['meat','اللحوم',['لحوم','اللحوم','لحم','اللحوم الحمراء','لحوم حمراء','لحوم طازجة','meat','fresh meat']],
 ['veg','الخضار',['خضار','الخضار','خضروات','الخضروات','vegetables','veggies']],
 ['fruit','الفواكه',['فواكه','الفواكه','فاكهة','الفاكهة','fruit','fruits']],
 ['dairy','الألبان',['ألبان','الألبان','ألبان وأجبان','dairy']],
 ['bakery','المخبوزات',['مخبوزات','المخبوزات','مخبز','bakery','bread']],
 ['drinks','المشروبات',['مشروبات','المشروبات','عصائر','العصائر','drinks','beverages']],
 ['poultry','الدواجن',['دواجن','الدواجن','دجاج','الدجاج','poultry']],
 ['seafood','الأسماك',['أسماك','الأسماك','سمك','seafood','fish']],
];
const kindByQuery=new Map(categoryKinds.flatMap(kind=>kind[2].map(q=>[normalizeSearch(q),kind])));
const departmentKind=value=>kindByQuery.get(normalizeSearch(value).replace(/^قسم /,''));
const categoryKey=name=>departmentKind(name)?.[0]||normalizeSearch(name);
const categoryText=name=>{
 const kind=departmentKind(name);
 return kind?kind[1]:name;
};
let selectedCategory='',catalogQuery='';
function categoriesFor(goods=data.goods){
 const groups=new Map();
 for(const item of goods){
  const name=String(item.category??'').trim(),key=categoryKey(name);
  if(!key)continue;
  if(!groups.has(key))groups.set(key,{key,name,photo:null,count:0});
  const group=groups.get(key);group.count++;
  if(!group.photo&&(Number(item.hasImage)||(item.image&&item.image!=='basket')))group.photo=item;
 }
 return [...groups.values()];
}
function displayCategories(){
 const groups=categoriesFor();
 if(groups.length||!br)return groups;
 // Empty-branch navigation stays usable without claiming stock.
 return ['veg','fruit','meat','dairy'].map(key=>{
  const kind=categoryKinds.find(item=>item[0]===key);
  return {key,name:kind[1],photo:null,count:0,art:{veg:'carrot',fruit:'apple',dairy:'glass_of_milk'}[key]};
 });
}
function categoryFromQuery(term){
 if(!term)return '';
 // Known category intent wins, even if this branch has no such department.
 const kind=departmentKind(term);
 if(kind)return kind[0];
 return categoriesFor().find(group=>normalizeSearch(group.name)===term||normalizeSearch(categoryText(group.name))===term)?.key||'';
}
function categoryTile(group,compact=false){
 const label=categoryText(group.name);
 const fallback=group.key==='meat'
  ?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 3c4 0 6 3 5 6-.7 2.5-2.5 5-5.5 5.4-1.1.2-2.2 0-3.1-.4l-2 2 .2 1.2a1.7 1.7 0 0 1-2.9 1.5l-2.2-2.2a1.7 1.7 0 0 1 1.5-2.9l1.2.2 2-2c-.4-.9-.6-1.9-.4-3C10.3 5.4 13.5 3 16 3Z"/></svg>'
  :icon(group.key?'layout-grid':'shopping-bag');
 const art=group.photo?`<img src="${esc(productPhoto(group.photo))}" loading="lazy" decoding="async" alt="">`:fallback;
 return `<button type="button" class="category-tile ${compact?'compact':''}" data-cmd="group" data-id="${esc(group.key)}" aria-pressed="false">
  <span class="category-art" aria-hidden="true">${art}</span>
  <span class="category-tile-label">${esc(label)}</span>
  ${compact?'':`<small>${group.count?group.count+' منتج':'لا توجد منتجات'}</small>`}
 </button>`;
}
function filterShop(){
 const groups=displayCategories(),label='تسوّق حسب القسم';
 return `<section class="department-section" id="departments" tabindex="-1" aria-labelledby="departments-title">
  <h2 id="departments-title">${label}</h2>
  ${br&&!data.goods.length?'<p class="department-note">تقدر تتصفّح الأقسام. المنتجات بتظهر هون بعد إضافتها للفرع.</p>':''}
  ${groups.length?`<nav id="filters" class="category-grid" aria-label="${label}">
   ${categoryTile({key:'',name:'كل المنتجات',count:data.goods.length})}
   ${groups.map(group=>categoryTile(group)).join('')}
  </nav>`:''}
 </section>
 <div class="row browse" id="browse" tabindex="-1"><h2 id="resultTitle" aria-live="polite"></h2>
 <select id="sort" aria-label="الترتيب">${options({0:'الترتيب الافتراضي',1:'الأقل سعرًا','-1':'الأعلى سعرًا'},orderBy)}</select></div>`;
}
function updateResults(term,activeCategory){
 const titles={all:'المنتجات',offers:'العروض والتخفيضات',likes:'المفضلة'};
 $('.hero').hidden=!!term||viewFilter!=='all';
 const group=categoriesFor().find(item=>item.key===activeCategory);
 const kind=categoryKinds.find(item=>item[0]===activeCategory);
 $('#resultTitle').textContent=group?categoryText(group.name):kind?kind[1]:term?'نتائج البحث':titles[viewFilter];
 for(const button of document.querySelectorAll('[data-cmd=group]'))button.setAttribute('aria-pressed',String(button.dataset.id===activeCategory));
 for(const button of document.querySelectorAll('[data-cmd=filter]'))button.setAttribute('aria-pressed',String(button.dataset.id===viewFilter));
}
function storefrontProducts(list,category='',animate=false){
 const empty=!br?'لا توجد فروع متاحة الآن. جرّب لاحقًا.':
 category?'لا توجد منتجات متاحة في هذا القسم لهذا الفرع.':
 !data.goods.length?'لم تُضف منتجات لهذا الفرع بعد.':
 viewFilter==='likes'?'لا توجد منتجات مفضلة هنا':'لا توجد منتجات مطابقة';
 if(!list.length)return `<div class="noResults"><p>${empty}</p>${data.goods.length?btn('filter','عرض الكل','all'):''}</div>`;
 const saved=likes();
 return list.map((p,i)=>{
  const name=esc(labelOf(p));
  const available=valid(p)&&p.stock>0;
  return `<article class="product${animate&&i<8?' product-enter product-step-'+Math.min(i,4):''}" data-shop-product="${p.id}">
   <button type="button" class="heartBtn" data-cmd="like" data-id="${p.id}" aria-label="المفضلة ${name}" aria-pressed="${saved.includes(p.id)}">${icon('heart')}</button>
   ${p.discount?`<b class="saleTag">−${p.discount}%</b>`:''}
   <img loading="lazy" src="${esc(productPhoto(p))}" alt="">
   <h3>${btn('productDetails',name,p.id,'product-title')}</h3>
   <div class="product-hover"><p>${esc(p.description||'لا يوجد وصف')}</p>
   <small>${esc(p.category)} · ${esc(p.unit)} · المتاح: ${p.stock/1000}</small></div>
   ${p.unit==='كجم'&&available?btn('productDetails','اختيار الوزن أو المبلغ',p.id,'soft choose-weight'):''}
   <small>${esc(p.unit)} · ${available?`متاح ${p.stock/1000}`:'غير متاح'}</small>
   <small>جملة من ${p.threshold} · ${money(discounted(p,p.bulk),cur)}</small>
   <div class="row"><strong>${money(discounted(p,p.price),cur)} ${p.discount?`<del>${money(p.price,cur)}</del>`:''}</strong>
   <button type="button" data-cmd="add" data-id="${p.id}" aria-label="إضافة إلى السلة ${name}" ${available?'':'disabled'}>+</button></div>
   </article>`;
 }).join('');
}

const normalizeSearch=value=>String(value??'').normalize('NFKC').trim().toLowerCase()
 .replace(/[أإآٱ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي')
 .replace(/[\u0640\u064b-\u065f\u0670]/g,'').replace(/\s+/g,' ');
const categoryKinds=[
 ['meat','اللحوم','Meat',['لحوم','اللحوم','لحم','اللحوم الحمراء','لحوم حمراء','لحوم طازجة','meat','fresh meat']],
 ['veg','الخضار','Vegetables',['خضار','الخضار','خضروات','الخضروات','vegetables','veggies']],
 ['fruit','الفواكه','Fruit',['فواكه','الفواكه','فاكهة','الفاكهة','fruit','fruits']],
 ['dairy','الألبان','Dairy',['ألبان','الألبان','ألبان وأجبان','dairy']],
 ['bakery','المخبوزات','Bakery',['مخبوزات','المخبوزات','مخبز','bakery','bread']],
 ['drinks','المشروبات','Drinks',['مشروبات','المشروبات','عصائر','العصائر','drinks','beverages']],
 ['poultry','الدواجن','Poultry',['دواجن','الدواجن','دجاج','الدجاج','poultry']],
 ['seafood','الأسماك','Seafood',['أسماك','الأسماك','سمك','seafood','fish']],
];
const kindByQuery=new Map(categoryKinds.flatMap(kind=>kind[3].map(q=>[normalizeSearch(q),kind])));
const departmentKind=value=>kindByQuery.get(normalizeSearch(value).replace(/^قسم /,''));
const categoryKey=name=>departmentKind(name)?.[0]||normalizeSearch(name);
const categoryText=name=>{
 const kind=departmentKind(name);
 return kind?localText(kind[1],kind[2]):english?(lexicon[name]||name):name;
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
  ${compact?'':`<small>${group.count} ${localText('منتج','items')}</small>`}
 </button>`;
}
function filterShop(){
 const groups=categoriesFor(),label=localText('تسوّق حسب القسم','Shop by category');
 return `<section class="department-section" id="departments" tabindex="-1" aria-labelledby="departments-title">
  <h2 id="departments-title">${label}</h2>
  ${groups.length?`<nav id="filters" class="category-grid" aria-label="${label}">
   ${categoryTile({key:'',name:localText('كل المنتجات','All products'),count:data.goods.length})}
   ${groups.map(group=>categoryTile(group)).join('')}
  </nav>`:''}
 </section>
 <div class="row browse" id="browse" tabindex="-1"><h2 id="resultTitle" aria-live="polite"></h2>
 <select id="sort" aria-label="${localText('الترتيب','Sort')}">${options({0:localText('الترتيب الافتراضي','Featured'),1:'الأقل سعرًا','-1':'الأعلى سعرًا'},orderBy)}</select></div>`;
}
function updateResults(term,activeCategory){
 const titles={all:localText('المنتجات','Products'),offers:localText('العروض والتخفيضات','Offers'),likes:localText('المفضلة','Favorites')};
 $('.hero').hidden=!!term||viewFilter!=='all';
 const group=categoriesFor().find(item=>item.key===activeCategory);
 const kind=categoryKinds.find(item=>item[0]===activeCategory);
 $('#resultTitle').textContent=group?categoryText(group.name):kind?localText(kind[1],kind[2]):term?localText('نتائج البحث','Search results'):titles[viewFilter];
 for(const button of document.querySelectorAll('[data-cmd=group]'))button.setAttribute('aria-pressed',String(button.dataset.id===activeCategory));
 for(const button of document.querySelectorAll('[data-cmd=filter]'))button.setAttribute('aria-pressed',String(button.dataset.id===viewFilter));
}
function storefrontProducts(list){
 const empty=!br?localText('لا توجد فروع متاحة الآن. جرّب لاحقًا.','No branches are available yet.'):
 !data.goods.length?localText('لم تُضف منتجات لهذا الفرع بعد.','No products at this branch yet.'):
 viewFilter==='likes'?localText('لا توجد منتجات مفضلة هنا','No favorites here'):localText('لا توجد منتجات مطابقة','No matching products');
 if(!list.length)return `<div class="noResults"><p>${empty}</p>${data.goods.length?btn('filter',localText('عرض الكل','Show all'),'all'):''}</div>`;
 const saved=likes();
 return list.map(p=>{
  const name=esc(labelOf(p));
  const available=valid(p)&&p.stock>0;
  return `<article class="product" data-shop-product="${p.id}">
   <button type="button" class="heartBtn" data-cmd="like" data-id="${p.id}" aria-label="${localText('المفضلة','Favorite')} ${name}" aria-pressed="${saved.includes(p.id)}">${icon('heart')}</button>
   ${p.discount?`<b class="saleTag">−${p.discount}%</b>`:''}
   <img loading="lazy" src="${esc(productPhoto(p))}" alt="">
   <h3>${btn('productDetails',name,p.id,'product-title')}</h3>
   <div class="product-hover"><p>${esc(p.description||localText('لا يوجد وصف','No description'))}</p>
   <small>${esc(p.category)} · ${esc(p.unit)} · ${localText('المتاح','Available')}: ${p.stock/1000}</small></div>
   ${p.unit==='كجم'&&available?btn('productDetails',localText('اختيار الوزن أو المبلغ','Choose weight or budget'),p.id,'soft choose-weight'):''}
   <small>${esc(p.unit)} · ${available?`متاح ${p.stock/1000}`:'غير متاح'}</small>
   <small>جملة من ${p.threshold} · ${money(discounted(p,p.bulk),cur)}</small>
   <div class="row"><strong>${money(discounted(p,p.price),cur)} ${p.discount?`<del>${money(p.price,cur)}</del>`:''}</strong>
   <button type="button" data-cmd="add" data-id="${p.id}" aria-label="${localText('إضافة إلى السلة','Add to cart')} ${name}" ${available?'':'disabled'}>+</button></div>
   </article>`;
 }).join('');
}

const normalizeSearch=value=>String(value).trim().toLowerCase().replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/[\u064b-\u065f]/g,'');
function filterShop(){
 const groups=['',...new Set(data.goods.map(p=>p.category).filter(Boolean))];
 const label=localText('الأقسام','Categories');
 return `<div class="row browse" id="browse" tabindex="-1"><h2 id="resultTitle"></h2>
 <select id="sort" aria-label="${localText('الترتيب','Sort')}">${options({0:localText('الترتيب الافتراضي','Featured'),1:'الأقل سعرًا','-1':'الأعلى سعرًا'},orderBy)}</select></div>
 <nav id="filters" aria-label="${label}">
 ${groups.map((name,index)=>`<button type="button" data-cmd="group" data-id="${esc(name)}" aria-pressed="${index===0}">${esc(name||localText('الكل','All'))}</button>`).join('')}
 </nav>`;
}
function updateResults(term){
 const titles={
  all:localText('تسوّق حسب القسم','Shop by category'),
  offers:localText('العروض والتخفيضات','Offers'),
  likes:localText('المفضلة','Favorites')
 };
 $('.hero').hidden=!!term||viewFilter!=='all';
 $('#resultTitle').textContent=term?localText('نتائج البحث','Search results'):titles[viewFilter];
 for(const button of document.querySelectorAll('[data-cmd=filter]')){
  button.setAttribute('aria-pressed',button.dataset.id===viewFilter);
 }
}
function storefrontProducts(list){
 const empty=!br?localText('لم تُضف فروع بعد. سجّل الدخول من لوحة التحكم لإضافة متجر وفرع.','No branches yet. Sign in to the dashboard to set up your store.'):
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

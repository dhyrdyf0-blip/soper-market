const products=db.products.map(p=>({...p,name:t(p.name,p.english),unit:t(p.unit,p.unitEn),
  sale:Math.round(p.price*(100-p.discount)/100)}));
function render(){
  const term=normalize($('#search input').value);
  $('.hero').hidden=!!term||mode!=='all';
  $('#shop h2').textContent=term?t('نتائج البحث','Results'):mode==='all'?t('تسوّق حسب القسم','Shop by category'):labels[mode];
  filters();
  const list=products.filter(p=>(mode==='offers'?p.discount:mode==='likes'?liked(p):true)
    && (category===categories[0]||category===p.category)
    && normalize(p.name+' '+categoryName(p.category)).includes(term));
  list.sort((a,b)=>(a.sale-b.sale)*$('#shop select').value);
  $('#grid').innerHTML=list.map(p=>`<article>
    <button class="heart" data-like="${p.id}" aria-label="${labels.likes} ${escapeText(p.name)}" aria-pressed="${liked(p)}">${icon('heart')}</button>
    ${p.discount?`<b class="discount">−${p.discount}%</b>`:''}
    <img src="${p.image}.png" alt=""><h3>${escapeText(p.name)}</h3><small>${escapeText(p.unit)}</small>
    <div class="bar"><strong>${money(p.sale)} ${p.discount?`<del>${money(p.price)}</del>`:''}</strong>${controls(p)}</div></article>`).join('')
    ||`<p>${mode==='likes'?t('لا توجد منتجات مفضلة هنا','No favorites here'):t('لا توجد نتائج','No results')} <button data-action="all">${categoryName(categories[0])}</button></p>`;
  $('#count').textContent=items().reduce((sum,p)=>sum+cart[p.id],0);
  $('[data-action="likes"]').classList.toggle('saved',!!state.likes.length);
}




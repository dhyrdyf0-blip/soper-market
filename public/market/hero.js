function harvestHero(){
 const groups=categoriesFor().slice(0,4);
 return `<section class="hero" aria-labelledby="market-hero-title">
  <div class="hero-copy">
   <h1 id="market-hero-title">${localText('مقاضيك اليومية،<br><em>على طريقتك.</em>','Daily groceries,<br><em>your way.</em>')}</h1>
   <p>${localText('اختر قسمك وتسوّق من منتجات الفرع.','Pick a department and shop your branch.')}</p>
   ${groups.length?btn('browse',localText('تصفّح الأقسام','Browse categories'),'','cta'):''}
  </div>
  ${groups.length?`<div class="hero-departments">
   <h2>${localText('تسوّق حسب القسم','Shop by category')}</h2>
   <nav class="hero-category-grid" aria-label="${localText('أقسام مختارة','Featured departments')}">
    ${groups.map(group=>categoryTile(group,true)).join('')}
   </nav>
  </div>`:''}
 </section>`;
}

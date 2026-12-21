function harvestHero(){
 const groups=displayCategories().slice(0,4);
 return `<section class="hero" aria-labelledby="market-hero-title">
  <div class="hero-copy">
   <h1 id="market-hero-title">مقاضيك اليومية،<br><em>على طريقتك.</em></h1>
   <p>اختر قسمك وتسوّق من منتجات الفرع.</p>
   ${groups.length?btn('browse','تصفّح الأقسام','','cta'):''}
  </div>
  ${groups.length?`<div class="hero-departments">
   <h2>تسوّق حسب القسم</h2>
   <nav class="hero-category-grid" aria-label="أقسام مختارة">
    ${groups.map(group=>categoryTile(group,true)).join('')}
   </nav>
  </div>`:''}
 </section>`;
}

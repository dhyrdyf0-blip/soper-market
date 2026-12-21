function storeLink(command,image,text,id=''){
 return btn(command,icon(image)+`<span>${text}</span>`,id);
}
function accountLinks(){
 return {
  track:storeLink('switch','truck','تتبع الطلب','orders'),
  contact:storeLink('contact','phone','اتصل بنا'),
  all:storeLink('filter','layout-grid','الأقسام والمنتجات','all'),
  offers:storeLink('filter','badge-percent','العروض والتخفيضات','offers'),
  likes:storeLink('filter','heart','المفضلة','likes')
 };
}
function storefrontHeader(){
 const links=accountLinks();
 const branch=options(Object.fromEntries(data.branches.map(b=>[b.id,b.shopName+' • '+b.name])),data.branch);
 const search='ابحث عن منتج أو قسم...';
 const account=data.me?esc(data.me.name):'تسجيل الدخول';
 const menu='القائمة الرئيسية';
 return `<div class="utility"><div class="bound">
 ${shopPreview?storeLink('adminHome','layout-grid','العودة للوحة التحكم'):''}${links.track}${links.contact}
 <select id="currency" aria-label="العملة">${options({ILS:'شيكل',USD:'دولار'},cur)}</select>
 <button data-cmd="night" aria-label="الوضع الليلي" aria-pressed="${document.body.classList.contains('dark')}">${icon(document.body.classList.contains('dark')?'sun':'moon')}</button>
 </div></div>
 <div class="bound mast">
 <details><summary aria-label="${menu}"><span></span></summary>
 <div class="quick">${links.all}${links.offers}${links.likes}${links.track}${links.contact}
 ${data.me?btn('logout','خروج'):btn('register','إنشاء حساب')}</div></details>
 <a href="./" class="brand"><img src="../qitaf.svg" alt="قطاف"></a>
 ${page==='shop'?`<label class="find">${icon('search')}<input type="search" id="query" placeholder="${search}" aria-label="${search}" value="${esc(catalogQuery)}"></label>`:'<span class="space"></span>'}
 ${storeLink(data.me?'switch':'login','user-round',account,page==='shop'?'orders':'shop')}
 ${links.likes}
 ${btn('cart',icon('shopping-bag')+`<span>السلة</span><b id="count" aria-live="polite"></b>`)}
 </div>
 <div class="bound links">${links.all}${links.offers}
 ${br?`<select id="branch" aria-label="الفرع">${branch}</select>`:''}</div>`;
}
document.addEventListener('keydown',event=>{
 const menu=$('.mast details[open]');
 if(menu&&event.key==='Escape'){menu.open=false;menu.querySelector('summary').focus()}
});
document.addEventListener('focusin',event=>{
 const menu=$('.mast details[open]');
 if(menu&&!menu.contains(event.target))menu.open=false;
});
document.addEventListener('pointerdown',event=>{
 const menu=$('.mast details[open]');
 if(menu&&!menu.contains(event.target))menu.open=false;
});

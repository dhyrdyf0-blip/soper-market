const localText=(ar,en)=>english?en:ar;
function storeLink(command,image,text,id=''){
 return btn(command,icon(image)+`<span>${text}</span>`,id);
}
function accountLinks(){
 return {
  admin:storeLink('login','layout-grid',localText('لوحة التحكم','Dashboard'),'dashboard'),
  track:storeLink('switch','truck',localText('تتبع الطلب','Track order'),'orders'),
  contact:storeLink('contact','phone',localText('اتصل بنا','Contact us')),
  all:storeLink('filter','layout-grid',localText('الأقسام والمنتجات','Products'),'all'),
  offers:storeLink('filter','badge-percent',localText('العروض والتخفيضات','Offers'),'offers'),
  likes:storeLink('filter','heart',localText('المفضلة','Favorites'),'likes')
 };
}
function storefrontHeader(){
 const links=accountLinks();
 const branch=options(Object.fromEntries(data.branches.map(b=>[b.id,b.shopName+' • '+b.name])),data.branch);
 const search=localText('ابحث عن منتج أو قسم...','Search products or categories...');
 const account=data.me?esc(data.me.name):localText('تسجيل الدخول','Sign in');
 const menu=localText('القائمة الرئيسية','Main menu');
 return `<div class="utility"><div class="bound">
 ${shopPreview?storeLink('adminHome','layout-grid',localText('العودة للوحة التحكم','Back to dashboard')):links.admin}${links.track}${links.contact}
 ${btn('language',icon('globe')+(english?'العربية':'English'))}
 <select id="currency" aria-label="${localText('العملة','Currency')}">${options({ILS:'ILS',USD:'USD'},cur)}</select>
 <button data-cmd="night" aria-label="${localText('الوضع الليلي','Dark mode')}" aria-pressed="${document.body.classList.contains('dark')}">${icon(document.body.classList.contains('dark')?'sun':'moon')}</button>
 </div></div>
 <div class="bound mast">
 <details><summary aria-label="${menu}"><span></span></summary>
 <div class="quick">${links.all}${links.offers}${links.likes}${links.track}${links.contact}
 ${data.me?btn('logout','خروج'):btn('register','إنشاء حساب')}</div></details>
 <a href="./" class="brand"><img src="../${english?'qitaf-en':'qitaf'}.svg" alt="${localText('قطاف','Qitaf')}"></a>
 ${page==='shop'?`<label class="find">${icon('search')}<input type="search" id="query" placeholder="${search}" aria-label="${search}"></label>`:'<span class="space"></span>'}
 ${storeLink(data.me?'switch':'login','user-round',account,page==='shop'?'orders':'shop')}
 ${links.likes}
 ${btn('cart',icon('shopping-bag')+`<span>${localText('السلة','Cart')}</span><b id="count" aria-live="polite"></b>`)}
 </div>
 <div class="bound links">${links.all}${links.offers}
 ${br?`<select id="branch" aria-label="${localText('الفرع','Branch')}">${branch}</select>`:''}</div>`;
}
document.addEventListener('keydown',event=>{
 const menu=$('.mast details[open]');
 if(menu&&event.key==='Escape'){menu.open=false;menu.querySelector('summary').focus()}
});
document.addEventListener('focusin',event=>{
 const menu=$('.mast details[open]');
 if(menu&&!menu.contains(event.target))menu.open=false;
});

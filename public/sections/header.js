function header(){
  document.documentElement.classList.toggle('night',!!state.dark);
  const search=t('ابحث عن منتج أو قسم...','Search products or categories...');
  const theme=state.dark?t('الوضع النهاري','Light mode'):t('الوضع الليلي','Dark mode');
  const language=t('English','العربية');
  const menu=t('القائمة الرئيسية','Main menu');
  $('header').innerHTML=`
    <div class="strip"><div class="wrap bar">
      <a class="dashboard-link" href="#admin">${icon("layout-grid")}${t("لوحة التحكم","Dashboard")}</a>
      ${link('track','truck')}${link('contact','phone')}
      <button id="lang" lang="${en?'ar':'en'}">${icon('globe')}${language}</button>
      <select id="currency" aria-label="${t('العملة','Currency')}" title="1 USD = 3.75 SAR"><option>SAR</option><option ${state.usd?'selected':''}>USD</option></select>
      <button id="theme" title="${theme}" aria-label="${theme}">${icon(state.dark?'sun':'moon')}</button>
    </div></div>
    <div class="wrap bar primary">
      <button id="hamburger" popovertarget="drawer" aria-label="${menu}" aria-controls="drawer">
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 5h18M3 12h18M3 19h18"/></svg>
      </button>
      <a href="./index.html" class="logo"><img class="wordmark" src="qitaf.svg" alt="${brand}"></a>
      <form id="search">${icon('search')}<input type="search" aria-label="${search}" placeholder="${search}"></form>
      ${link('account','user-round',state.profile?labels.account:t('تسجيل الدخول','Sign in'))}
      ${link('likes','heart')}
      <button data-action="cart" aria-label="${labels.cart}">${icon('shopping-bag')}<span>${labels.cart}</span><b id="count"></b></button>
    </div>
    <div class="wrap links">${link('all','layout-grid')}${link('offers','badge-percent')}</div>
    <aside id="drawer" popover aria-label="${menu}">
      <div class="bar"><h2>${menu}</h2>
        <button popovertarget="drawer" popovertargetaction="hide" autofocus aria-label="${t('إغلاق','Close')}">×</button>
      </div>
      ${link('all','layout-grid')}${link('offers','badge-percent')}
      ${link('cart','shopping-bag')}${link('likes','heart')}
      ${link('account','user-round')}${link('track','truck')}${link('contact','phone')}
      <button id="menu-language" lang="${en?'ar':'en'}">${icon('globe')}${language}</button>
    </aside>`;
  $('#drawer').onclick=e=>{
    if(e.target.closest('[data-action]')) $('#drawer').hidePopover();
  };
  $('#menu-language').onclick=()=>$('#lang').click();
  $('#lang').onclick=()=>{state.english=!en;save();location.reload()};
  $('#theme').onclick=()=>{state.dark=!state.dark;save();refreshHeader()};
  $('#currency').onchange=e=>{state.usd=e.target.value==='USD';save();render()};
  $('#search').onsubmit=e=>{e.preventDefault();$('#shop').scrollIntoView()};
  $('#search input').oninput=()=>{category=categories[0];mode='all';render()};
}
function refreshHeader(){
  const term=$('#search input').value;
  header();
  $('#search input').value=term;
  render();
}


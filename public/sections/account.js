function account(){
  panel('account',`<p>${t('ملف تجريبي على هذا المتصفح فقط. استخدم اسمًا مستعارًا.','Demo profile in this browser only. Use a nickname.')}</p>`+
    (state.profile?`<h3 id="nickname"></h3><button id="logout">${t('تسجيل الخروج','Sign out')}</button>`:
    `<form><input required maxlength="30" pattern=".*\\S.*" placeholder="${t('اسم مستعار','Nickname')}"><button>${t('تسجيل الدخول','Sign in')}</button></form>`));
  function change(name){registerProfile(name);state.profile=name;save();dialog.close();refreshHeader()}
  if(state.profile){
    $('#nickname').textContent=state.profile;
    $('#logout').onclick=()=>change('');
  }else $('dialog form').onsubmit=e=>{e.preventDefault();change($('dialog input').value.trim())};
}


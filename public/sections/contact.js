function contact(){
  panel('contact',`<p>${t('جهّز رسالة وانسخها لمشاركتها. لا يوجد إرسال مباشر حاليًا.','Prepare a message to share. Direct sending is unavailable.')}</p>
  <form><textarea required aria-label="${labels.contact}" rows="5" placeholder="${t('اكتب رسالتك هنا','Write your message')}"></textarea>
  <button>${t('نسخ الرسالة','Copy message')}</button></form><p role="status"></p>`);
  $('dialog form').onsubmit=async e=>{
    e.preventDefault();
    const box=$('textarea');
    try{await navigator.clipboard.writeText(box.value);$('dialog [role=status]').textContent=t('تم النسخ','Copied')}
    catch{box.select();$('dialog [role=status]').textContent=t('انسخ النص المحدد يدويًا','Copy the selected text manually')}
  };
}


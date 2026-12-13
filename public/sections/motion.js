const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let noticeTimer;

function notifyShopper(message) {
  const notice = $('#notice');
  clearTimeout(noticeTimer);
  notice.textContent = message;
  notice.classList.add('visible');
  noticeTimer = setTimeout(() => notice.classList.remove('visible'), 2100);
}

function pulse(element) {
  if (!element || reduceMotion.matches || !element.animate) return;
  element.animate(
    [{transform:'scale(1)'},{transform:'scale(1.22)'},{transform:'scale(1)'}],
    {duration:280,easing:'ease-out'}
  );
}

function productFeedback(id, favorite = false) {
  const product = products.find(p => p.id === id);
  if (favorite) {
    pulse($('#grid [data-like="'+id+'"] i'));
    notifyShopper(product.name + ' · ' + (liked(product)
      ? t('أُضيف إلى المفضلة','Saved to favorites')
      : t('أُزيل من المفضلة','Removed from favorites')));
  } else {
    pulse($('#count'));
    notifyShopper(product.name + ' · ' + (cart[id]
      ? t('الكمية في السلة ','In cart × ') + cart[id]
      : t('أُزيل من السلة','Removed from cart')));
  }
}

// Animate only a new selection, never every cart update or search keystroke.
function revealSelection() {
  if (reduceMotion.matches) return;
  document.querySelectorAll('#grid article:nth-child(-n+6)').forEach((card,index) => {
    card.animate?.([{opacity:.5,transform:'translateY(9px)'},{opacity:1,transform:'none'}],
      {duration:200,delay:index*28,fill:'backwards',easing:'ease-out'});
  });
}

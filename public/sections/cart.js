function basket(){
  panel('cart',items().map(p=>`<div class="bar line"><img src="${p.image}.png" alt=""><div>${escapeText(p.name)}<br>${money(p.sale*cart[p.id])}</div>${controls(p)}</div>`).join('')+
    (items().length?`<h3>${t('الإجمالي','Total')} ${money(total())}</h3><button id="checkout">${t('تأكيد طلب تجريبي','Place demo order')}</button><p>${t('محلي فقط، دون دفع أو توصيل فعلي.','Local demo only. No payment or delivery.')}</p>`:`<p>${t('سلّتك فارغة','Your cart is empty')}</p>`));
  setupPayment();
}

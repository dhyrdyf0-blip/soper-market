function track(id=''){
  panel('track',`<p>${t('سجل الطلبات على هذا الجهاز','Orders on this device')}</p>
    <form><input required placeholder="${t('رقم الطلب','Order number')}" value="${id}" aria-label="${labels.track}"><button>${labels.track}</button></form>
    <p id="result" role="status"></p>
    ${state.orders.map(o=>`<button class="order" data-order="${o.id}">${o.id} · ${money(o.value)}</button>`).join('')}`);
  const find=()=>{
    const order=state.orders.find(o=>o.id===$('dialog input').value.trim().toUpperCase());
    $('#result').textContent=order?order.id+' · '+t(stages[order.status||0],['New','Preparing','Out for delivery','Delivered','Cancelled'][order.status||0])+' · '+money(order.value)+' · '+paymentName(order.payment,en):t('لم يتم العثور على الطلب','Order not found');
  };
  $('dialog form').onsubmit=e=>{e.preventDefault();find()};
  if(id)find();
}



const paymentName=(method,english=false)=>({
  cash:english?'Cash on delivery':'كاش عند الاستلام',
  transfer:english?'Bank transfer':'حوالة بنكية'
}[method]|| (english?'Unspecified':'غير محدد'));
const channelName={telegram:'قبله تيليجرام',whatsapp:'قبله واتساب',failed:'فشل الإشعار',pending:'قيد الإرسال',disabled:'الإشعارات غير مفعّلة'};
let selectedPayment='cash';
function finishOrder(id,notification='local'){
  state.orders.unshift({id,payment:selectedPayment,notification,value:total(),date:Date.now(),
    customer:state.profile||'',status:0,lines:items().map(p=>({name:p.name,qty:cart[p.id],price:p.sale}))});
  items().forEach(p=>cart[p.id]=0);
  save();render();track(id);
}
function setupPayment(){
  if(!$('#checkout'))return;
  $('#checkout').insertAdjacentHTML('beforebegin',`<label class="pay">${t('طريقة الدفع','Payment method')}
    <select id="payment">${['cash','transfer'].map(m=>`<option value="${m}">${paymentName(m,en)}</option>`).join('')}</select></label>
    <p id="paymentHint"></p><button id="online" hidden>${t('متابعة الطلب عبر الخادم','Continue to server checkout')}</button>`);
  const select=$('#payment');
  select.value=selectedPayment;
  select.onchange=()=>{
    selectedPayment=select.value;
    $('#paymentHint').textContent=selectedPayment==='cash'?t('الدفع عند وصول الطلب.','Pay on delivery.'):
      t('تواصل مع المتجر للحصول على بيانات التحويل. الحوالة تتطلب تحققًا يدويًا.','Contact the store for bank details. Transfers require manual verification.');
  };
  select.onchange();
  $('#checkout').onclick=()=>finishOrder('Q'+Date.now());
  const online=$('#online');
  if(!location.protocol.startsWith('http'))return;
  serverRequest().then(data=>{
    online.hidden=false;
    online.onclick=()=>serverCheckout(data);
  }).catch(()=>{});
}
async function serverRequest(csrf,body){
  const response=await fetch('api.php',body?{method:'POST',headers:{'Content-Type':'application/json','X-CSRF':csrf},body:JSON.stringify(body)}:{});
  const data=await response.json();
  if(!response.ok||!data.csrf)throw Error(data.error||t('تعذّر الاتصال','Connection failed'));
  return data;
}
function serverCheckout(data){
  const user=data.user;
  panel('cart',`<p>${t('طلب عبر الخادم','Server checkout')} · ${paymentName(selectedPayment,en)} · ${money(total())}</p>
    <form id="purchase">${user?`<b>${escapeText(user.name)}</b>
      <input required type="tel" name="phone" placeholder="${t('الهاتف','Phone')}">
      <input required name="address" placeholder="${t('عنوان التوصيل','Delivery address')}">
      <button value="checkout">${t('إرسال الطلب','Submit order')}</button>
      <button type="button" id="signout">${t('خروج من حساب الخادم','Sign out of server')}</button>`:
      `<input name="name" placeholder="${t('الاسم عند إنشاء حساب','Name for registration')}">
       <input required name="email" type="email" placeholder="${t('البريد الإلكتروني','Email')}">
       <input required name="password" minlength="8" type="password" placeholder="${t('كلمة المرور','Password')}">
       <button value="login">${t('دخول حساب الخادم','Sign in')}</button>
       <button value="register">${t('إنشاء حساب','Register')}</button>`}
      <small role="alert"></small></form>`);
  const form=$('#purchase');
  async function submit(action){
    const report=form.querySelector('small');
    const lock=value=>{dialog.querySelectorAll('button').forEach(b=>b.disabled=value)};
    const block=e=>e.preventDefault();
    lock(true);dialog.addEventListener('cancel',block);
    try{
      const body=action==='logout'?{action}:{...Object.fromEntries(new FormData(form)),action};
      if(action==='checkout'){
        body.payment=selectedPayment;
        body.cart={};
        for(const p of items()){
          const id=seed.findIndex(x=>x.id===p.id)+1;
          const found=data.products.find(x=>x.id===id);
          if(!found||found.image!==p.id||found.name!==db.products.find(x=>x.id===p.id).name)
            throw Error(t('المنتج المحلي غير مطابق لكتالوج الخادم','Product differs from server catalog'));
          body.cart[id]={qty:cart[p.id],price:p.sale};
        }
      }
      const result=await serverRequest(data.csrf,body);
      if(action!=='checkout')return serverCheckout(result);
      const order=result.orders.find(o=>String(o.id)===String(result.created));
      finishOrder('S'+result.created,order?.notification||'pending');
    }catch(err){report.textContent=err.message}
    finally{dialog.removeEventListener('cancel',block);lock(false)}
  }
  form.onsubmit=e=>{e.preventDefault();submit(e.submitter.value)};
  if(user)$('#signout').onclick=()=>submit('logout');
}


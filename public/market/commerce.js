
const hidden=(k,v)=>`<input type="hidden" name="${k}" value="${esc(v)}">`;
const dict=list=>Object.fromEntries(list.map(x=>[x.id,x.name]));
const chosen=(k,title,n)=>field(k,title,'number',`value="${n}"`);
const amountField=(name,label)=>`<label>${label}<input name="${name}" type="number" min="0.001" step=".001" required></label>`;
const management=()=>role==='owner'||role==='merchant';
const billDue=x=>Number(x.monthly)+Number(x.fees)-Number(x.paid);
function subscriptions(){
 const p=data.plan;
 return `<div class="identity"><span>${esc(p.name)} · جميع الفروع</span><h2>الاشتراك والعمولات</h2><p>اشتراك واحد للمتجر كل شهر، وعمولة على المبيعات المكتملة بعد الخصومات دون رسوم التوصيل.</p></div>`+
 stats([['الاشتراك الشهري',money(p.monthly)],['العمولة',p.commission/100+'%'],['إجمالي العمولات',money(data.billing.reduce((n,x)=>n+Number(x.fees),0))],['الرصيد المستحق',money(data.billing.reduce((n,x)=>n+billDue(x),0))]])+
 box('كشف حساب المتجر',table(['الشهر','الاشتراك','العمولة','المدفوع','الرصيد',''],data.billing.map(x=>[x.period,money(x.monthly),money(x.fees),money(x.paid),money(billDue(x)),role==='owner'&&billDue(x)>0?btn('settle','تسجيل دفعة',x.period):''])))+
 box('مبيعات الفروع منذ البداية',table(['الفرع','بعد المرتجعات'],data.overview.map(x=>[esc(x.name),money(x.net)])))+
 (role==='owner'?box('تعرفة المنصة','<p>تعديل الاشتراك بعد تفعيله يسري من الشهر القادم. تتغير العمولة للطلبات الجديدة فقط.</p>'+form('plan',chosen('monthly','اشتراك شهري ₪',p.monthly/100)+chosen('commission','عمولة %',p.commission/100))):'');
}
function merchantForm(){
 return role==='owner'&&data.shops.length?box('حساب مالك متجر',form('merchant',select('shop','المتجر',dict(data.shops))+field('name','الاسم')+field('email','البريد','email')+field('password','كلمة المرور','password','minlength="12"'),'إضافة المالك')):'';
}
function shippingForm(){
 return !br?'':box('تسعير الطريق وضريبة المبيعات','<p>صفر لكل كم يعني رسوم المنطقة فقط. الضريبة مشمولة في السعر. أدخل موقع الفرع لحساب الطريق.</p>'+
 form('shipping',field('latitude','خط العرض','text',`value="${br.latitude??''}"`)+field('longitude','خط الطول','text',`value="${br.longitude??''}"`)+chosen('km','سعر الكيلومتر ₪',br.km/100)+chosen('tax','ضريبة %',br.tax/100)));
}
function lotsView(){
 return box('الدفعات · الأقرب انتهاءً يُباع أولًا',table(['رقم','المنتج','الكمية','تكلفة الوحدة','الصلاحية','الحالة'],data.lots.map(l=>[l.id,esc(l.name),l.qty/1000,money(l.cost),l.expiry||'—',!l.qty?'نفدت':valid(l)?'صالحة':'محظورة'])));
}
function invoices(){
 const purchase=form('purchase',select('supplier','المورد',dict(data.suppliers))+select('product','المنتج',dict(data.goods))+field('ref','مرجع الفاتورة')+amountField('qty','الكمية')+field('cost','تكلفة الوحدة شاملة الضريبة','number')+chosen('tax','ضريبة الفاتورة ₪',0)+chosen('paid','المدفوع ₪',0)+'<label>انتهاء الدفعة<input type="date" name="expiry"></label>','تسجيل الفاتورة');
 return box('فاتورة شراء وتوريد دفعة',data.goods.length&&data.suppliers.length?purchase:'أضف موردًا وصنفًا أولًا')+
 box('فواتير الموردين',table(['المرجع','المورد','الدفعة','القيمة','الضريبة','المدفوع','المتبقي',''],data.bills.map(x=>[esc(x.ref),esc(x.name),x.lot,money(x.total),money(x.tax),money(x.paid),money(x.total-x.paid),x.paid<x.total?btn('paybill','سداد',x.id,'soft'):'مسددة'])));
}
function orderTools(o,manager){
 let content=`<p>المرتجع ${money(o.refund)} · الصافي ${money(o.total-o.refund)}</p>`;
 if(o.distance!=null)content+=`<p>مسافة الطريق ${o.distance/1000} كم</p>`;
 if(manager&&o.notice)content+=`<p>إشعار المتجر · ${esc(o.notice)}</p>`;
 if(o.verdict){
  content+=`<p>الحوالة · ${{approved:'معتمدة',pending:'قيد المراجعة',rejected:'مرفوضة'}[o.verdict]}</p>`;
  if(manager){
   content+=btn('proof','عرض الإيصال',o.id,'soft')+'<div id="attachment"></div>';
   if(o.verdict==='pending'&&o.stage==='new')content+=form('approve',hidden('id',o.id)+select('verdict','قرار المراجعة',{approved:'اعتماد بعد مطابقة الحساب',rejected:'رفض'}),'تأكيد القرار');
  }
 }
 if(manager&&o.stage==='done'){
  const remaining=Object.fromEntries(o.lines.filter(l=>l.qty>(l.returned||0)).map(l=>[l.id,l.name+' · متاح '+(l.qty-(l.returned||0))/1000]));
  content+=form('partial',hidden('id',o.id)+select('product','الصنف المسترجع',remaining)+amountField('qty','الكمية المرتجعة'),'إرجاع الكمية');
 }
 return content;
}
async function auxiliary(action,values){
 const r=await fetch(marketApi(),{method:'POST',headers:{'Content-Type':'application/json','X-CSRF':data.token},body:JSON.stringify({...values,action,branch:data.branch})});
 const out=await r.json();
 if(out.error)throw Error(out.error);
 return out;
}
let quote=null;
function resetQuote(){quote=null;if($('#summary'))basket()}
function shippingCost(){return br.km?quote?.fee??0:br.fee}
async function commerceAction(cmd,id){
 try{
  if(cmd==='settle'||cmd==='paybill')modal('تسجيل سداد',form(cmd,hidden(cmd==='settle'?'period':'id',id)+field('amount','المبلغ بالشيكل','number')));
  if(cmd==='offer'){
   const p=lookup(id);
   modal(esc(p.name),form('offer',hidden('id',id)+field('english','الاسم الإنجليزي','text',`value="${esc(p.english||englishNames[p.image]||p.name)}"`)+chosen('discount','الخصم % · صفر للإلغاء',p.discount)));
  }
  if(cmd==='proof'){
   const img=new Image();img.src=(await auxiliary('proof',{id})).image;img.style.width='100%';$('#attachment')?.replaceChildren(img);
  }
  if(cmd==='quote'){
   const lat=$('[name=lat]').value,lng=$('[name=lng]').value;
   if(!lat||!lng)return notify('حدد الإحداثيات أولًا');
   const result=await auxiliary('quote',{lat,lng});
   if(lat===$('[name=lat]')?.value&&lng===$('[name=lng]')?.value){quote=result.quote;basket()}
  }
  if(cmd==='fullscreen'){
   if(document.fullscreenElement)await document.exitFullscreen();
   else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();
   document.body.classList.toggle('focus',!!document.fullscreenElement);
  }
 }catch(e){notify(e.message)}
}
document.addEventListener('fullscreenchange',()=>document.body.classList.toggle('focus',!!document.fullscreenElement));
document.addEventListener('input',e=>{if(['lat','lng'].includes(e.target.name))resetQuote()});
function fileBody(file){
 return new Promise((resolve,reject)=>{
  if(!file||file.size>1500000)return reject(Error('اختر صورة حتى 1.5 ميغابايت'));
  const reader=new FileReader();
  reader.onerror=()=>reject(Error('تعذر قراءة الإيصال'));
  reader.onload=()=>resolve(reader.result.split(',')[1]);
  reader.readAsDataURL(file);
 });
}

function archiveTools(){
 return '<div class="tools"><input type="search" id="orderSearch" placeholder="بحث في الطلبات">'+
 (['owner','merchant','manager'].includes(role)?btn('exportSales','تصدير المبيعات CSV'):'')+'</div>';
}
document.addEventListener('input',event=>{
 if(event.target.id!=='orderSearch')return;
 const term=event.target.value.trim().toLowerCase();
 for(const row of document.querySelectorAll('#view tbody tr'))row.hidden=!row.textContent.toLowerCase().includes(term);
});
function exportSales(){
 const rows=[['الفاتورة','الإنجاز','المصدر','الدفع','الإجمالي ₪','المرتجع ₪','الصافي ₪']];
 for(const o of data.orders.filter(o=>o.completed)){
  rows.push([o.id,o.completed,delivery[o.kind],o.method==='cash'?'كاش':'حوالة',
   o.total/100,o.refund/100,(o.total-o.refund)/100]);
 }
 const link=document.createElement('a');
 link.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(row=>row.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
 link.download='qitaf-sales-'+data.branch+'.csv';
 link.click();
 setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}

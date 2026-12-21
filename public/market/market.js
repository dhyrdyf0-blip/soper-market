
const $=s=>document.querySelector(s);
const managementPortal=new URLSearchParams(location.search).get('portal')==='management';
const marketApi=(params={})=>{
 const search=new URLSearchParams(params);
 if(managementPortal)search.set('portal','management');
 return 'api.php'+(search.size?'?'+search.toString():'');
};
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const roles={guest:'زائر',customer:'عميل',owner:'مدير المنصة',merchant:'مالك المتجر',manager:'مدير الفرع',cashier:'كاشير',stock:'مسؤول المخزون',driver:'مندوب التوصيل'};
const units=['كجم','قطعة','عبوة','كرتونة'];
const pictures=['apple','banana','strawberry','avocado','broccoli','carrot','tomato','baguette_bread','croissant','cheese_wedge','glass_of_milk','tropical_drink','basket'];
const delivery={delivery:'توصيل للمنزل',pickup:'استلام من المحل',pos:'نقطة البيع'};
const stages={new:'جديد',ready:'جاهز',route:'في الطريق',done:'مكتمل',cancel:'ملغي',returned:'مرتجع'};
const finance={tax_payment:'سداد ضريبة',expense:'مصروف',due:'مستحق لنا',received:'تحصيل',debt:'دين علينا',paid:'سداد'};
const events={...finance,commission:'عمولة',commission_credit:'عكس عمولة',tax_credit:'عكس ضريبة',vat:'ضريبة مبيعات',input_tax:'ضريبة مشتريات',settle:'تسوية منصة',supply:'توريد',damage:'تالف',expired:'منتهي الصلاحية',return:'مرتجع'};
const pages={home:'الرئيسية',billing:'اشتراكات وعمولات',pos:'نقطة البيع',orders:'الطلبات',goods:'المخزون',suppliers:'الموردون',finance:'الحسابات',reports:'التقارير',settings:'الفروع والفريق',shop:'السوق'};
const access={owner:Object.keys(pages).slice(0,-1),merchant:Object.keys(pages).slice(0,-1),manager:['home','pos','orders','goods','suppliers','finance','reports','settings'],stock:['goods','suppliers'],cashier:['pos','orders'],driver:['orders'],customer:['shop','orders'],guest:['shop','orders']};
const icon=n=>`<i class="icon-${n}"></i>`;
const money=(x,cur='ILS',rate=br.rate)=>cur==='USD'?'$'+(x/rate).toFixed(2):(x/100).toFixed(2)+' ₪';
const options=(dict,sel)=>Object.entries(dict).map(([v,text])=>`<option value="${esc(v)}" ${v===String(sel)?'selected':''}>${esc(text)}</option>`).join('');
const field=(k,title,type='text',extra='')=>`<label>${title}<input name="${k}" type="${type}" required ${type==='number'?'min="0" step=".01"':''} ${extra}></label>`;
const select=(k,title,dict)=>`<label>${title}<select name="${k}" required>${options(dict)}</select></label>`;
const btn=(name,title,id='',cls='')=>`<button type="button" class="${cls}" data-cmd="${name}" data-id="${id}">${title}</button>`;
const table=(titles,rows)=>`<div class="scroll"><table><thead><tr>${titles.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>${rows.length?'':'<p>لا توجد سجلات بعد</p>'}</div>`;
const box=(title,body)=>`<section class="card"><h2>${title}</h2>${body}</section>`;
const stats=pairs=>`<div class="tiles">${pairs.map(([label,value])=>`<div class="metric">${label}<b>${value}</b></div>`).join('')}</div>`;
const form=(action,inputs,submit='حفظ')=>`<form class="fields tools" data-form="${action}">${inputs}<button>${submit}</button></form>`;
let heroHasPlayed=false;
let data,role,br,page,cart={},cur='ILS',request,period='day',busy=false,timer;
function notify(msg){
 clearTimeout(timer);
 const el=$('#cartPanel')?.open?$('#cartError'):$('#popup').open?$('#error'):$('#message');
 el.textContent=msg;timer=setTimeout(()=>el.textContent='',5000);
}
function modal(title,body){
 const d=$('#popup');
 d.innerHTML=`<div class="row"><h2 id="popupTitle">${title}</h2><button type="button" data-cmd="close" class="soft" aria-label="إغلاق النافذة">×</button></div>${body}<p id="error" role="alert"></p>`;
 if(!d.open)d.showModal();
}
async function api(action,body={}){
 if(busy)return;
 busy=true;
 try{
  const branch=body.branch??data?.branch??localStorage.getItem('market-branch')??0;
  const res=await fetch(marketApi({branch:Number(branch)}),action?{method:'POST',headers:{'Content-Type':'application/json','X-CSRF':data.token},body:JSON.stringify({...body,branch,action})}:{});
  const result=await res.json();
  if(result.error)throw Error(result.error);
  if(data?.branch!==result.branch||result.me?.id!==data?.me?.id||action==='sale'){cart={};request=null;viewFilter='all';selectedCategory='';catalogQuery=''}
  data=result;
  role=data.me?.role||'guest';
  if(managementPortal&&role==='guest'){
   br=null;page=undefined;shopPreview=false;$('#popup').close();renderManagementLogin();return;
  }
  br=data.branches.find(b=>b.id===data.branch);
  localStorage.setItem('market-branch',data.branch);
  if(action==='logout'){page='shop';shopPreview=false}
  if(!access[role].includes(page)&&!(shopPreview&&page==='shop'))page=access[role][0];
  $('#popup').close();render();
  if(result.receipt){invoice(result.receipt);if(body.kind==='pos')window.print()}
  else if(action)notify('تمت العملية بنجاح');
 }catch(e){notify(e instanceof TypeError?'تعذر الاتصال بالخادم. تحقق من الشبكة والطلبات قبل إعادة المحاولة.':e.message)}
 finally{busy=false}
}
const mobileDashboard=matchMedia('(max-width: 760px)');
function syncSidebarToggle(){
 const toggle=$('.sidebar-toggle'),board=$('.board');
 if(!toggle||!board)return;
 const drawer=$('#adminDrawer');
 if(!mobileDashboard.matches&&drawer?.open)drawer.close();
 toggle.setAttribute('aria-controls',mobileDashboard.matches?'adminDrawer':'adminSide');
 toggle.setAttribute('aria-expanded',String(mobileDashboard.matches?Boolean(drawer?.open):!board.classList.contains('side-closed')));
}
mobileDashboard.addEventListener('change',syncSidebarToggle);
function renderManagementLogin(){
 document.title='قطاف | تسجيل دخول الإدارة';
 document.documentElement.dir='rtl';document.documentElement.lang='ar';
 document.body.classList.remove('storefront','dark');
 $('header').replaceChildren();
 $('main').innerHTML=`<section class="management-signin" aria-labelledby="staff-login-title">
  <img src="../qitaf.svg" alt="قطاف" width="118">
  <h1 id="staff-login-title">تسجيل دخول الإدارة</h1>
  <p>ادخل بالبريد وكلمة المرور لحساب الإدارة أو الفريق. حساب العميل لا يفتح اللوحة.</p>
  ${form('login',field('email','البريد الإلكتروني','email','autocomplete="username"')+field('password','كلمة المرور','password','autocomplete="current-password" minlength="8"'),'دخول')}
  <a href="./">العودة إلى المتجر</a></section>`;
}
function render(){
 quote=null;
 const customer=['guest','customer'].includes(role)||shopPreview;
 document.documentElement.dir='rtl';
 document.documentElement.lang='ar';
 document.title=customer?'قطاف | سوقك اليومي':'قطاف | '+pages[page];
 document.body.classList.toggle('dark',customer&&localStorage.getItem('market-night')==='true');
 const shop=access[role][0]==='shop'||shopPreview;
 document.body.classList.toggle('storefront',shop);
 document.body.classList.toggle('admin-preview',shopPreview);
 $('header').innerHTML=shop?storefrontHeader():`<div>${btn('sidebar','☰','','sidebar-toggle soft')}<img src="../qitaf.svg" alt="قطاف"> ${btn('storeHome','العودة إلى المتجر','','soft dashboard-return')}
 ${data.branches.length?`<select aria-label="الفرع" id="branch">${options(Object.fromEntries(data.branches.map(b=>[b.id,b.shopName+' • '+b.name])),data.branch)}</select>`:''}
 <span class="space"></span>${shop||page==='pos'?`<select aria-label="العملة" id="currency">${options({ILS:'₪ شيكل',USD:'$ دولار'},cur)}</select>`:''}
 ${data.me?`<span class="tag dashboard-user">${esc(data.me.name)} · ${roles[role]}</span>${btn('logout','خروج','','soft dashboard-logout')}`:''}</div>`;
 if($('#branch'))$('#branch').onchange=e=>{if(Object.keys(cart).length&&!confirm('تغيير الفرع يفرغ السلة. متابعة؟'))return render();api(null,{branch:Number(e.target.value)})};
 if($('#currency'))$('#currency').onchange=e=>{cur=e.target.value;render()};
 const nav=access[role].map((k,i)=>btn('switch',icon(({orders:'truck',pos:'shopping-bag',settings:'user-round',finance:'badge-percent',goods:'heart',suppliers:'phone',reports:'globe'})[k]||'layout-grid')+pages[k],k,page===k?'active':'')).join('');
 const drawer=shop?'':`<dialog id="adminDrawer" aria-label="القائمة الجانبية"><aside class="drawer-content">
 <div class="drawer-account">${data.me?`<div><strong>${esc(data.me.name)}</strong><span>${roles[role]}</span></div>`:'<strong>لوحة التحكم</strong>'}
 <button type="button" data-cmd="closeDrawer" aria-label="إغلاق القائمة" autofocus>×</button></div>
 <div class="drawer-actions">${btn('storeHome','العودة إلى المتجر')}${data.me?btn('logout','خروج'):''}</div>
 <nav aria-label="إدارة العمليات">${nav}</nav></aside></dialog>`;
 $('main').innerHTML=shop?'<section id="view" class="bound"></section>'+storefrontFooter():`<div class="board ${(sidebarOpen??true)?'':'side-closed'}"><aside id="adminSide"><small>إدارة العمليات</small>${nav}</aside><section id="view" class="workspace"></section></div>${drawer}`;
 const title=page==='shop'?'':`<div class="row"><h1>${pages[page]}</h1>${btn('refresh','تحديث','','soft')}</div>`;
 $('#view').innerHTML=title+(!br&&!shop&&page!=='settings'?'<p>لا توجد فروع. ينشئ مدير المنصة المتجر والفرع من الإعدادات.</p>':content());
 if($('#cards'))catalog({animate:shop&&!heroHasPlayed});
 if(shop&&page==='shop'&&!managementPortal&&!heroHasPlayed&&$('.hero')&&!$('.hero').hidden){
  $('.hero').classList.add('hero-enter');heroHasPlayed=true;
 }if($('#sort'))$('#sort').onchange=e=>{orderBy=+e.target.value;catalog()};
 if(page==='settings'&&br){document.querySelectorAll('form[data-form=settings] input').forEach(i=>i.value=i.name==='zone'?br.zone:br[i.name]/100)}
 const toggle=$('.sidebar-toggle');
 if(toggle){
  toggle.setAttribute('aria-label','القائمة الجانبية');
  $('#adminDrawer').addEventListener('close',syncSidebarToggle);
  syncSidebarToggle();
 }
 detachAdminForms();
 if($('#count'))$('#count').textContent=Object.keys(cart).length;
}
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Hebron'}).format(new Date());
const valid=p=>!p.expiry||p.expiry>=today();
const lookup=id=>data.goods.find(p=>p.id==id);
function catalog({animate=false}={}){
 const pos=page==='pos';
 const query=$('#query'),term=normalizeSearch(query.value);
 const categoryIntent=pos?'':categoryFromQuery(term);
 const category=pos?$('#category').value:(categoryIntent||selectedCategory);
 if(!pos){catalogQuery=query.value;updateResults(term,category)}
 const list=data.goods.filter(p=>pos||viewFilter==='all'||(viewFilter==='likes'?likes().includes(p.id):p.discount)).filter(p=>{
  if(category&&(pos?p.category:categoryKey(p.category))!==category)return false;
  if(!term||categoryIntent)return true;
  return normalizeSearch([p.name,p.barcode].join(' ')).includes(term);
 });
 if(!pos)list.sort((a,b)=>orderBy*(discounted(a,a.price)-discounted(b,b.price)));
 $('#cards').innerHTML=pos?list.map(p=>`<div class="product">${p.discount?`<b class="saleTag">−${p.discount}%</b>`:''}
 <img alt="" src="${esc(productPhoto(p))}"><h3>${esc(labelOf(p))}</h3>
 <small>${p.unit} · ${valid(p)?'متاح '+p.stock/1000:'منتهي'} ${pos?' · '+esc(p.barcode):''}</small>
 <small>جملة من ${p.threshold} · ${money(discounted(p,p.bulk),cur)}</small>
 <div class="row"><strong>${money(discounted(p,p.price),cur)}</strong>${p.discount?`<del>${money(p.price,cur)}</del>`:''}${valid(p)&&p.stock?btn('add','+',p.id):'غير متاح'}</div></div>`).join('')||'<p>لا توجد منتجات مطابقة</p>':storefrontProducts(list,category,animate);
 $('#query').oninput=catalog;
 if(pos)$('#category').onchange=catalog;
 $('#query').onkeydown=e=>{
  if(e.key==='Enter'){
   if(!pos){e.preventDefault();$('#browse').focus();return;}
   const product=data.goods.find(p=>p.barcode===e.target.value.trim());
   if(!product)return pos?notify('الباركود غير موجود'):$('#browse').focus();
   changeQty(product.id);e.target.value='';catalog();
  }
 };
 if(br)basket();
}
function changeQty(id,value){
 if(busy)return;
 const p=lookup(id);
 const qty=value??((cart[id]||0)+(p.unit==='كجم'?500:1000));
 if(!valid(p)||!Number.isSafeInteger(qty)||qty>p.stock||qty<0||(p.unit!=='كجم'&&qty%1000)){
  notify('تحقق من الكمية المتاحة');return basket();
 }
 if(qty)cart[id]=qty;else delete cart[id];
 if(page==='shop'&&value===undefined)notify('أُضيف إلى السلة'+' · '+labelOf(p));
 if($('#count'))$('#count').textContent=Object.keys(cart).length;
 basket();
}
function lines(){
 return Object.entries(cart).map(([id,qty])=>{
  const p=lookup(id);
  return {...p,qty,amount:Math.round(qty*discounted(p,qty>=1000*p.threshold?p.bulk:p.price)/1000)};
 });
}
function basket(){
 const pos=page==='pos',list=lines();
 $('#lines').innerHTML=list.map(p=>`<div class="row"><span>${esc(labelOf(p))}<br><small>${p.unit}</small></span>
 <input aria-label="${esc(labelOf(p))} الكمية" type="number" min="0" step="${p.unit==='كجم'?'.001':'1'}" data-qty="${p.id}" value="${p.qty/1000}">
 <b>${money(p.amount,cur)}</b><button type="button" class="soft" data-cmd="remove" data-id="${p.id}" aria-label="إزالة ${esc(labelOf(p))}">×</button></div>`).join('')||'<p>اختر المنتجات لإضافتها هنا</p>';
 const deliveryMode=!pos&&$('#kind').value==='delivery';
 const fee=deliveryMode?shippingCost():0;
 $('#summary').innerHTML=(deliveryMode?`<small>توصيل ${esc(br.zone)} · ${br.km&&!quote?'—':money(fee,cur)} ${quote?quote.meters/1000+' كم':''}</small>`:'')+`<h2>الإجمالي　${money(list.reduce((s,p)=>s+p.amount,fee),cur)}</h2>`;
 $('#submit').disabled=shopPreview||!list.length||pos&&!currentShift()||deliveryMode&&br.km&&!quote;
 if(!pos){
  $('.basket').classList.toggle('empty',!list.length);
  $('#location').disabled=!deliveryMode;
  $('#location').hidden=!deliveryMode;
 }
}
const currentShift=()=>data.shifts.find(s=>s.worker===data.me.id&&!s.closed);
function saleView(){
 const pos=page==='pos',shift=pos&&currentShift();
 const info=shopPreview?'<p class="tools">معاينة المتجر. تسجيل الطلبات متاح لحسابات العملاء.</p>'+harvestHero():pos?`<div class="tools"><span class="tag">${shift?'وردية مفتوحة #'+shift.id:'الوردية مغلقة'}</span>${btn('fullscreen','شاشة كاملة','','soft')}${btn('shift',shift?'إغلاق الوردية':'فتح وردية')}</div>`:
 harvestHero();
 const categories=Object.fromEntries(data.goods.map(p=>[p.category,p.category]));
 if(!br)return info+filterShop()+'<div id="cards" class="grid"></div>';
 const checkout=`<form data-form="sale">${pos?'':`<select name="kind" id="kind" aria-label="طريقة الاستلام"><option value="pickup">استلام من المحل</option><option value="delivery">توصيل للمنزل</option></select>
 ${field('buyer','الاسم','text','value="'+esc(data.me?.name)+'"')}${field('phone','رقم الهاتف','tel')}
 <fieldset id="location" disabled hidden>${field('address','العنوان داخل '+esc(br.zone))}
 <div class="row">${btn('gps','موقعي','','soft')}${btn('map','الخريطة','','soft')}</div><div id="map" hidden></div>
 <div class="pair"><input name="lat" placeholder="خط العرض"><input name="lng" placeholder="خط الطول"></div>${br.km?btn('quote','حساب الطريق'):''}</fieldset>`}
 ${select('method','طريقة الدفع',{cash:'كاش',transfer:'حوالة بنكية'})}
 <label id="proofField" hidden>إيصال الحوالة<input type="file" accept="image/png,image/jpeg" id="proof"></label>
 <div id="summary"></div><button id="submit">${pos?'اعتماد وطباعة':'تأكيد الطلب'}</button></form>`;
 if(!pos)return info+filterShop()+'<div id="cards" class="grid"></div>'+cartPanel(checkout);
 return info+`<div class="split"><section>
 <div class="tools"><input id="query" placeholder="امسح الباركود ثم اضغط Enter"><select id="category"><option value="">كل الأقسام</option>${options(categories)}</select></div>
 <div id="cards" class="grid"></div></section>
 <section class="card basket"><h2>فاتورة البيع</h2><div id="lines"></div>${checkout}</section></div>`;
}


function invoice(o){
 modal('فاتورة #'+o.id,`<h3>${esc(br.shopName)} · ${esc(br.name)}</h3><p>${o.created} · ${o.method==='cash'?'كاش':'حوالة'}</p>`+
 table(['الصنف','الكمية','سعر الوحدة','القيمة'],o.lines.map(l=>[esc(l.name),l.qty/1000+' '+l.unit,money(l.price),money(l.amount)]))+
 `<p>الضريبة ${money(o.vat||0)} · التوصيل ${money(o.fee)}</p><h2>الإجمالي ${money(o.total)} ${o.currency==='USD'?' / '+money(o.total,'USD',o.rate):''}</h2>`+(o.refund?`<p>المرتجع ${money(o.refund)} · الصافي ${money(o.total-o.refund)}</p>`:'')+btn('print','طباعة الفاتورة'));
}
const drivers=()=>Object.fromEntries(data.staff.filter(m=>m.role==='driver').map(m=>[m.id,m.name]));
function ordersTable(list){
 return table(['رقم','التاريخ','العميل','المصدر','الدفع','الإجمالي','الحالة',''],list.map(o=>[
 '#'+o.id,o.created,esc(o.buyer),delivery[o.kind],o.method==='cash'?'كاش':'حوالة',money(o.total),`<span class="tag">${stages[o.stage]}</span>`,btn('order','عرض',o.id,'soft')]));
}
function showOrder(id){
 const o=data.orders.find(r=>r.id==id);
 const manager=['owner','merchant','manager'].includes(role);
 const next=({new:'ready',ready:o.kind==='delivery'?'route':'done',route:'done',done:'returned'})[o.stage];
 let actions='';
 if(next&&(manager||role==='driver'&&o.stage==='route')){
  actions=form('stage',`<input type="hidden" name="id" value="${o.id}"><input type="hidden" name="stage" value="${next}">`+
   (next==='route'?select('driver','اختر المندوب',drivers()):''),next==='returned'?'إرجاع كامل وإعادة للمخزون':stages[next]);
 }
 modal('الطلب #'+id,`<p>${esc(o.buyer)} · ${esc(o.phone)} · ${esc(o.address)}</p>
 ${o.lat?`<a class="btn" target="_blank" rel="noreferrer" href="https://maps.google.com/?q=${Number(o.lat)},${Number(o.lng)}">فتح موقع العميل</a>`:''}
 <p>${stages[o.stage]} · ${esc(drivers()[o.driver]||'')}</p>`+
 table(['المنتج','الكمية','الإجمالي'],o.lines.map(l=>[esc(l.name),l.qty/1000,money(l.amount)]))+orderTools(o,manager)+(o.verdict&&o.verdict!=='approved'?'':actions)+
 `<div class="tools">${btn('invoice','الفاتورة',id,'soft')}${manager&&['new','ready','route'].includes(o.stage)?btn('cancel','إلغاء الطلب',id,'soft'):''}</div>`);
}
let reportDate=today();
function reports(){
 const key=reportDate.slice(0,{day:10,month:7,year:4}[period]);
 const done=data.orders.filter(o=>o.completed?.startsWith(key));
 const journal=data.journal.filter(e=>e.created.startsWith(key));
 const sum=(rows,k)=>rows.reduce((a,r)=>a+r[k],0);
 const amount=k=>sum(journal.filter(e=>e.kind===k),'amount');
 const gross=sum(done,'total'),returns=amount('return'),sales=gross-returns;
 const cost=sum(done,'cost')-sum(journal.filter(e=>e.kind==='return'),'cost');
 const loss=amount('damage')+amount('expired'),expense=amount('expense');
 const tax=amount('vat')-amount('tax_credit'),fees=amount('commission')-amount('commission_credit');
 const rows=Object.entries(delivery).map(([key,label])=>{
  const n=sum(done.filter(o=>o.kind===key),'total');
  return `<div class="row">${label}<strong>${money(n)}</strong></div><div class="track"><div style="width:${100*n/(gross||1)}%"></div></div>`;
 });
 return `<div class="tools">${['day','month','year'].map((v,i)=>btn('period',['اليوم','الشهر','السنة'][i],v,period===v?'':'soft')).join('')}<input type="date" style="flex:none" id="reportDate" value="${reportDate}" aria-label="تاريخ الفترة"><small>${key} · توقيت فلسطين</small></div>`+
 stats([['صافي المبيعات',money(sales)],['تكلفة البضاعة',money(cost)],['المصاريف والتلف',money(loss+expense)],['ربح الفرع قبل الاشتراك',money(sales-cost-loss-expense-tax-fees)]])+
 `<div class="split">${box('إجمالي المبيعات حسب القناة',rows.join(''))}${box('حركة الفرع',table(['البيان','القيمة'],[['طلبات مكتملة',done.length],['المرتجعات',money(returns)],['التالف والمنتهي',money(loss)],['المصروفات',money(expense)],['العمولات',money(fees)],['ضريبة المبيعات',money(tax)],['ضريبة المشتريات',money(amount('input_tax'))],['صافي الضريبة',money(tax-amount('input_tax'))]]))}</div>`+
 (page==='home'?box('آخر الطلبات',ordersTable(data.orders.slice(0,6))):box('الورديات',shiftTable(data.shifts.filter(s=>s.opened.startsWith(key))))+box('الطلبات المكتملة خلال الفترة',ordersTable(done)));
}
function shiftTable(rows=data.shifts){
 return table(['الوردية','الفتح','الإغلاق','الافتتاحي','المتوقع','المعدود','الفرق'],rows.map(s=>[s.id,s.opened,s.closed||'مفتوحة',money(s.opening),...['expected','counted'].map(k=>s.closed?money(s[k]):'—'),s.closed?money(s.counted-s.expected):'—']));
}
function journalTable(){
 return table(['التاريخ','الحركة','البيان','المبلغ'],data.journal.map(e=>[e.created,events[e.kind],esc(e.details),money(e.amount)]));
}
function content(){
 switch(page){
 case 'shop':case 'pos':return saleView()+(page==='pos'?box('سجل الورديات',shiftTable()):'');
 case 'orders':return archiveTools()+box(role==='driver'?'طلبات التوصيل المسندة إليّ':'سجل الطلبات',ordersTable(data.orders));
 case 'billing':return subscriptions();
 case 'home':case 'reports':return reports();
 case 'goods':return `<div class="tools">${btn('product','+ إضافة صنف')}${btn('productImport','استيراد جدول بيانات','','soft')}</div>`+box('رصيد الفرع',table(['الصنف','القسم','الباركود','الرصيد','التكلفة','المفرق','الجملة','الصلاحية',''],data.goods.map(p=>[esc(p.name),esc(p.category),esc(p.barcode),p.stock/1000+' '+p.unit,money(p.cost),money(p.price),money(p.bulk),valid(p)?p.expiry||'—':'منتهي',btn('move','حركة مخزون',p.id,'soft')+btn('offer','الخصم',p.id,'soft')+btn('productEdit','تعديل',p.id,'soft')])))+lotsView();
 case 'suppliers':return box('دليل الموردين',form('supplier',field('name','اسم المورد')+field('phone','الهاتف','tel'),'إضافة')+table(['المورد','الهاتف'],data.suppliers.map(s=>[esc(s.name),esc(s.phone)])))+invoices();
 case 'finance':{
  const sum=k=>data.journal.filter(e=>e.kind===k).reduce((s,e)=>s+e.amount,0);
  return stats([['ديون علينا',money(sum('debt')-sum('paid'))],['مستحقات لنا',money(sum('due')-sum('received'))],['المصروفات',money(sum('expense'))],['تكلفة التالف',money(sum('damage')+sum('expired'))]])+
   box('رصيد الضريبة المستحقة',money(sum('vat')-sum('tax_credit')-sum('input_tax')-sum('tax_payment')))+box('تسجيل حركة',form('finance',select('kind','نوع القيد',finance)+field('details','الطرف / البيان')+field('amount','المبلغ بالشيكل','number')))+box('دفتر الفرع',journalTable());
 }
 case 'settings':{
  const shopForm=role==='owner'?box('إنشاء متجر',form('shop',field('name','اسم المتجر'),'إضافة متجر')):'';
  const config=field('zone','منطقة التوصيل')+field('fee','رسوم التوصيل ₪','number')+field('rate','شيكل لكل دولار','number');
  const branchForm=management()&&data.shops.length?box('إضافة فرع',form('branch',select('shop','المتجر',Object.fromEntries(data.shops.map(s=>[s.id,s.name])))+field('name','الفرع')+config)):'';
  const people=management()?form('staff',field('name','اسم الموظف')+field('email','البريد','email')+field('password','كلمة المرور','password','minlength="8"')+select('role','الدور',{manager:roles.manager,cashier:roles.cashier,stock:roles.stock,driver:roles.driver}),'إضافة موظف'):'';
  return (br?box('الفريق • '+esc(br.name),people+table(['الاسم','الصلاحية'],data.staff.map(u=>[esc(u.name),roles[u.role]])))+
   box('تعديل الفرع',form('settings',config)):'')+shopForm+branchForm+merchantForm()+shippingForm();
 }
 }
}
function mapPicker(){
 const el=$('#map');el.hidden=false;
 if(el._leaflet_id)return;
 const map=L.map(el).setView([Number(br.latitude||31.9),Number(br.longitude||35.2)],11);
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).on('tileerror',()=>notify('تعذّر تحميل الخريطة. استخدم موقعي أو أدخل الإحداثيات.')).addTo(map);
 let marker;
 map.on('click',e=>{
  if(marker)marker.remove();
  marker=L.circleMarker(e.latlng,{color:'#00785a',fillOpacity:.8}).addTo(map);
  coordinates(e.latlng.lat,e.latlng.lng);
 });
}
function coordinates(lat,lng){
 resetQuote();
 $('[name=lat]').value=lat.toFixed(6);$('[name=lng]').value=lng.toFixed(6);
}
// Native modal backdrops dispatch pointer events to the dialog itself.
let backdropPointer=null;
function outsideDialog(event){
 const dialog=event.target.closest?.('dialog[open]');
 if(!dialog||event.target!==dialog)return null;
 const {left,right,top,bottom}=dialog.getBoundingClientRect();
 return event.clientX<left||event.clientX>right||event.clientY<top||event.clientY>bottom?dialog:null;
}
document.addEventListener('pointerdown',event=>{
 const dialog=event.isPrimary&&event.button===0?outsideDialog(event):null;
 backdropPointer=dialog?{dialog}:null;
},true);
document.addEventListener('pointercancel',()=>{backdropPointer=null},true);
document.addEventListener('click',event=>{
 const started=backdropPointer;backdropPointer=null;
 if(started&&started.dialog===outsideDialog(event)){
  event.preventDefault();event.stopImmediatePropagation();started.dialog.close();
 }
},true);
document.addEventListener('click',e=>{
 const menu=$('.mast details');
 if(menu&&!menu.contains(e.target))menu.open=false;
 const drawer=$('#adminDrawer');
 if(drawer?.open&&e.target===drawer){drawer.close();return;}
 const button=e.target.closest('[data-cmd]');
 if(busy)return;
 if(!button){const card=e.target.closest('[data-shop-product]');if(card&&matchMedia('(hover: none)').matches)productDetails(lookup(card.dataset.shopProduct));return;}
 const {cmd,id}=button.dataset;
 if(drawer?.open&&drawer.contains(button)&&['closeDrawer','switch','storeHome','logout'].includes(cmd)){
  drawer.close();
  if(cmd==='closeDrawer')return;
 }
 if($('.mast details'))$('.mast details').open=false;
 storeAction(cmd,id);commerceAction(cmd,id);
 switch(cmd){
 case 'switch':page=id;render();break;
 case 'refresh':if(!Object.keys(cart).length||confirm('تحديث الأسعار يفرغ السلة، متابعة؟')){cart={};api()}break;
 case 'cart':openCart();break;
 case 'closeCart':$('#cartPanel').close();break;
 case 'add':changeQty(id);break;
 case 'remove':changeQty(id,0);break;
 case 'close':$('#popup').close();break;
 case 'login':case 'register':
  if(managementPortal)break;
  modal(cmd==='login'?'تسجيل الدخول':'حساب عميل',form(cmd,(cmd==='register'?field('name','الاسم'):'')+field('email','البريد الإلكتروني','email')+field('password','كلمة المرور','password','minlength="8"'),cmd==='login'?'دخول':'تسجيل')+btn(cmd==='login'?'register':'login',cmd==='login'?'إنشاء حساب':'لديّ حساب','','soft'));break;
 case 'logout':api('logout');break;
 case 'gps':navigator.geolocation?.getCurrentPosition(p=>coordinates(p.coords.latitude,p.coords.longitude),()=>notify('تعذّر تحديد الموقع'));break;
 case 'map':mapPicker();break;
 case 'shift':{
  const open=currentShift();
  modal(open?'إغلاق الوردية':'فتح الوردية',form(open?'close':'open',field('amount',open?'النقد المعدود ₪':'رصيد البداية ₪','number')));break;
 }
 case 'order':showOrder(id);break;
 case 'cancel':if(confirm('إلغاء الطلب وإعادة المخزون؟'))api('stage',{id,stage:'cancel'});break;
 case 'invoice':invoice(data.orders.find(o=>o.id==id));break;
 case 'exportSales':exportSales();break;
 case 'print':window.print();break;
 case 'period':period=id;render();break;
 case 'move':modal(esc(lookup(id).name),form('move',`<input name="id" type="hidden" value="${id}">`+select('kind','الحركة',{supply:'توريد',damage:'تالف',expired:'منتهي الصلاحية'})+field('qty','الكمية','number')+field('details','المورد أو السبب')+'<label>انتهاء التوريد<input type="date" name="expiry"></label>'));break;
 case 'product':productDialog();break;
 case 'productEdit':productDialog(lookup(id));break;
 case 'productImport':importDialog();break;
 case 'productTemplate':productTemplate();break;
 case 'productDetails':productDetails(lookup(id));break;
 case 'adminForm':{const panel=adminPanels.get(id);if(panel)modal(esc(panel[0]),panel[1]);break;}
 case 'storeHome':shopPreview=true;cart={};page='shop';render();break;
 case 'adminHome':shopPreview=false;cart={};page=access[role][0];render();break;
 case 'sidebar':{
  if(mobileDashboard.matches){if(drawer?.open)drawer.close();else drawer?.showModal();}
  else sidebarOpen=!$('.board').classList.toggle('side-closed');
  syncSidebarToggle();break;
 }
 }
});
document.addEventListener('change',e=>{
 if(e.target.id==='reportDate'&&e.target.value){reportDate=e.target.value;render()}
 if(e.target.id==='kind')resetQuote();
 if(e.target.name==='method')$('#proofField').hidden=e.target.value!=='transfer';
 if(e.target.dataset.qty)changeQty(e.target.dataset.qty,Math.round(e.target.value*1000));
});
document.addEventListener('submit',async e=>{
 e.preventDefault();
 const action=e.target.dataset.form;
 if(!action)return;
 if(action==='pickProduct'){
  const grams=e.target.pickGrams(),p=lookup(e.target.elements.id.value);
  if(!grams||grams>p.stock||productAmount(p,grams)<1)return notify('تحقق من الكمية والمبلغ المتاحين');
  changeQty(p.id,grams);$('#popup').close();return notify('تم تحديث السلة');
 }
 if(action==='productImport'){
  try{return await api(action,{rows:mappedProducts(e.target)})}catch(err){return notify(err.message)}
 }
 const body=Object.fromEntries(new FormData(e.target));
 if(action==='product'||action==='productEdit'){
  const file=body.productFile;delete body.productFile;
  body.removeImage=Boolean(body.removeImage);
  if(file?.size){try{body.imageData=await fileBody(file)}catch(err){return notify(err.message)}}
 }
 if(action==='sale'){
  if(shopPreview)return;
  body.kind??='pos';body.basket=cart;body.currency=cur;body.rate=br.rate;
  body.total=lines().reduce((s,p)=>s+p.amount,body.kind==='delivery'?shippingCost():0);
  body.request=request??=crypto.randomUUID();
  if(body.method==='transfer'){
   try{body.proof=await fileBody($('#proof').files[0])}catch(e){return notify(e.message)}
  }
 }
 if(action==='partial'&&!confirm('تأكيد إرجاع الكمية للمخزون؟'))return;
 if(body.stage==='returned'&&!confirm('إرجاع الفاتورة كاملة وإعادة البضاعة للمخزون؟'))return;
 api(action,body);
});
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(()=>{});
api();


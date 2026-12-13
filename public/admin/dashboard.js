
const isAdmin=location.hash==='#admin';
window.addEventListener('hashchange',()=>{
  if((location.hash==='#admin')!==isAdmin) location.reload();
});
window.addEventListener('storage',e=>{
  if(['qitaf-catalog','qitaf-settings'].includes(e.key)) location.reload();
});
if(isAdmin) startDashboard();

function startDashboard(){
  document.documentElement.lang='ar';
  document.documentElement.dir='rtl';
  document.documentElement.classList.remove('night');
  document.title='إدارة المتجر';
  document.querySelectorAll('link[rel=stylesheet]').forEach(l=>{if(l.getAttribute('href')!=='style.css')l.remove()});
  document.head.insertAdjacentHTML('beforeend','<link rel="stylesheet" href="admin/dashboard.css">');
  const esc=escapeText;
  const pages=['لوحة التحكم','إدارة المنتجات','إدارة الأقسام','إدارة الطلبات','إدارة العروض','إدارة المستخدمين','التقارير','الإعدادات','أرشيف المبيعات','تسجيل الخروج'];
  const icons=['layout-grid','shopping-bag','layout-grid','truck','badge-percent','user-round','layout-grid','globe','shopping-bag','user-round'];
  const {products:catalog,groups,users}=db;
  const orders=state.orders;
  if(orders.some(o=>o.status===3&&!o.sale)){
    orders.filter(o=>o.status===3&&!o.sale).forEach(o=>recordSale(o,null));
    save();
  }
  const price=n=>(n/100).toFixed(2)+' ر.س';
  const store='<a href="index.html">زيارة المتجر ↗</a>';
  let page=0;

  function login(){
    document.body.innerHTML=`<div class="box" id="login"><img class="wordmark" src="qitaf.svg" alt="قطاف"><h2>إدارة ${esc(db.brand)}</h2>
      <p>نسخة تجريبية محلية. يستطيع أي شخص يستخدم هذا المتصفح دخول اللوحة.</p>
      <button>دخول اللوحة التجريبية</button>${store}</div>`;
    $('#login button').onclick=()=>{sessionStorage.setItem('admin-demo','yes');mount()};
  }
  function mount(){
    document.body.innerHTML=`<aside><button id="toggle" aria-expanded="false" aria-label="القائمة">☰</button>
      <h2><img class="wordmark" src="qitaf.svg" alt="${esc(db.brand)}"></h2>
      <div id="links">${pages.map((name,i)=>`<button data-page="${i}">${icon(icons[i])}${name}</button>`).join('')}</div></aside>
      <main><div class="top"><div><small>إدارة المتجر · نسخة محلية</small><h1></h1></div>${store}</div>
      <div id="content"></div></main><dialog aria-labelledby="heading"></dialog>`;
    $('#toggle').onclick=()=>$('#toggle').ariaExpanded=String($('aside').classList.toggle('expanded'));
    show();
  }
  function table(columns,rows){
    return `<div class="scroll"><table><thead><tr>${columns.map(c=>`<th>${c}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(row=>`<tr>${row.map(cell=>`<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody></table>
      <p class="empty" ${rows.length?'hidden':''}>لا توجد بيانات مطابقة</p></div>`;
  }
  const act=(key,title,i='',cls='')=>`<button class="${cls}" data-${key}="${i}">${title}</button>`;
  const actions=i=>act('edit','تعديل',i)+act('remove','حذف',i,'danger');
  const deals=()=>catalog.filter(p=>p.discount);
  const records=()=>[null,catalog,groups,orders,deals(),users][page];
  const photo=p=>`<img src="${p.image}.png" alt="">${esc(p.name)}`;
  function orderTable(list){
    return table(['الطلب','العميل','الدفع','الإجمالي','الحالة',''],list.map(o=>[
      esc(o.id),esc(o.customer||'زائر'),paymentName(o.payment),price(o.value),`<span class="tag">${stages[o.status||0]}</span>`,act('edit','تفاصيل',orders.indexOf(o))]));
  }
  function listing(){
    const rows=records();
    if(page===3)return orderTable(rows);
    const titles={1:['المنتج','القسم','الوحدة','السعر'],2:['القسم','الاسم الإنجليزي','المنتجات'],4:['المنتج','الخصم','سعر العرض'],5:['الاسم المستعار','عدد الطلبات']};
    return table([...titles[page],'الإجراءات'],rows.map((r,i)=>{
      let cells;
      if(page===1)cells=[photo(r),esc(r.category),esc(r.unit),price(r.price)];
      if(page===2)cells=[esc(r.name),esc(r.english),catalog.filter(p=>p.category===r.name).length];
      if(page===4)cells=[photo(r),r.discount+'%',price(Math.round(r.price*(100-r.discount)/100))];
      if(page===5)cells=[esc(r.name),orders.filter(o=>o.customer===r.name).length];
      return [...cells,actions(i)];
    }));
  }
  function bars(pairs){
    const max=Math.max(1,...pairs.map(a=>a[1]));
    return pairs.map(([name,n])=>`<div class="row">${esc(name)}<b>${n}</b></div><meter min="0" max="${max}" value="${n}"></meter>`).join('');
  }
  function summary(){
    const delivered=orders.filter(o=>o.status===3);
    const sales=delivered.reduce((sum,o)=>sum+o.value,0);
    const stats=[['المبيعات المسلّمة',price(sales),1],['الطلبات',orders.length,3],['المنتجات',catalog.length,2],['العروض',deals().length,4]];
    return `<div class="stats">${stats.map(([name,value,i])=>`<div class="stat">${icon(icons[i])}${name}<b>${value}</b></div>`).join('')}</div>
      <div class="split"><section class="box"><h2>المنتجات حسب القسم</h2>${bars(groups.map(g=>[g.name,catalog.filter(p=>p.category===g.name).length]))}</section>
      <section class="box"><h2>حالات الطلبات</h2>${bars(stages.map((s,i)=>[s,orders.filter(o=>(o.status||0)===i).length]))}</section></div>
      <section class="box"><div class="row"><h2>${page?'سجل الطلبات':'أحدث الطلبات'}</h2>${page?act('export','تصدير CSV'):act('page','كل الطلبات',3)}</div>
      ${orders.length?orderTable(page?orders:orders.slice(0,5)):'<p>أكّد طلبًا تجريبيًا من المتجر ليظهر هنا.</p>'}</section>`;
  }
  function show(){
    $('aside').classList.remove('expanded');
    $('#toggle').ariaExpanded='false';
    $('h1').textContent=pages[page];
    document.querySelectorAll('#links button').forEach((b,i)=>b.classList.toggle('active',i===page));
    const entries=['','منتج','قسم','','عرض','مستخدم'];
    if(page===8)return salesArchive(orders,table,price);
    if(page===0||page===6)$('#content').innerHTML=summary();
    else if(page===7){
      $('#content').innerHTML=`<section class="box"><h2>هوية المتجر</h2><p>${esc(db.brand)} · ${esc(db.brandEn)}</p>${act('edit','تعديل اسم المتجر')}</section>`;
    }else{
      $('#content').innerHTML=`<div class="tools"><input type="search" placeholder="بحث في ${pages[page].slice(6)}" aria-label="بحث">
        ${page===3?'':act('new','＋ إضافة '+entries[page])}</div><section class="box">${listing()}</section>`;
      $('input').oninput=e=>{
        const rows=[...document.querySelectorAll('tbody tr')];
        rows.forEach(tr=>tr.hidden=!tr.textContent.toLowerCase().includes(e.target.value.trim().toLowerCase()));
        $('.empty').hidden=rows.some(tr=>!tr.hidden);
      };
    }
  }


  function edit(index,remove=false){
    const kind=page===0||page===6?3:page;
    const list=kind===3?orders:records();
    const old=list?.[index];
    const r=old||{};
    const field=(key,title,value='',attrs='')=>`<label>${title}<input name="${key}" value="${esc(value)}" maxlength="${key==="name"&&kind===5?30:50}" required ${attrs}></label>`;
    const select=(key,title,options,value)=>`<label>${title}<select required name="${key}">${options.map(([v,n])=>`<option value="${esc(v)}" ${v===value?'selected':''}>${esc(n)}</option>`).join('')}</select></label>`;
    let html='';
    if(remove)html=`<p>تأكيد حذف ${kind===4?'عرض ':''}${esc(r.name)}؟</p>`;
    else if(kind===1){
      html=field('name','اسم المنتج',r.name)+field('english','الاسم بالإنجليزية',r.english)+
        select('category','القسم',groups.map(g=>[g.name,g.name]),r.category)+
        field('unit','وحدة البيع',r.unit)+field('unitEn','الوحدة بالإنجليزية',r.unitEn)+
        field('price','السعر بالريال',old?r.price/100:'','type="number" step="0.01" min="0.01" max="100000"')+
        select('image','صورة المنتج',pictures.map((id,i)=>[id,seed[i]?.name||'سلة']),r.image);
    }else if(kind===2)html=field('name','اسم القسم',r.name)+field('english','الاسم بالإنجليزية',r.english);
    else if(kind===3)html=`<b>${esc(r.id)} · ${price(r.value)}</b><p>${paymentName(r.payment)} · ${channelName[r.notification]||'طلب محلي'}</p><small>${r.date?new Date(r.date).toLocaleString('ar'):'طلب سابق'}</small>`+
      (r.lines||[]).map(l=>`<div>${esc(l.name)} × ${l.qty} · ${price(l.qty*l.price)}</div>`).join('')+
      select('status','حالة الطلب',stages.map((s,i)=>[i,s]),r.status||0);
    else if(kind===4)html=(old?`<b>${esc(r.name)}</b>`:select('product','المنتج',catalog.filter(p=>!p.discount).map(p=>[p.id,p.name])))+
      field('discount','نسبة الخصم من ١ إلى ٩٩',r.discount,'type="number" min="1" max="99"');
    else if(kind===5)html=field('name','اسم المستخدم التجريبي',r.name);
    else html=field('brand','الاسم العربي',db.brand)+field('brandEn','الاسم الإنجليزي',db.brandEn);
    const modal=$('dialog');
    modal.innerHTML=`<h2 id="heading">${pages[kind]}</h2><form>${html}<small role="alert"></small>
      <div class="row"><button class="${remove?'danger':''}">${remove?'حذف':'حفظ'}</button><button type="button" class="quiet">إلغاء</button></div></form>`;
    $('.quiet').onclick=()=>modal.close();
    modal.showModal();
    $('form').onsubmit=e=>{
      e.preventDefault();
      const data=Object.fromEntries([...new FormData(e.target)].map(([k,v])=>[k,v.trim()]));
      const error=msg=>$('[role=alert]').textContent=msg;
      if(Object.values(data).includes(''))return error('أكمل جميع الحقول');
      if(remove){
        if(kind===2&&catalog.some(p=>p.category===r.name))return error('انقل منتجات القسم أولًا');
        if(kind===4)r.discount=0;
        else{
          if(kind===1){delete cart[r.id];state.likes=state.likes.filter(id=>id!==r.id)}
          if(kind===5&&state.profile===r.name)state.profile='';
          list.splice(index,1);
        }
      }else if(kind===3){
        r.status=Number(data.status);
        if(r.status===3)recordSale(r,Date.now());
      }
      else if(kind===4)(old||catalog.find(p=>p.id===data.product)).discount=Number(data.discount);
      else if(kind===7)Object.assign(db,data);
      else{
        if(list.some(x=>x!==old&&x.name===data.name)||kind===2&&data.name==='الكل')return error('هذا الاسم مستخدم');
        if(kind===1){
          data.price=Math.round(Number(data.price)*100);
          if(!old)Object.assign(data,{id:'sku'+Date.now(),discount:0});
        }
        if(kind===2&&old)catalog.filter(p=>p.category===r.name).forEach(p=>p.category=data.name);
        if(kind===5&&old){
          if(state.profile===r.name)state.profile=data.name;
          orders.filter(o=>o.customer===r.name).forEach(o=>o.customer=data.name);
        }
        if(old)Object.assign(old,data);else list.push(data);
      }
      localStorage.setItem('qitaf-catalog',JSON.stringify(db));
      save();modal.close();mount();
    };
  }
  function download(){
    const lines=[['الطلب','التاريخ','الحالة','الدفع','القيمة بالريال'],...orders.map(o=>[o.id,o.date?new Date(o.date).toISOString():'',stages[o.status||0],paymentName(o.payment),(o.value/100).toFixed(2)])];
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob(['\ufeff'+lines.map(l=>l.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
    a.download='orders.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }
  document.addEventListener('click',event=>{
    const d=event.target.closest('button')?.dataset;
    if(!d)return;
    if('page' in d){
      if(d.page==='9'){sessionStorage.removeItem('admin-demo');login();return}
      page=Number(d.page);show();
    }
    if('new' in d){
      if(page===1&&!groups.length)return alert('أضف قسمًا أولًا');
      if(page===4&&!catalog.some(p=>!p.discount))return alert('لا يوجد منتج متاح لعرض جديد');
      edit(-1);
    }
    if('edit' in d)edit(Number(d.edit));
    if('remove' in d)edit(Number(d.remove),true);
    if('export' in d)download();
  });
  if(sessionStorage.getItem('admin-demo'))mount();else login();
}

window.addEventListener('pageshow',event=>{
  if(event.persisted) location.reload();
});

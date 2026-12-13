
function recordSale(order, deliveredAt){
  // Keep the first delivery snapshot even after corrections to the order.
  order.sale ??= {
    customer:order.customer || 'زائر',
    deliveredAt, value:order.value,
    lines:(order.lines||[]).map(({name,qty,price})=>({name,qty,price}))
  };
}

function salesArchive(orders,table,price){
  const sales=orders.filter(o=>o.sale).map(o=>({
    ...o.sale,payment:o.payment,id:o.id,date:o.sale.deliveredAt||o.date,
    status:o.status,active:o.status===3
  })).sort((a,b)=>(b.date||0)-(a.date||0));
  const day=ms=>{
    if(!ms)return '';
    const d=new Date(ms);
    return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  };
  const dateText=s=>day(s.date)+(s.deliveredAt?'':s.date?' (تاريخ الطلب)':'غير متاح');
  $('#content').innerHTML=`
    <section class="box">
      <b>سجل المبيعات المحلية</b>
      <p>يُحفظ الطلب عند أول تسليم. إذا تغيّرت حالته يبقى في الأرشيف ويُستبعد من الإجمالي حتى يُسلّم مجددًا.</p>
      <form id="archiveFilters">
        <label>البحث<input type="search" placeholder="رقم الطلب أو العميل أو المنتج"></label>
        <label>من تاريخ<input type="date" id="from"></label>
        <label>إلى تاريخ<input type="date" id="to"></label>
        <button type="reset">مسح الفلاتر</button>
      </form>
      <small>تعتمد التصفية على تاريخ التسليم أو تاريخ الطلب للسجلات القديمة. تظهر السجلات بلا تاريخ عند مسح حدود الفترة.</small>
    </section>
    <section class="box" id="archiveResults"></section>`;
  const form=$('#archiveFilters');
  function refresh(){
    const [q,from,to]=[...form.querySelectorAll('input')].map(x=>x.value.trim().toLowerCase());
    const result=$('#archiveResults');
    if(from&&to&&from>to){
      result.textContent='اختر تاريخ نهاية يساوي تاريخ البداية أو يليه.';
      return;
    }
    const rows=sales.filter(s=>{
      const d=day(s.date);
      return (!from||d>=from)&&(!to||(d&&d<=to))&&
        [s.id,s.customer,...s.lines.map(l=>l.name)].some(v=>v.toLowerCase().includes(q));
    });
    const included=rows.filter(s=>s.active);
    const total=included.reduce((sum,s)=>sum+s.value,0);
    result.innerHTML=`<div class="tools"><b role="status">السجلات ${rows.length} · المسلّمة ${included.length} · الإجمالي ${price(total)}</b>
      <button id="exportSales" ${rows.length?'':'disabled'}>تصدير النتائج CSV</button></div>`+
      table(['الطلب','التاريخ','العميل','الدفع','القيمة','الحالة الحالية',''],rows.map((s,i)=>[
        escapeText(s.id),dateText(s),escapeText(s.customer),paymentName(s.payment),price(s.value),stages[s.status],
        `<button data-sale="${i}">تفاصيل</button>`]));
    $('#exportSales').onclick=()=>exportSales(rows,dateText);
    result.onclick=e=>{
      const s=rows[e.target.dataset.sale];
      if(!s)return;
      const modal=$('dialog');
      modal.innerHTML=`<h2 id="heading">بيع رقم ${escapeText(s.id)}</h2>
        <p>${escapeText(s.customer)} · ${dateText(s)}</p>
        ${s.lines.length?table(['الصنف','الكمية','سعر الوحدة','المجموع'],s.lines.map(l=>[
          escapeText(l.name),l.qty,price(l.price),price(l.qty*l.price)
        ])):'تفاصيل الأصناف غير متاحة لهذا الطلب القديم.'}
        <p>القيمة ${price(s.value)} · ${s.active?'محتسبة':'غير محتسبة'}</p><button>إغلاق</button>`;
      modal.querySelector('button').onclick=()=>modal.close();
      modal.showModal();
    };
  }
  form.oninput=refresh;
  form.onsubmit=e=>e.preventDefault();
  form.onreset=()=>queueMicrotask(refresh);
  refresh();
}

function exportSales(rows,dateText){
  const csvCell=v=>'"'+String(v).replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"';
  const data=[['رقم الطلب','التاريخ','العميل','الدفع','الأصناف والكميات','الحالة','القيمة بالريال','المحتسب بالريال'],
    ...rows.map(s=>[s.id,dateText(s),s.customer,paymentName(s.payment),s.lines.map(l=>l.name+' × '+l.qty).join('، '),
      stages[s.status],(s.value/100).toFixed(2),s.active?(s.value/100).toFixed(2):'0.00'])];
  const file=new Blob(['\ufeff'+data.map(row=>row.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a');
  a.download='qitaf-sales.csv';
  a.href=URL.createObjectURL(file);
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}


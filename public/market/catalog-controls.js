const productPhoto=p=>Number(p.hasImage)?'api.php?productImage='+Number(p.id):'../'+encodeURIComponent(p.image||'basket')+'.png';
const inventoryFields={name:'اسم المنتج',category:'القسم',barcode:'رقم الباركود',unit:'الوحدة',stock:'الرصيد',cost:'تكلفة الوحدة',price:'سعر المفرق',bulk:'سعر الجملة',threshold:'الحد الأدنى للجملة',description:'الوصف'};
const requiredColumns=['name','category','barcode','unit','stock','cost','price'];
const optInput=(name,label,value='',attrs='')=>`<label>${label}<input name="${name}" value="${esc(value)}" ${attrs}></label>`;
function productDialog(p){
 const val=(name,scale=1)=>p?p[name]/scale:'';
 const departmentList=[...new Set(data.goods.map(item=>String(item.category??'').trim()).filter(Boolean))]
  .sort((a,b)=>a.localeCompare(b,'ar')).map(name=>`<option value="${esc(name)}"></option>`).join('');
 modal(p?'تعديل صنف':'إضافة صنف',form(p?'productEdit':'product',
 (p?hidden('id',p.id):'')+field('name','اسم المنتج','text',`maxlength="90" value="${esc(p?.name)}"`)+
 field('category','القسم','text',`maxlength="60" value="${esc(p?.category)}" list="product-departments"`)+
 `<datalist id="product-departments">${departmentList}</datalist>`+
 field('barcode','رقم الباركود','text',`inputmode="numeric" pattern="[0-9]{1,45}" maxlength="45" dir="ltr" value="${esc(p?.barcode)}"`)+
 `<label>صورة من القائمة<select name="image">${options(Object.fromEntries(pictures.map(x=>[x,x])),p?.image||'basket')}</select></label>
 <label>صورة من الجهاز<input type="file" name="productFile" accept="image/png,image/jpeg,image/webp"></label>`+
 (p?.hasImage?`<label>إزالة الصورة المرفوعة<input type="checkbox" name="removeImage"></label>`:'')+
 (p?'':select('unit','الوحدة',Object.fromEntries(units.map(x=>[x,x])))+amountFieldStock()+
 '<label>تاريخ الانتهاء<input name="expiry" type="date"></label>')+
 field('cost','تكلفة الوحدة ₪','number',`value="${val('cost',100)}"`)+field('price','سعر المفرق ₪','number',`min="0.01" value="${val('price',100)}"`)+
 optInput('bulk','سعر الجملة ₪ (اختياري)',val('bulk',100),'type="number" min=".01" step=".01"')+
 optInput('threshold','كمية الجملة',val('threshold'),'type="number" min="1" step="1" placeholder="1"')+
 `<label class="wide">وصف اختياري<textarea name="description" maxlength="500" rows="3">${esc(p?.description)}</textarea></label>`));
}
const amountFieldStock=()=>'<label>الرصيد<input name="stock" type="number" min="0" step=".001" required></label>';
let sheetRows=[];
function importDialog(){
 sheetRows=[];
 modal('استيراد الأصناف',`<p>اختر أول ورقة من ملف Excel بصيغة XLSX أو CSV. صف العناوين أولًا؛ احفظ عمود الباركود كنص إذا بدأ بصفر.</p>
 <div class="tools">${btn('productTemplate','تنزيل قالب CSV','','soft')}</div>
 <label>ملف الأصناف<input id="productSheet" type="file" accept=".xlsx,.csv"></label><div id="productMapping"></div>`);
}
function productTemplate(){
 const a=document.createElement('a');
 const enc=value=>'"'+String(value).replaceAll('"','""')+'"';
 a.href=URL.createObjectURL(new Blob(['\ufeff'+Object.values(inventoryFields).map(enc).join(',')+'\r\n'],{type:'text/csv;charset=utf-8'}));
 a.download='qitaf-product-template.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function mappedProducts(formEl){
 const indices=Object.fromEntries([...new FormData(formEl)].filter(([,i])=>i!==''));
 if(new Set(Object.values(indices)).size!==Object.keys(indices).length)throw Error('اربط كل حقل بعمود مختلف');
 return sheetRows.slice(1).map((r,i)=>({row:i+2,values:Object.fromEntries(Object.entries(indices).map(([key,j])=>[key,String(r[j]??'').trim()]))}))
 .filter((record,i)=>sheetRows[i+1].some(v=>v!=null&&String(v).trim()!==''));
}
document.addEventListener('change',async e=>{
 if(e.target.id!=='productSheet')return;
 const input=e.target, target=$('#productMapping');
 sheetRows=[];target.replaceChildren();
 try{
  const file=input.files[0];
  const rows=await QitafSheet.readProductSheet(file);
  if(input.files[0]===file&&input.isConnected&&target.isConnected){
   if(rows.length<2||rows.length>501||rows[0].length>100)throw Error('ضع العناوين في الصف الأول، ثم من 1 إلى 500 صف، وبحد أقصى 100 عمود');
   sheetRows=rows;
   const list=Object.fromEntries(rows[0].map((v,i)=>[i,String(v??'').trim()||`العمود ${i+1}`]));
   const fields=Object.entries(inventoryFields).map(([key,label])=>{
    const match=Object.entries(list).find(([,v])=>v===label||v.toLowerCase()===key)?.[0]??'';
    return `<label>${label}<select name="${key}" ${requiredColumns.includes(key)?'required':''}><option value="">اختر العمود</option>${options(list,match)}</select></label>`;
   }).join('');
   target.innerHTML=form('productImport',fields,'استيراد');
  }
 }catch(err){if(target.isConnected)notify(err.message||'تعذّر قراءة الملف')}
});
const productAmount=(p,grams)=>Math.round(grams*discounted(p,grams>=p.threshold*1000?p.bulk:p.price)/1000);
function gramsForBudget(p,cents){
 if(!Number.isSafeInteger(cents)||cents<1)return 0;
 const boundary=p.threshold*1000,stock=Math.min(p.stock,1000000);
 let best=0;
 for(const [min,max] of [[1,Math.min(stock,boundary-1)],[boundary,stock]]){
  let lo=min,hi=max;
  while(lo<=hi){
   const m=Math.floor((lo+hi)/2);
   if(productAmount(p,m)<=cents){best=Math.max(best,m);lo=m+1}else hi=m-1;
  }
 }
 return best;
}
function productDetails(p){
 const t=localText;
 modal(esc(labelOf(p)),`<img class="detail-image" src="${esc(productPhoto(p))}" alt=""><p>${esc(p.description||t('لا يوجد وصف','No description'))}</p>
 <p>${esc(p.category)} · ${esc(p.unit)} · ${t('المتاح','Available')}: ${p.stock/1000} · ${money(discounted(p,p.price),cur)}</p>
 ${p.stock&&valid(p)?form('pickProduct',hidden('id',p.id)+
 (p.unit==='كجم'?select('mode',t('اختيار حسب','Choose by'),{weight:t('الوزن','Weight'),amount:t('المبلغ بالشيكل','Budget in ILS')}):'')+
 optInput('selection',t('الكمية','Quantity'),(cart[p.id]||0)/1000|| (p.unit==='كجم'?.5:1),`type="number" min="${p.unit==='كجم'?'.001':1}" step="${p.unit==='كجم'?'.001':1}" required`)+
 '<output id="pickEstimate" aria-live="polite"></output>',t('تحديث السلة','Update cart')):''}`);
 const f=$('form[data-form=pickProduct]');
 if(!f)return;
 const estimate=()=>{
  const byAmount=f.elements.mode?.value==='amount';
  f.elements.selection.step=byAmount?'.01':p.unit==='كجم'?'.001':'1';
  f.elements.selection.min=f.elements.selection.step;
  const n=Number(f.elements.selection.value);
  const grams=byAmount?gramsForBudget(p,Math.round(n*100)):Math.round(n*1000);
  $('#pickEstimate').textContent=grams>0&&grams<=p.stock&&productAmount(p,grams)>0?`${grams/1000} ${p.unit} · ${money(productAmount(p,grams),cur)}`:t('تحقق من القيمة والكمية المتاحة','Check the amount and stock');
  return grams;
 };
 f.addEventListener('input',estimate);f.addEventListener('change',estimate);f.pickGrams=estimate;estimate();
}
let adminPanels=new Map(),sidebarOpen=null,shopPreview=false;
function detachAdminForms(){
 adminPanels=new Map();
 if(!['home','billing','goods','suppliers','finance','reports','settings'].includes(page))return;
 for(const f of document.querySelectorAll('#view form[data-form]')){
  const key=String(adminPanels.size),label=f.querySelector('button:last-child')?.textContent||'فتح النموذج';
  for(const field of f.elements)if(field.tagName==='INPUT'&&field.type!=='file')field.setAttribute('value',field.value);
  adminPanels.set(key,[f.closest('.card')?.querySelector('h2')?.textContent||label,f.outerHTML]);
  const wrapper=document.createElement('div');
  wrapper.className='tools';
  wrapper.innerHTML=btn('adminForm',esc(label),key,'soft');
  f.replaceWith(wrapper);
 }
}

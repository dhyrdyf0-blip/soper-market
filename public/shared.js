const $ = selector => document.querySelector(selector);
const dialog=$('dialog');
function read(key,fallback){
  try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}
}
const state=read('qitaf-settings',{likes:[],orders:[]});
const cart=read('qitaf',{});
function save(){
  try{
    localStorage.setItem('qitaf',JSON.stringify(cart));
    localStorage.setItem('qitaf-settings',JSON.stringify(state));
  }catch{}
}
const en=state.english;
const t=(ar,eng)=>en?eng:ar;
const money=n=>state.usd?'$'+(n/375).toFixed(2):(n/100).toFixed(2)+t(' ر.س',' SAR');
const icon=name=>`<i aria-hidden="true" class="icon-${name}"></i>`;
const labels={
  all:t('الأقسام والمنتجات','Shop all'),offers:t('العروض والتخفيضات','Deals'),
  likes:t('المفضلة','Favorites'),cart:t('سلة المشتريات','Cart'),
  account:t('حسابي','Account'),track:t('تتبع الطلب','Track order'),contact:t('اتصل بنا','Contact us')
};
const link=(key,image,text=labels[key])=>`<button data-action="${key}" aria-label="${text}">${icon(image)}<span>${text}</span></button>`;

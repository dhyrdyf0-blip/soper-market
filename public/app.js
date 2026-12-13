for(const {id} of products) if(!Number.isInteger(cart[id])||cart[id]<0||cart[id]>99) cart[id]=0;
let mode='all',category=categories[0];
if(en){
  $('#shop select').ariaLabel='Sort products';
  $('#filters').ariaLabel='Categories';
  [...$('#shop select').options].forEach((o,i)=>o.textContent=['Featured','Lowest price','Highest price'][i]);
}
const normalize=s=>s.trim().toLowerCase().replace(/[أإآ]/g,'ا').replace(/ة/g,'ه');
const items=()=>products.filter(p=>cart[p.id]);
const total=()=>items().reduce((sum,p)=>sum+p.sale*cart[p.id],0);
function controls(p){
  return `<div class="controls"><button data-add="${p.id}" aria-label="${t('إضافة','Add')} ${escapeText(p.name)}" ${cart[p.id]>=99?'disabled':''}>+</button>
  ${cart[p.id]?`<b>${cart[p.id]}</b><button data-sub="${p.id}" aria-label="${t('إنقاص','Reduce')} ${escapeText(p.name)}">−</button>`:''}</div>`;
}
function panel(key,html){
  dialog.innerHTML=`<div class="bar"><h2 id="title">${labels[key]}</h2><button id="close" aria-label="${t('إغلاق','Close')}">×</button></div>${html}`;
  $('#close').onclick=()=>dialog.close();
  if(!dialog.open) dialog.showModal();
}
document.addEventListener('click',e=>{
  const button=e.target.closest('button');
  if(!button)return;
  const {action,like,add,sub,category:chosen,order}=button.dataset;
  if(order)return track(order);
  if(action){
    const panels={cart:basket,account,track,contact};
    if(panels[action])return panels[action]();
    mode=action;category=categories[0];$('#search input').value='';
    render();revealSelection();$('#shop').scrollIntoView();
  }
  if(chosen){category=chosen;render();revealSelection()}
  if(like){
    toggleFavorite(like);
    save();render();
    productFeedback(like,true);
  }
  if(add||sub){
    cart[add||sub]+=add?1:-1;
    save();render();
    if(dialog.open)basket();
    else productFeedback(add||sub);
  }
});
$('#shop select').onchange=render;
header();
render();


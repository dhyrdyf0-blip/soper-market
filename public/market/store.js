let viewFilter='all',orderBy=0;
const localLikes=()=>JSON.parse(localStorage.getItem('market-favorites')||'[]');
const likes=()=>role==='customer'?data.likes:localLikes();
const labelOf=p=>p.name;
const discounted=(p,n)=>Math.round(n*(100-p.discount)/100);

async function storeAction(cmd,id){
 if(cmd==='browse')$('#departments')?.focus();
 if(cmd==='night'){
  const dark=document.body.classList.toggle('dark');
  localStorage.setItem('market-night',String(dark));
  const button=$('[data-cmd=night]');
  button.setAttribute('aria-pressed',dark);
  button.innerHTML=icon(dark?'sun':'moon');
 }
 if(cmd==='group'||cmd==='filter'){
  if(page!=='shop'){page='shop';render()}
  viewFilter=cmd==='filter'?id:'all';
  selectedCategory=cmd==='group'?id:'';
  catalogQuery='';$('#query').value='';
  catalog({animate:true});$('#browse').focus();
 }
 if(cmd==='contact')modal('تواصل','<p>النص للنسخ فقط</p><textarea id="text"></textarea>'+btn('copy','نسخ الرسالة'));
 if(cmd==='copy'){try{await navigator.clipboard.writeText($('#text').value);$('#popup').close()}catch{$('#text').select()}}
 if(cmd==='like'){
  try{
   if(role==='customer')data.likes=(await auxiliary('like',{id})).likes;
   else {
    const set=new Set(localLikes());if(set.has(+id))set.delete(+id);else set.add(+id);
    localStorage.setItem('market-favorites',JSON.stringify([...set]));
   }
   if(page==='shop'){
    catalog();
    (document.querySelector('[data-cmd=like][data-id="'+id+'"]')||$('#browse')).focus({preventScroll:true});
   }
  }catch(e){notify(e.message)}
 }
}


const categories=['الكل',...db.groups.map(g=>g.name)];
const categoryName=c=>en?(db.groups.find(g=>g.name===c)?.english||'All'):c;
function filters(){
  $('#filters').innerHTML=categories.map(c=>`<button data-category="${escapeText(c)}" aria-pressed="${category===c}">${escapeText(categoryName(c))}</button>`).join('');
}

function cartPanel(formHtml){
 return `<dialog class="basket" id="cartPanel" aria-labelledby="cartTitle">
 <div class="row"><h2 id="cartTitle">${localText('سلة المشتريات','Shopping cart')}</h2>
 <button data-cmd="closeCart" class="soft" aria-label="${localText('إغلاق','Close')}">×</button></div>
 <div id="lines"></div>
 ${br?`<p class="fulfillment">${esc(br.shopName)} · ${esc(br.name)}<br>استلام من الفرع أو توصيل إلى ${esc(br.zone)} · ${money(br.fee,cur)} ${br.km?'+ '+money(br.km,cur)+' / كم':''}</p>`:''}
 ${formHtml}<p id="cartError" role="alert"></p></dialog>`;
}
function openCart(){
 if(page!=='shop'){page='shop';render()}
 if(!br){$('#browse').focus();return}
 $('#cartPanel').showModal();
}

function harvestHero(){
 const title=localText('طازج من المزرعة<br>إلى <em>سلّتك</em>','Farm fresh<br>to your <em>basket</em>');
 return `<section class="hero">
 <div><strong>✦ &nbsp; ${localText('سوقك اليومي','Your daily market')}</strong>
 <h1>${title}</h1>
 ${btn('browse',localText('تسوّق الآن　←','Shop now　→'),'','cta')}</div>
 <div class="art" aria-hidden="true">${['broccoli','carrot','avocado','tomato','strawberry'].map(name=>`<img src="../${name}.png" alt="">`).join('')}</div>
 </section>`;
}

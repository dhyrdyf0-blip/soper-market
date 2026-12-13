$('#banner').innerHTML=`<section class="hero">
<div><strong>✦ &nbsp; سوقك اليومي</strong>
<h1>طازج من المزرعة<br>إلى <em>سلّتك</em></h1>
<a class="cta" href="#shop">تسوّق الآن　←</a></div>
<div class="art" aria-hidden="true"><img src="broccoli.png" alt=""><img src="carrot.png" alt=""><img src="avocado.png" alt=""><img src="tomato.png" alt=""><img src="strawberry.png" alt=""></div>
</section>`;
if(en){
  document.documentElement.lang='en';
  document.documentElement.dir='ltr';
  document.title='Qitaf | Daily groceries';
  $('.hero strong').textContent='✦ Your daily market';
  $('h1').innerHTML='Farm fresh<br>to your <em>basket</em>';
  $('.cta').textContent='Shop now  →';
}

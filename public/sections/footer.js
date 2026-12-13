$('footer').innerHTML=`<b>© <img class="wordmark" src="qitaf.svg" alt="${brand}"></b>${link('contact','phone')}${link('track','truck')}`;

$('footer').insertAdjacentHTML('beforeend','<a href="#admin">'+t('لوحة التحكم','Dashboard')+'</a>');

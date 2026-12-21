// Run against a local storefront with Node and Playwright. Never send real orders.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');

async function run() {
  const browser = await chromium.launch({executablePath:process.env.CHROME_BIN});
  try {
    const page = await browser.newPage({serviceWorkers:'block', reducedMotion:'reduce'});
    page.setDefaultTimeout(4000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const product = {id:1,name:'فراولة',english:'Strawberries',category:'طازج',image:'strawberry',
      barcode:'101',stock:8000,unit:'كجم',price:1600,bulk:1500,threshold:5,discount:10};
    const branch = {id:1,name:'رام الله',shopName:'قطاف',zone:'وسط',fee:1000,km:0,rate:360};
    const data = {token:'mock',branch:1,branches:[branch],me:null,orders:[],likes:[],
      goods:[product,{...product,id:2,name:'حليب',category:'ألبان',image:'glass_of_milk',discount:0},
        {...product,id:3,name:'لحم بقري',category:'اللحوم',image:'basket',discount:0},
        {...product,id:4,name:'خضار مع نكهة لحوم',category:'خضار',image:'carrot',discount:0}]};
    let submitted;
    await page.route('**/api.php*', async route => {
      if (route.request().method()==='POST') {
        submitted = route.request().postDataJSON();
        return route.fulfill({json:{error:'Test only'}});
      }
      const management = new URL(route.request().url()).searchParams.get('portal') === 'management';
      return route.fulfill({json:management?{token:'test-management',me:null}:data});
    });
    await page.goto(process.env.STORE_URL || 'http://127.0.0.1:8387/market/');
    await page.waitForSelector('.product');
    for(const width of [320,390,768,1024,1440,1920]) {
      await page.setViewportSize({width,height:900});
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Overflow at '+width);
    }
    assert.equal(await page.locator('[data-id=dashboard]').count(),0);
    assert(!((await page.locator('footer').textContent())||'').includes('undefined'));
    assert(await page.evaluate(()=>document.fonts.ready.then(()=>document.fonts.check('700 16px Cairo','قطاف'))));
    await page.fill('#query','لحوم');
    assert.deepEqual(await page.locator('.product h3').allTextContents(),['لحم بقري']);
    await page.fill('#query','');
    await page.click('.hero [data-id=meat]');
    assert.deepEqual(await page.locator('.product h3').allTextContents(),['لحم بقري']);
    await page.click('#filters [data-id=""]');
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.click('#filters [data-id=meat]');
    assert.equal(await page.locator('.product').evaluate(el=>getComputedStyle(el).animationName),'catalog-appear');
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.click('#filters [data-id=""]');
    await page.fill('#query','فراوله');
    assert.equal(await page.locator('.product').count(),1);
    await page.fill('#query','');
    await page.click('#filters button:nth-child(2)');
    assert.equal(await page.locator('.product').count(),1);
    await page.click('.links [data-id=offers]');
    assert.equal(await page.locator('.product').count(),1);
    await page.click('.heartBtn');
    await page.click('.mast > [data-id=likes]');
    await page.click('[data-cmd=add]');
    await page.click('.mast [data-cmd=cart]');
    assert.equal(await page.inputValue('[data-qty]'),'0.5');
    await page.selectOption('#kind','delivery');
    await page.fill('[name=address]','Test');
    await page.fill('[name=buyer]','Test');
    await page.fill('[name=phone]','000000000');
    await page.click('#submit');
    await page.waitForSelector('#cartError:not(:empty)');
    assert.equal(submitted.total,1720);
    assert.deepEqual(submitted.basket,{'1':500});
    await page.keyboard.press('Escape');
    await page.click('[data-cmd=night]');
    assert.equal(await page.getAttribute('html','dir'),'rtl');
    assert.equal(await page.getAttribute('html','lang'),'ar');
    assert.equal(await page.getByText('English',{exact:true}).count(),0);
    await page.click('.utility [data-cmd=contact]');
    await page.waitForSelector('#popup[open]');
    await page.click('#popup textarea');
    assert.equal(await page.locator('#popup[open]').count(),1);
    await page.mouse.click(2,2);
    assert.equal(await page.locator('#popup[open]').count(),0);
    await page.click('.utility [data-cmd=contact]');
    await page.getByRole('button',{name:'إغلاق النافذة'}).click();
    assert.equal(await page.locator('#popup[open]').count(),0);
    await page.click('.mast [data-cmd=cart]');
    await page.waitForSelector('#cartPanel[open]');
    await page.mouse.click(2,2);
    assert.equal(await page.locator('#cartPanel[open]').count(),0);
    assert.equal(await page.locator('.hero').evaluate(el=>getComputedStyle(el).animationName),'none');

    for(const width of [320,390,1366]){
      await page.setViewportSize({width,height:820});
      await page.click('.mast summary');
      const menu=await page.locator('.mast .quick').evaluate(el=>{
        const labels=[...el.querySelectorAll('button span')].slice(0,2);
        const buttons=[...el.querySelectorAll('button')].slice(0,5);
        const r=el.getBoundingClientRect();
        return {fits:r.left>=0&&r.right<=innerWidth,singleLine:labels.every(x=>x.getBoundingClientRect().height<=parseFloat(getComputedStyle(x).lineHeight)+1),
          heights:buttons.map(x=>x.getBoundingClientRect().height),labels:labels.map(x=>x.textContent)};
      });
      assert(menu.fits&&menu.singleLine,'Dropdown layout at '+width);
      assert(menu.heights.every(h=>h===menu.heights[0]),'Dropdown rows have different heights');
      assert.deepEqual(menu.labels,['الأقسام والمنتجات','العروض والتخفيضات']);
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('.mast details[open]').count(),0);
    }
    data.goods=[];
    await page.reload();
    await page.waitForSelector('.hero [data-id=meat]');
    assert.equal(await page.locator('#filters [data-id=meat]').count(),1);
    await page.click('.hero [data-id=meat]');
    await page.waitForSelector('.noResults');
    assert.match(await page.locator('.noResults').textContent(),/لا توجد منتجات متاحة في هذا القسم/);
    data.branches=[];
    await page.reload();
    await page.waitForSelector('.noResults');
    assert.equal(await page.getByText('لوحة التحكم',{exact:true}).count(),0);
    const storefront = process.env.STORE_URL || 'http://127.0.0.1:8387/market/';
    await page.goto(storefront+'?portal=management');
    await page.waitForSelector('.management-signin input[name=email]');
    assert.equal(await page.locator('.management-signin [data-cmd=register]').count(),0);
    assert.equal(await page.locator('.board').count(),0);
    assert.deepEqual(errors,[]);
    console.log('Storefront checks passed');
  } finally {
    await browser.close();
  }
}
run().catch(error=>{console.error(error);process.exitCode=1});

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
      goods:[product,{...product,id:2,name:'حليب',category:'ألبان',discount:0}]};
    let submitted;
    await page.route('**/api.php*', async route => {
      if (route.request().method()==='POST') {
        submitted = route.request().postDataJSON();
        return route.fulfill({json:{error:'Test only'}});
      }
      return route.fulfill({json:data});
    });
    await page.goto(process.env.STORE_URL || 'http://127.0.0.1:8387/market/');
    await page.waitForSelector('.product');
    for(const width of [320,390,768,1024,1440,1920]) {
      await page.setViewportSize({width,height:900});
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Overflow at '+width);
    }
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
    await page.click('[data-cmd=language]');
    await page.click('[data-cmd=night]');
    assert.equal(await page.getAttribute('html','dir'),'ltr');
    await page.click('.mast summary');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.mast details[open]').count(),0);
    data.branches=[]; data.goods=[];
    await page.reload();
    await page.click('.utility [data-id=dashboard]');
    await page.waitForSelector('#popup input[name=email]');
    assert.deepEqual(errors,[]);
    console.log('Storefront checks passed');
  } finally {
    await browser.close();
  }
}
run().catch(error=>{console.error(error);process.exitCode=1});

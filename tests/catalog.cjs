// Integration test. Run against an isolated test installation; it populates the database.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const root=process.env.STORE_URL||'http://127.0.0.1:8387/market/';
const endpoint=root+'api.php?portal=management';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN});
 try{
 const admin=await browser.newContext({serviceWorkers:'block'});
 let response=await admin.request.get(endpoint),d=await response.json();
 const post=async(action,fields={},status=200)=>{
   const r=await admin.request.post(endpoint,{data:{action,branch:d.branch||1,...fields},headers:{'X-CSRF':d.token}});
   const result=await r.json();assert.equal(r.status(),status,JSON.stringify(result));
   if(status===200)d=result;
   return result;
 };
 await post('login',{email:'owner@qitaf.local',password:'SyntheticPass-2026'});
 if(!d.shops.length)await post('shop',{name:'Test Qitaf'});
 if(!d.branches.length)await post('branch',{shop:d.shops[0].id,name:'Test branch',zone:'Test',fee:10,rate:3.6});
 const record={name:'Test apples',category:'Test',unit:'كجم',stock:'5',cost:'6',price:'10',threshold:'5',description:'Test description',barcode:'0006291234567895'};
 assert.match((await post('product',{...record,barcode:''},422)).error,/الباركود/);
 await post('product',record);
 const p=d.goods.find(x=>x.barcode===record.barcode);
 assert(p);assert.equal(p.bulk,p.price);
 assert.match((await post('product',record,422)).error,/مستخدم/);
 assert.match((await post('productImport',{rows:[{row:2,values:{...record,barcode:'1234'}},{row:3,values:record}]},422)).error,/الصف 3/);
 d=await (await admin.request.get(endpoint+'&branch='+d.branch)).json();
 assert(!d.goods.some(x=>x.barcode==='1234'));
 const pixel='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/axcAAAAASUVORK5CYII=';
 await post('productEdit',{...record,id:p.id,description:'Revised description',imageData:pixel});
 const img=await admin.request.get(endpoint+'&productImage='+p.id);
 assert.equal(img.headers()['content-type'],'image/png');
 const dash=await admin.newPage();
 const errors=[];dash.on('pageerror',e=>errors.push(e.message));
 await dash.goto(root+'?portal=management');
 await dash.click('.sidebar-toggle');assert.equal(await dash.locator('#adminSide').isVisible(),false);
 await dash.click('.sidebar-toggle');await dash.click('#adminSide [data-id=goods]');
 await dash.click('[data-cmd=productImport]');
 await dash.setInputFiles('#productSheet',{name:'items.csv',mimeType:'text/csv',buffer:Buffer.from('name,category,barcode,unit,stock,cost,price\nCSV,Test,0009988776655,قطعة,3,1,2\n')});
 await dash.click('form[data-form=productImport] button');
 await dash.waitForSelector('td:text-is("0009988776655")');
 const xlsx=execFileSync('python3',['-c',[
 "from io import BytesIO","import sys,zipfile","z=BytesIO()","f=zipfile.ZipFile(z,'w',zipfile.ZIP_DEFLATED)",
 "f.writestr('[Content_Types].xml','<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\"><Override PartName=\"/xl/workbook.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml\"/><Override PartName=\"/xl/worksheets/sheet1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/></Types>')",
 "f.writestr('xl/workbook.xml','<workbook xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\" xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\"><sheets><sheet name=\"Test\" sheetId=\"1\" r:id=\"rId1\"/></sheets></workbook>')",
 "f.writestr('xl/_rels/workbook.xml.rels','<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\" Target=\"worksheets/sheet1.xml\"/></Relationships>')",
 "headers=['name','category','barcode','unit','stock','cost','price']",
 "cell=lambda col,r,s:'<c r=\"%s%d\" t=\"inlineStr\"><is><t>%s</t></is></c>'%(col,r,s)",
 "h=''.join(cell(c,1,s) for c,s in zip('ABCDEFG',headers))",
 "v=''.join(cell(c,2,s) if c!='C' else '<c r=\"C2\"><v>6.291234567895E+12</v></c>' for c,s in zip('ABCDEFG',['XLSX','Test','','قطعة','3','1','2']))",
 "f.writestr('xl/worksheets/sheet1.xml','<worksheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"><sheetData><row r=\"1\">'+h+'</row><row r=\"2\">'+v+'</row></sheetData></worksheet>')",
 "f.close();sys.stdout.buffer.write(z.getvalue())"].join('\n')]);
 await dash.click('[data-cmd=productImport]');
 await dash.setInputFiles('#productSheet',{name:'items.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:xlsx});
 await dash.click('form[data-form=productImport] button');
 await dash.waitForSelector('td:text-is("6291234567895")');
 await dash.click('[data-cmd=storeHome]');await dash.click('[data-cmd=adminHome]');
 const shopper=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:390,height:800},serviceWorkers:'block'});
 const page=await shopper.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.goto(root);
 await page.locator('[data-shop-product="'+p.id+'"] img').tap();
 await page.selectOption('[name=mode]','amount');
 await page.fill('[name=selection]','13.50');
 assert.match(await page.locator('#pickEstimate').innerText(),/1\.35.*13\.50/);
 await page.click('form[data-form=pickProduct] button');
 await page.click('.mast [data-cmd=cart]');assert.equal(await page.inputValue('[data-qty]'),'1.35');
 assert.deepEqual(errors,[]);
 console.log('Catalog, dashboards, imports, images, barcodes and weight checks passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

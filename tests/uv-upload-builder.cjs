// Opens the real gang sheet builder from the UV DTF Gang Sheet - Upload page for all nine sizes, through the page's own
// Online Builder link, and reads what the builder shows. All writes are blocked, so nothing is saved.
const {chromium}=require('playwright-core'),fs=require('node:fs');
const page='http://127.0.0.1:9292/products/uv-dtf-gang-sheet-upload?country=US',dir='tests/uv-upload-audit';
const sizes=[['0.5','$10.99'],['1','$18.99'],['2','$29.99'],['5','$69.99'],['10','$135.99'],['15','$149.99'],['20','$183.99'],['30','$244.99'],['40','$275.99']];
const queue=sizes.map(([ft,price],i)=>({i,ft,price})),rows=[];
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{await Promise.all([1,2,3].map(async()=>{
    const p=await(await browser.newContext({viewport:{width:1300,height:850}})).newPage();p.setDefaultTimeout(20000);
    await p.route('**/*',r=>r.request().method()==='GET'&&!/google|facebook|tiktok|clarity|web-pixels|\.mp4/.test(r.request().url())?r.continue():r.abort());
    for(let c;c=queue.shift();){let got={},error='';
      for(let n=0;n<2;n++){error='';try{
        await p.goto(page,{waitUntil:'domcontentloaded',timeout:40000});await p.waitForFunction(()=>document.querySelector('[data-gang-builder-link]').href.includes('ft='));
        await p.locator('[data-gang-size-select]').selectOption({index:c.i});await p.locator('[data-gang-size-qty]').fill('2');
        await Promise.all([p.waitForURL(/\/apps\/gang-sheet-builder/,{waitUntil:'domcontentloaded',timeout:40000}),p.locator('[data-gang-builder-link]').click()]);
        await p.waitForFunction(()=>document.querySelectorAll('select').length>=2&&/ft selected/.test(document.body.innerText));await p.waitForTimeout(1200);
        got=await p.evaluate(()=>{const s=[...document.querySelectorAll('select')],t=document.body.innerText.replace(/\s+/g,' ');return {length:s[0].value,options:[...s[0].options].map(o=>o.text.trim()).join(' / '),type:s[1].selectedOptions[0].text,header:(t.match(/\$[\d.,]+ [\d.]+ ft selected/)||[''])[0],line:(t.match(/Images \d+ (.*?Gang Sheet \([\d.]+ ft\))/)||['',''])[1]}});
        if(['0.5','5','40'].includes(c.ft))await p.screenshot({path:dir+'/builder-'+c.ft+'ft.png'});break}catch(e){error=e.message.split('\n')[0].slice(0,160)}}
      const ok=!error&&got.type==='UV DTF'&&got.header===c.price+' '+c.ft+' ft selected'&&got.line==='UV DTF Gang Sheet ('+c.ft+' ft)',lengthOk=got.length===c.ft;
      rows.push({...c,...got,ok,lengthOk,error});if(!ok||!lengthOk)console.log(ok?'BUILDER APP ISSUE':'FAIL',c.ft,JSON.stringify(got),error)}
  }))}finally{await browser.close()}
  rows.sort((a,b)=>a.i-b.i);fs.writeFileSync(dir+'/builder-9.csv','Chosen ft,Page price,Builder length menu,Builder type,Builder header,Builder line,Film price and sheet,Length menu\n'+rows.map(r=>[r.ft,r.price,r.length,r.type,r.header,r.line,r.ok?'PASS':'FAIL',r.lengthOk?'PASS':'FAIL'].join()).join('\n')+'\n');
  const f=rows.filter(r=>!r.ok).length;console.log(rows.length-f,'PASS',f,'FAIL');if(f||rows.length!==9)process.exitCode=1;
})();

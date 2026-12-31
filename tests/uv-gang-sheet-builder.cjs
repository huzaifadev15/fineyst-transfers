// Opens the real gang sheet builder from the product page for every UV DTF size: picks it, clicks the page's own
// button and reads what the builder shows. Needs playwright-core on NODE_PATH, Chrome and the preview on port 9292,
// which forwards /apps/gang-sheet-builder to the store's real builder. All writes are blocked, so nothing is saved.
const {chromium}=require('playwright-core'),fs=require('node:fs');
const page='http://127.0.0.1:9292/products/uv-dtf-gang-sheet-builder?country=US',dir='tests/uv-gang-sheet-audit';
const sizes=[['0.5','$10.99'],['1','$18.99'],['2','$29.99'],['5','$69.99'],['10','$135.99'],['15','$149.99'],['20','$183.99'],['30','$244.99'],['40','$275.99']];
const queue=sizes.map(([ft,price],i)=>({i,j:0,ft,price,film:'UV DTF',type:'UV DTF'})),rows=[];
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{await Promise.all([1,2,3].map(async()=>{
    const p=await(await browser.newContext({viewport:{width:1300,height:850}})).newPage();p.setDefaultTimeout(20000);
    await p.route('**/*',r=>r.request().method()==='GET'&&!/google|facebook|tiktok|clarity|web-pixels|\.mp4/.test(r.request().url())?r.continue():r.abort());
    for(let c;c=queue.shift();){
      let got={},error='';
      for(let attempt=1;attempt<=2;attempt++){error='';try{
        await p.goto(page,{waitUntil:'domcontentloaded',timeout:40000});
        await p.locator('[data-gang-size]').nth(c.i).click();
        await Promise.all([p.waitForURL(/\/apps\/gang-sheet-builder/,{waitUntil:'domcontentloaded',timeout:40000}),p.locator('[data-gang-builder-cta]').click()]);
        await p.waitForFunction(()=>document.querySelectorAll('select').length>=2&&/ft selected/.test(document.body.innerText));
        await p.waitForTimeout(1200);
        got=await p.evaluate(()=>{const s=[...document.querySelectorAll('select')],t=document.body.innerText.replace(/\s+/g,' ');return {length:s[0].value,type:s[1].selectedOptions[0].text,header:(t.match(/\$[\d.,]+ [\d.]+ ft selected/)||[''])[0],line:(t.match(/Images \d+ (.*?Gang Sheet \([\d.]+ ft\))/)||['',''])[1]}});
        if(['0.5','1','40'].includes(c.ft))await p.screenshot({path:dir+'/builder-'+c.ft+'ft.png'});
        break}catch(e){error=e.message.split('\n')[0].slice(0,160)}}
      const lengthOk=got.length===c.ft,ok=!error&&got.type===c.type&&got.header===c.price+' '+c.ft+' ft selected'&&got.line===c.type+' Gang Sheet ('+c.ft+' ft)';
      rows.push({...c,...got,want:c.type,ok,lengthOk,error});if(!ok)console.log('FAIL',c.ft,c.film,JSON.stringify(got),error);
    }}))}finally{await browser.close()}
  rows.sort((a,b)=>a.i-b.i||a.j-b.j);
  fs.writeFileSync(dir+'/builder-9.csv','Chosen ft,Chosen film,Page price,Builder length,Builder type,Builder header,Builder line,Film price and sheet,Size dropdown\n'+rows.map(r=>[r.ft,r.film,r.price,r.length,r.type,r.header,r.line,r.ok?'PASS':'FAIL',r.lengthOk?'PASS':'FAIL'].join(',')).join('\n')+'\n');
  const f=rows.filter(r=>!r.ok).length;rows.filter(r=>!r.lengthOk).forEach(r=>console.log('BUILDER APP ISSUE: size dropdown shows',r.length,'ft for the',r.ft,'ft sheet'));console.log(rows.length-f,'PASS',f,'FAIL of',rows.length);if(f||rows.length!==9)process.exitCode=1;
})();

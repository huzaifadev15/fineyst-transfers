// Opens the real gang sheet builder from the DTF Gang Sheet - Upload page for every size and film: picks both, clicks
// the page's Online Builder link. Pass film numbers 0-4 to run part of the set; and reads what the builder shows. Needs playwright-core on NODE_PATH, Chrome and the preview on port 9292,
// which forwards /apps/gang-sheet-builder to the store's real builder. All writes are blocked, so nothing is saved.
const {chromium}=require('playwright-core'),fs=require('node:fs');
const page='http://127.0.0.1:9292/products/premium-dtf-gang-sheets?country=US',dir='tests/premium-gang-sheet-audit',part=process.argv.slice(2).map(Number);
const sizes=[[1,'$16.99'],[2,'$19.99'],[5,'$49.99'],[7,'$69.99'],[10,'$89.99'],[15,'$109.99'],[20,'$129.99'],[30,'$179.99'],[40,'$210.99']];
const films=[['RGB + CMYK','DTF'],['Glitter','Glitter'],['Glow in the Dark','Glow in the Dark'],['Gold Foil','Gold Foil'],['Silver Foil','Silver Foil']];
const queue=sizes.flatMap(([ft,price],i)=>films.map(([film,type],j)=>({i,j,ft,price,film,type}))).filter(c=>!part.length||part.includes(c.j)),total=queue.length,rows=[];
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{await Promise.all([1,2,3].map(async()=>{
    const p=await(await browser.newContext({viewport:{width:1300,height:850}})).newPage();p.setDefaultTimeout(20000);
    await p.route('**/*',r=>r.request().method()==='GET'&&!/google|facebook|tiktok|clarity|web-pixels|\.mp4/.test(r.request().url())?r.continue():r.abort());
    for(let c;c=queue.shift();){
      let got={},error='';
      for(let attempt=1;attempt<=2;attempt++){error='';try{
        await p.goto(page,{waitUntil:'domcontentloaded',timeout:40000});
        await p.waitForFunction(()=>document.querySelector('[data-gang-builder-link]').href.includes('ft='));await p.locator('[data-gang-size-select]').selectOption({index:c.i});await p.locator('[data-gang-size-qty]').fill('2');await p.locator('[data-gang-film]').nth(c.j).click();
        await Promise.all([p.waitForURL(/\/apps\/gang-sheet-builder/,{waitUntil:'domcontentloaded',timeout:40000}),p.locator('[data-gang-builder-link]').click()]);
        await p.waitForFunction(()=>document.querySelectorAll('select').length>=2&&/ft selected/.test(document.body.innerText));
        await p.waitForTimeout(1200);
        got=await p.evaluate(()=>{const s=[...document.querySelectorAll('select')],t=document.body.innerText.replace(/\s+/g,' ');return {length:s[0].value,type:s[1].selectedOptions[0].text,header:(t.match(/\$[\d.,]+ [\d.]+ ft selected/)||[''])[0],numbers:[...document.querySelectorAll('input[type=number],[inputmode=numeric]')].map(e=>e.value).join('/'),line:(t.match(/Images \d+ (.*?Gang Sheet \([\d.]+ ft\))/)||['',''])[1]}});
        if([['10','Gold Foil'],['40','Glitter'],['1','DTF']].some(x=>x[0]===got.length&&x[1]===got.type))await p.screenshot({path:dir+'/builder-'+got.length+'ft-'+got.type.toLowerCase().replace(/ /g,'-')+'.png'});
        break}catch(e){error=e.message.split('\n')[0].slice(0,160)}}
      const ok=!error&&got.length===String(c.ft)&&got.type===c.type&&got.header===c.price+' '+c.ft+' ft selected'&&got.line===c.type+' Gang Sheet ('+c.ft+' ft)';if(c.i===2)console.log('number fields',c.film,got.numbers);
      rows.push({...c,...got,want:c.type,ok,error});if(!ok)console.log('FAIL',c.ft,c.film,JSON.stringify(got),error);
    }}))}finally{await browser.close()}
  rows.sort((a,b)=>a.i-b.i||a.j-b.j);
  fs.writeFileSync(dir+'/builder-45'+(part.length?'-film'+part.join(''):'')+'.csv','Chosen ft,Chosen film,Page price,Builder length,Builder type,Builder header,Builder line,Result\n'+rows.map(r=>[r.ft,r.film,r.price,r.length,r.type,r.header,r.line,r.ok?'PASS':'FAIL'].join(',')).join('\n')+'\n');
  const f=rows.filter(r=>!r.ok).length;console.log(rows.length-f,'PASS',f,'FAIL of',rows.length);if(f||rows.length!==total)process.exitCode=1;
})();

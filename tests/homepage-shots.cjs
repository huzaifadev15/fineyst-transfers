// Homepage screenshots. node tests/homepage-shots.cjs before|after [widths...]. Read-only: every write and tracker is blocked.
const {chromium}=require('playwright-core'),fs=require('node:fs');
const tag=process.argv[2],widths=process.argv.slice(3).map(Number),dir='tests/homepage-audit/'+tag;
fs.mkdirSync(dir,{recursive:true});
(async()=>{const b=await chromium.launch({channel:'chrome'});
  for(const w of widths.length?widths:[1440,768,430,390,375,320]){const phone=w<=430,c=await b.newContext({viewport:{width:w,height:phone?844:w===768?1024:900},isMobile:phone,hasTouch:w<=768,deviceScaleFactor:1,reducedMotion:'reduce'}),p=await c.newPage();
    await c.route('**/*',r=>r.request().method()!=='GET'||/google|facebook|tiktok|clarity|web-pixels|monorail/.test(r.request().url())?r.abort():r.continue());
    await p.goto('http://127.0.0.1:9292/?country=US',{waitUntil:'domcontentloaded',timeout:60000});await p.waitForTimeout(1500);
    await p.screenshot({path:dir+'/hero-'+w+'.png'});
    await p.evaluate(async()=>{document.documentElement.style.scrollBehavior='auto';for(let y=0;y<document.body.scrollHeight;y+=500){scrollTo(0,y);await new Promise(r=>setTimeout(r,140))}scrollTo(0,0)});await p.waitForTimeout(700);
    await p.screenshot({path:dir+'/full-'+w+'.png',fullPage:true});
    console.log(w,await p.evaluate(()=>[document.body.scrollHeight,document.documentElement.scrollWidth-innerWidth].join(' ')));await c.close()}
  await b.close()})();

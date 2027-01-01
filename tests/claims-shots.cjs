// Before/after screenshots for the order card images and the claim clean-up. Read-only: writes and trackers are blocked.
// node tests/claims-shots.cjs before|after [page names...]
const {chromium}=require('playwright-core'),fs=require('node:fs');
const tag=process.argv[2],only=process.argv.slice(3),dir='tests/claims-audit/'+tag,B='http://127.0.0.1:9292';fs.mkdirSync(dir,{recursive:true});
const PAGES={cards:['/','.product-options',[1440,1280,768,430,390,375,360,320]],dtf:['/products/dtf-transfers','.pdp-info',[1440,768,390]],'dtf-reviews':['/products/dtf-transfers','.pdp-reviews',[1440,768,390]],puff:['/products/puff-transfers','.pdp-info',[1440,768,390]],'puff-reviews':['/products/puff-transfers','.pdp-reviews',[1440,768,390]],faqs:['/pages/faqs','main',[1440,768,390]],about:['/pages/about-us','main',[1440,768,390]],samples:['/pages/free-samples','main',[1440,768,390]],blank:['/products/ultraclub-uc500','',[1440,390]]};
(async()=>{const b=await chromium.launch({channel:'chrome'});
  for(const [n,[u,sel,ws]] of Object.entries(PAGES)){if(only.length&&!only.includes(n))continue;
    for(const w of ws){const phone=w<=430,c=await b.newContext({viewport:{width:w,height:phone?844:900},isMobile:phone,hasTouch:phone,reducedMotion:'reduce'}),p=await c.newPage();
      await c.route('**/*',r=>r.request().method()!=='GET'||/google|facebook|tiktok|clarity|web-pixels|monorail|\.mp4/.test(r.request().url())?r.abort():r.continue());
      try{await p.goto(B+u+'?country=US',{waitUntil:'domcontentloaded',timeout:45000});await p.waitForTimeout(900);
        await p.addStyleTag({content:'.site-header{visibility:hidden!important}html{scroll-behavior:auto!important}'});
        if(sel==='main')await p.evaluate(()=>document.querySelectorAll('main details').forEach(d=>d.open=true));
        const l=p.locator(sel||'body').first();if(sel){await l.scrollIntoViewIfNeeded();await p.evaluate(async s=>{const e=document.querySelector(s),t=e.getBoundingClientRect().top+scrollY;for(let y=t;y<t+e.offsetHeight;y+=600){scrollTo(0,y);await new Promise(r=>setTimeout(r,90))}},sel);await p.waitForTimeout(500);await l.screenshot({path:`${dir}/${n}-${w}.png`})}
        else await p.screenshot({path:`${dir}/${n}-${w}.png`})}catch(e){console.log('ERR',n,w,e.message.split('\n')[0])}
      await c.close()}console.log(n)}
  await b.close()})();

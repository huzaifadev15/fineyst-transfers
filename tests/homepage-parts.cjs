// Homepage part screenshots: header menus, sections, four calculator modes. node tests/homepage-parts.cjs before|after [widths...]. Read-only.
const {chromium}=require('playwright-core'),fs=require('node:fs');
const tag=process.argv[2],widths=process.argv.slice(3).map(Number),dir='tests/homepage-audit/'+tag;
fs.mkdirSync(dir,{recursive:true});
(async()=>{const b=await chromium.launch({channel:'chrome'});
  for(const w of widths.length?widths:[1440,390]){const phone=w<=430,c=await b.newContext({viewport:{width:w,height:phone?844:900},isMobile:phone,hasTouch:phone,reducedMotion:'reduce'}),p=await c.newPage();
    await c.route('**/*',r=>r.request().method()!=='GET'||/google|facebook|tiktok|clarity|web-pixels|monorail/.test(r.request().url())?r.abort():r.continue());
    await p.goto('http://127.0.0.1:9292/?country=US',{waitUntil:'domcontentloaded',timeout:60000});await p.waitForTimeout(1500);
    if(phone){await p.click('#mobileMenuOpen,#mobileMenuBtn,.hamburger,[aria-label="Open menu"]');await p.waitForTimeout(600);await p.screenshot({path:`${dir}/nav-${w}.png`});
      const t=p.locator('.mobile-submenu-toggle').first();if(await t.count()){await t.click();await p.waitForTimeout(300);await p.screenshot({path:`${dir}/nav-sub-${w}.png`})}
      await p.click('#mobileMenuClose');await p.waitForTimeout(400)}
    else{for(let i=0;i<3;i++){await p.locator('.desktop-nav .nav-link').nth(i).hover();await p.waitForTimeout(500);await p.screenshot({path:`${dir}/mega${i+1}-${w}.png`})}await p.mouse.move(5,800)}
    await p.evaluate(async()=>{document.documentElement.style.scrollBehavior='auto';for(let y=0;y<document.body.scrollHeight;y+=600){scrollTo(0,y);await new Promise(r=>setTimeout(r,120))}});
    await p.addStyleTag({content:'.site-header{visibility:hidden!important}'});
    const shot=async(sel,n)=>{const l=p.locator(sel).first();if(await l.count()&&await l.isVisible()){await l.scrollIntoViewIfNeeded();await p.waitForTimeout(250);await l.screenshot({path:`${dir}/${n}-${w}.png`})}else console.log('absent',n)};
    for(const k of ['dtf','uv','gang','uvgang']){await p.click(`.fx-tab[data-k=${k}]`);await p.waitForTimeout(/gang/.test(k)?2500:300);await shot('.fx-wrap','calc-'+k)}
    await shot('.product-options','products');await shot('.faq-section','faq');await shot('footer.ft','footer');
    console.log(w,'ok');await c.close()}
  await b.close()})();

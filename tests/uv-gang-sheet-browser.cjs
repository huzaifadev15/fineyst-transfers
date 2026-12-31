// UV DTF Gang Sheet Builder product page audit. Needs playwright-core on NODE_PATH, Chrome, and the Shopify CLI
// preview on 127.0.0.1:9292. Pass group names to run a subset. Only GET requests are allowed, and the external
// builder is never opened: its navigation is captured and stopped. A full run writes browser.json.
const {chromium}=require('playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict');
const base='http://127.0.0.1:9292',path='/products/uv-dtf-gang-sheet-builder',url=base+path+'?country=US',dir='tests/uv-gang-sheet-audit';
const only=process.argv.slice(2),results=[],errors=new Set(),network=new Set(),cache=new Map();
// label, ft, price, compare-at, discount
const sizes=[['6 Inches','0.5','$10.99','',''],['1 Foot','1','$18.99','$22.08','14'],['2 Feet','2','$29.99','$44.10','32'],['5 Feet','5','$69.99','$109.36','36'],['10 Feet','10','$135.99','$219.34','38'],['15 Feet','15','$149.99','$288.44','48'],['20 Feet','20','$183.99','$438.07','58'],['30 Feet','30','$244.99','$662.14','63'],['40 Feet','40','$275.99','$766.64','64']];
const tracker=/google|facebook|tiktok|clarity|shop\.app|web-pixels|\/wpm\/|monorail|otlp|\.mp4$/;

async function session(browser,group,width=1440){
  const ctx=await browser.newContext({viewport:{width,height:width>800?960:844},hasTouch:true});ctx.group=group;
  const p=await ctx.newPage(),s={p,nav:[]};p.setDefaultTimeout(9000);
  p.on('pageerror',e=>errors.add((e.stack||e.message).split('\n').slice(0,3).join(' | ').replace(/\?[^ )]+/g,'')));
  p.on('console',m=>{if(m.type()==='error')errors.add(m.text().split('?')[0].slice(0,160))});
  p.on('response',r=>{if(r.status()>=400)network.add(r.status()+' '+r.url().split('?')[0])});
  await ctx.route('**/*',async r=>{
    const q=r.request(),u=new URL(q.url());
    if(u.pathname==='/apps/gang-sheet-builder'){s.nav.push(q.url());return r.fulfill({status:204,body:''})}
    if(q.method()!=='GET'&&q.method()!=='HEAD'||tracker.test(q.url().split('?')[0]))return r.abort('blockedbyclient');
    if(!/\/cdn\//.test(u.pathname)||!/\.(js|css|webp|png|jpe?g|svg|woff2?)$/i.test(u.pathname))return r.continue();
    if(!cache.has(q.url()))cache.set(q.url(),r.fetch().then(async x=>({status:x.status(),headers:x.headers(),body:await x.body()})));
    try{return await r.fulfill(await cache.get(q.url()))}catch{cache.delete(q.url());return r.abort().catch(()=>{})}
  });
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:60000});assert.equal(await p.evaluate(()=>Shopify.country),'US');await p.waitForLoadState('load',{timeout:30000}).catch(()=>{});
  s.get=q=>p.locator(q).first();s.text=async q=>(await s.get(q).textContent()).replace(/\s+/g,' ').trim();
  s.center=async l=>{await l.evaluate(e=>{document.documentElement.style.scrollBehavior='auto';e.scrollIntoView({block:'center',inline:'nearest'})});await p.waitForTimeout(300)};
  s.tap=async l=>{await s.center(l);await l.tap()};
  s.overflow=async()=>{const x=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert(x<=1,'Overflow '+x)};
  s.test=async(name,fn)=>{try{const d=await fn();results.push({group,test:name,status:'PASS',detail:typeof d==='string'?d:''});console.log('PASS',group,name)}
    catch(e){results.push({group,test:name,status:'FAIL',detail:String(e.message).slice(0,300)});console.log('FAIL',group,name,String(e.message).slice(0,400))}};
  s.shot=async(q,name)=>{await s.get(q).evaluate(e=>{document.documentElement.style.scrollBehavior='auto';scrollTo(0,e.getBoundingClientRect().top+scrollY-190)});await p.waitForTimeout(700);await p.screenshot({path:dir+'/'+name+'.png'})};
  return s;
}
const visibleText=()=>{const m=document.querySelector('main').cloneNode(true);m.querySelectorAll('script,style,svg').forEach(e=>e.remove());return m.textContent.replace(/[ \t]+/g,' ')};
const groups={
  async selection(b){
    const s=await session(b,'selection'),{p,test}=s,before=JSON.parse(fs.readFileSync(dir+'/builder-urls.before.json','utf8'));
    const state=()=>p.evaluate(()=>{const t=k=>{const e=document.querySelector('[data-gang-summary-'+k+']');return e.getClientRects().length?e.textContent.trim():''},a=[...document.querySelectorAll('[data-gang-size][aria-pressed="true"]')];return {n:a.length,active:document.querySelectorAll('[data-gang-size].is-active').length,button:a[0].querySelector('.gang-size-price').textContent.trim(),size:t('size'),price:t('price'),compare:t('compare'),off:t('off'),href:document.querySelector('[data-gang-builder-cta]').getAttribute('href')}});
    const check=(r,i)=>{const [label,ft,price,compare,off]=sizes[i],u=new URL(r.href);assert.deepEqual([r.n,r.active,r.button,r.size,r.price,r.compare,r.off],[1,1,price,label,price,compare,off&&off+'% off']);assert.equal(r.href,before[i].href,'builder link changed');assert.deepEqual([u.pathname,u.searchParams.get('film'),u.searchParams.get('ft'),u.searchParams.get('price')],['/apps/gang-sheet-builder','uv-dtf',ft,price]);assert.equal(JSON.parse(u.searchParams.get('sizes')).length,9)};
    await test('6 inches is preselected with ft=0.5, $10.99 and film=uv-dtf in the link',async()=>{assert.equal(before.length,9);check(await state(),0)});
    await test('Nine sizes by mouse: summary, price, compare-at, discount; link identical to before',async()=>{const z=p.locator('[data-gang-size]');assert.equal(await z.count(),9);for(const i of [8,7,6,5,4,3,2,1,0]){await z.nth(i).click();check(await state(),i)}});
    await test('Nine sizes by keyboard, with visible focus',async()=>{await p.locator('[data-gang-size]').first().focus();for(let i=0;i<9;i++){await p.keyboard.press(i%2?'Space':'Enter');check(await state(),i);const f=await p.evaluate(()=>{const c=getComputedStyle(document.activeElement);return c.outlineStyle!=='none'&&parseFloat(c.outlineWidth)>0||c.boxShadow!=='none'});assert(f,'focus ring '+i);if(i<8)await p.keyboard.press('Tab')}await p.keyboard.press('Tab');assert(await p.evaluate(()=>document.activeElement.matches('[data-gang-builder-cta]')),'builder button follows the sizes')});
    await test('Builder button sends the 6 inch link',async()=>{await p.locator('[data-gang-size]').first().click();await s.get('[data-gang-builder-cta]').focus();await p.keyboard.press('Enter');await p.waitForTimeout(600);assert.deepEqual(s.nav,[before[0].href])});
    await test('Price calculator links preselect a sheet and quantity',async()=>{for(const [inch,i] of [[6,0],[120,4]]){await p.goto(url+'&lengthIn='+inch+'&qty=3',{waitUntil:'domcontentloaded',timeout:60000});const r=await state();assert.equal(r.size,sizes[i][0]);const u=new URL(r.href);assert.deepEqual([u.searchParams.get('qty'),u.searchParams.get('ft'),u.searchParams.get('film')],['3',sizes[i][1],'uv-dtf'])}});
  },
  async content(b){
    const s=await session(b,'content'),{p,test}=s,all=await p.evaluate(visibleText);
    await test('No apparel DTF, durability, rating, review or cashback claims',async()=>{
      for(const x of [/heat.?press at|300-320|°F|13 seconds|\biron(ing)? on/i,/cotton|polyester|denim|canvas|nylon|\bblends\b/i,/wash durability|100\+|scratch.?(resist|proof)|waterproof|dishwasher|outdoor/i,/9-color|CMYK|RGBO|ULTRA|16\.7/i,/t-shirt|hoodie|left-chest|tea towel|team apparel/i,/cashback|rewards|\$2\.00/i,/1,?582|22,?860|verified (buyer|user)|customer reviews|customers say|★/i,/pressing (instructions|guide)/i,/15, 50, 100|per square inch, so/i,/fastest delivery|order in/i,/free shipping/i,/any (fabric|garment)|press on anything/i,/liquid error/i])assert(!x.test(all),x+' '+(all.match(x)||[''])[0]);
      assert.equal(await p.locator('.gang-rewards,.pdp-meta-rating,.pdp-reviews,.pdp-ugc,.pdp-nextgen,.pdp-qa-verified').count(),0);
    });
    await test('Description, application steps and prices are the approved UV content',async()=>{
      for(const x of ['multiple designs on one 22-inch-wide sheet','glass, metal and suitable plastics','No heat press required','Clean and dry the surface.','Carefully remove the backing.','Position the design.','Apply firm, even pressure.','Slowly peel away the carrier film.'])assert(all.includes(x),x);
      const row=l=>p.locator('.pdp-acc-item').filter({has:p.locator('.pdp-acc-label',{hasText:l})});
      assert.deepEqual(await row('Sheet Pricing').locator('li').allTextContents(),sizes.map(z=>'22 x '+(+z[1]*12)+' in: '+z[2]));assert.equal(await row('Application Instructions').locator('ol li').count(),5);assert.equal(await p.locator('.uv-apply li').count()||await p.locator('#how-to-apply-uv-dtf li').count(),5);
    });
    await test('Shipping copy; 24 hours only for gang sheets on the whole page',async()=>{
      assert(all.includes('Eligible gang sheets are printed and shipped within 24 hours. Shipping rates are calculated at checkout. Free local delivery is available on eligible orders of $75 or more within 10 miles'));
      assert(all.includes('change-of-mind returns may be limited once production begins'));assert(!/cannot accept returns/i.test(all));
      const l=await p.evaluate(()=>{const c=document.body.cloneNode(true);c.querySelectorAll('script,style,noscript').forEach(e=>e.remove());return c.textContent.split('\n').map(x=>x.trim()).filter(x=>/24.?h(ou)?r/i.test(x))});assert(l.length>=2);assert.deepEqual(l.filter(x=>!/gang sheet/i.test(x)),[]);assert(!/24/.test(await s.text('.pdp-upsell-head')));
    });
    await test('Eight accordions open and close by mouse and keyboard',async()=>{
      const n=p.locator('.pdp-acc-btn'),t=p.locator('.pdp-acc-toggle');assert.equal(await n.count(),8);const h=i=>p.locator('.pdp-acc-panel').nth(i).evaluate(e=>e.getBoundingClientRect().height);
      for(let i=0;i<8;i++){const shut=await h(i);await n.nth(i).click();await p.waitForTimeout(380);assert(await h(i)>shut+15,'open '+i);await t.nth(i).focus();assert(await t.nth(i).evaluate(e=>e===document.activeElement),'focus '+i);await p.keyboard.press('Space');await p.waitForTimeout(380);assert(await h(i)<=shut+1,'close '+i)}
      await n.nth(0).click();await n.nth(5).click();await p.waitForTimeout(400);await s.shot('.pdp-details','details-1440');
    });
    await test('Gallery: UV images only, alt text, size, loading, thumbnails, arrows, keyboard',async()=>{
      const g=await p.locator('[data-gallery-slide] img').evaluateAll(a=>a.map(i=>({alt:i.alt,src:decodeURIComponent(i.src.split('/').pop().split('?')[0]),ratio:i.getAttribute('width')/i.getAttribute('height'),loading:i.loading})));
      assert.deepEqual(g.map(x=>x.src),['uv img.jpg','uv img 2.webp','uv-dtf-transfers.webp','uv img4.webp']);assert.equal(new Set(g.map(x=>x.alt)).size,4);assert(g.every(x=>/tumbler|bottles|mug/i.test(x.alt)&&!/shirt|gang sheet builder/i.test(x.alt)),JSON.stringify(g));assert.deepEqual(g.map(x=>x.loading),['eager','eager','lazy','lazy']);
      const active=()=>p.locator('[data-gallery-slide]').evaluateAll(a=>a.map((e,i)=>e.getClientRects().length?i:-1).filter(i=>i>=0).join()),box=()=>s.get('[data-gallery-main]').evaluate(e=>{const r=e.getBoundingClientRect();return r.width+'x'+r.height});await p.evaluate(()=>scrollTo(0,0));const b0=await box();
      for(let i=0;i<4;i++){await p.locator('[data-gallery-thumb]').nth(i).click();assert.equal(await active(),String(i));await p.waitForTimeout(200);const r=await p.locator('[data-gallery-slide] img').nth(i).evaluate(async e=>{await e.decode();return {n:e.naturalWidth/e.naturalHeight,w:e.naturalWidth,fit:getComputedStyle(e).objectFit}});assert(Math.abs(r.n-g[i].ratio)<.02,'ratio '+JSON.stringify([r,g[i]]));assert.equal(r.fit,'contain');assert(r.w>=360);assert.equal(await box(),b0,'gallery resized')}
      const next=s.get('.gallery-arrow--next'),prev=s.get('.gallery-arrow--prev');await next.click();assert.equal(await active(),'0');await prev.click();assert.equal(await active(),'3');await next.focus();await p.keyboard.press('Enter');assert.equal(await active(),'0');await prev.focus();await p.keyboard.press('Space');assert.equal(await active(),'3');await p.locator('[data-gallery-thumb]').nth(1).focus();await p.keyboard.press('Enter');assert.equal(await active(),'1');return g.map(x=>x.src+': '+x.alt).join(' | ');
    });
    await test('Application button goes to the UV steps on this page',async()=>{const l=p.locator('a[href="#how-to-apply-uv-dtf"]').last();await s.center(l);await l.click();await p.waitForTimeout(900);const y=await s.get('#how-to-apply-uv-dtf').evaluate(e=>e.getBoundingClientRect().top);assert(y>=0&&y<400,'steps at '+y)});
    await test('Structured data has no rating',async()=>{const d=(await p.locator('script[type="application/ld+json"]').allTextContents()).map(x=>JSON.parse(x)).filter(x=>x['@type']==='Product');assert.equal(d.length,1);assert(!d[0].aggregateRating&&!d[0].review)});
    await test('Layout shift while loading',async()=>{await p.addInitScript(()=>{window.__cls=0;new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__cls+=e.value}).observe({type:'layout-shift',buffered:true})});await p.goto(url,{waitUntil:'load',timeout:60000}).catch(()=>{});await p.waitForTimeout(1500);const v=await p.evaluate(()=>window.__cls);assert(v<.1,'CLS '+v);return 'CLS '+v.toFixed(3)});
  },
  async recommendations(b){
    const s=await session(b,'recommendations'),{p,test}=s;
    await test('Recommendations: heading, 12 products, images, titles, prices, links, arrows',async()=>{
      assert.equal(await s.text('.pdp-upsell-title'),'Complete your order with hard goods');assert.equal(await s.text('.pdp-upsell-sub'),'No Minimums | Explore Our Hard Goods');
      const c=await p.locator('.pdp-upsell-card').evaluateAll(a=>a.map(e=>({href:e.getAttribute('href').split('?')[0],title:e.querySelector('.pdp-upsell-name').textContent.trim(),price:e.querySelector('.pdp-upsell-price').textContent.trim(),img:e.querySelector('img').src,alt:e.querySelector('img').alt})));assert.equal(c.length,12);
      const bad=[];for(let i=0;i<12;i+=4)await Promise.all(c.slice(i,i+4).map(async x=>{const page=await p.context().request.get(base+x.href+'?country=US'),j=await(await p.context().request.get(base+x.href+'.js?country=US')).json(),im=await p.context().request.get(x.img);
        if(!page.ok()||!im.ok()||j.title!==x.title||x.alt!==x.title||'$'+(j.price_min/100).toFixed(2)!==x.price)bad.push({...x,status:page.status(),image:im.status(),min:j.price_min,real:j.title})}));assert.deepEqual(bad,[]);
      await s.center(s.get('.pdp-upsell'));const left=()=>s.get('[data-upsell-track]').evaluate(e=>e.scrollLeft);assert(!await s.get('[data-upsell-prev]').isVisible(),'previous arrow at start');
      await s.get('[data-upsell-next]').click();await p.waitForTimeout(800);const x=await left();assert(x>0);for(let i=0;i<8&&await s.get('[data-upsell-next]').isVisible();i++){await s.get('[data-upsell-next]').click();await p.waitForTimeout(650)}
      assert(!await s.get('[data-upsell-next]').isVisible(),'next at end');for(let i=0;i<9&&await s.get('[data-upsell-prev]').isVisible();i++){await s.get('[data-upsell-prev]').click();await p.waitForTimeout(650)}assert(await left()<2);
      const boxes=await p.locator('.pdp-upsell-img').evaluateAll(a=>new Set(a.map(i=>{const b=i.getBoundingClientRect();return Math.round(b.width)+'x'+Math.round(b.height)+getComputedStyle(i).objectFit})).size);assert.equal(boxes,1,'uneven image boxes');await s.shot('.pdp-upsell','recommendations-1440');return c.map(x=>x.title+' '+x.price).join(' | ');
    });
    await test('No broken images or product section links',async()=>{
      await p.evaluate(async()=>{for(let y=0;y<document.body.scrollHeight;y+=700){scrollTo(0,y);await new Promise(r=>setTimeout(r,90))}});await p.waitForTimeout(1200);
      const d=await p.evaluate(o=>({img:[...new Set([...document.images].filter(i=>i.getAttribute('src')&&(!i.complete||!i.naturalWidth)).map(i=>i.currentSrc||i.src))],n:document.images.length,links:[...new Set([...document.querySelectorAll('main a[href]')].map(a=>a.href).filter(h=>h.startsWith(o)&&!h.includes('/apps/')).map(h=>h.split('#')[0]))],hash:[...document.querySelectorAll('main a[href^="#"]')].map(a=>a.getAttribute('href').slice(1)).filter(i=>i&&!document.getElementById(i))}),base);
      assert.deepEqual(d.hash,[]);const bad=[],q=[...d.img,...d.links];await Promise.all([1,2,3,4].map(async()=>{for(let l;l=q.pop();){const r=await p.context().request.get(l);if(!r.ok())bad.push(r.status()+' '+l)}}));assert.deepEqual(bad,[]);return d.n+' images, '+d.links.length+' links';
    });
    await test('Related products: four cards, working links, no repeat of this product',async()=>{const c=await p.locator('.pdp-related a[href*="/products/"]').evaluateAll(a=>[...new Set(a.map(e=>new URL(e.href).pathname))]);assert.deepEqual(c,['/products/uv-dtf-perma-stickers','/products/uv-dtf-gang-sheet-upload','/products/build-your-own-gang-sheet','/products/dtf-transfers']);await s.shot('.pdp-related','related-1440')});
    await s.shot('.gang-builder-btn','cta-1440');await s.shot('#how-to-apply-uv-dtf','application-1440');await s.shot('.pdp-qa','qa-1440');
  },
};
const shots=[768,390];
const responsive=list=>async b=>{for(const w of list){
  const s=await session(b,'responsive',w),{p,test}=s;
  await test('Layout, fonts, sizes, builder button '+w,async()=>{
    await s.overflow();await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(400);if([1440,...shots].includes(w))await p.screenshot({path:dir+'/product-'+w+'.png'});
    const f=await p.evaluate(()=>{const q=x=>{const e=document.querySelector(x),c=getComputedStyle(e);return {font:c.fontFamily.split(',')[0].replace(/["']/g,''),px:parseFloat(c.fontSize)}};return {body:q('.pdp-details-body'),label:q('.gang-size-label'),h1:q('.pdp-title-row h1'),cta:q('.gang-builder-btn'),loaded:[...document.fonts].filter(x=>x.status==='loaded').map(x=>x.family.replace(/["']/g,''))}});
    for(const k of ['body','label','h1','cta']){assert(f.loaded.includes(f[k].font),k+' font '+f[k].font+' not loaded');assert(f[k].px>=11,k+' '+f[k].px)}
    for(const i of [8,4,0])await s.tap(p.locator('[data-gang-size]').nth(i));assert.deepEqual([await s.text('[data-gang-summary-size]'),await s.text('[data-gang-summary-price]')],['6 Inches','$10.99']);
    const cut=await p.locator('[data-gang-size],.gang-selection-summary,.gang-builder-btn,.pdp-strip-item,.pdp-features li').evaluateAll(a=>a.filter(e=>{const r=e.getBoundingClientRect();return r.left<0||r.right>innerWidth+1||e.scrollWidth>e.clientWidth+2}).map(e=>e.textContent.trim()));assert.deepEqual(cut,[]);
    const boxes=await p.locator('[data-gang-size]').evaluateAll(a=>({h:new Set(a.map(e=>Math.round(e.getBoundingClientRect().height))).size,small:a.filter(e=>e.getBoundingClientRect().height<44).length}));assert.equal(boxes.small,0,'size button under 44px');assert.equal(boxes.h,1,'uneven size buttons');
    const gap=await p.evaluate(()=>document.querySelector('.bnpl').getBoundingClientRect().top-document.querySelector('.gang-builder-btn').getBoundingClientRect().bottom);assert(gap>=0&&gap<60,'rewards gap '+gap);
    await s.tap(s.get('[data-gang-builder-cta]'));await p.waitForTimeout(500);assert.equal(s.nav.length,1);const u=new URL(s.nav[0]).searchParams;assert.deepEqual([u.get('ft'),u.get('price'),u.get('film')],['0.5','$10.99','uv-dtf']);if(shots.includes(w))await s.shot('[data-gang-sizes]','selector-'+w);return f.body.font+', body '+f.body.px+'px, title '+f.h1.px+'px';
  });
  await test('Gallery, accordions, carousels by touch '+w,async()=>{
    const on=i=>p.locator('[data-gallery-slide]').nth(i).evaluate(e=>e.classList.contains('is-active'));await s.tap(p.locator('[data-gallery-thumb]').nth(2));assert(await on(2));await s.tap(s.get('.gallery-arrow--next'));assert(await on(3));await s.tap(s.get('.gallery-arrow--prev'));assert(await on(2));
    for(let i=0;i<8;i++){await s.tap(p.locator('.pdp-acc-btn').nth(i));await p.waitForTimeout(300);assert(await p.locator('.pdp-acc-panel').nth(i).evaluate(e=>e.getBoundingClientRect().height>20),'row '+i)}await s.overflow();
    const cdp=await p.context().newCDPSession(p),swipe=async t=>{await s.center(t);const box=await t.boundingBox(),y=box.y+80;let x=box.x+box.width*.75;const touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts});await touch('touchStart',[{x,y}]);for(let i=0;i<12;i++){x-=box.width*.04;await touch('touchMove',[{x,y}]);await p.waitForTimeout(16)}await touch('touchEnd',[]);await p.waitForTimeout(600);return t.evaluate(e=>e.scrollLeft)};
    assert(await swipe(s.get('[data-upsell-track]'))>20,'hard goods swipe');
    const rel=await p.evaluateHandle(()=>[document.querySelector('.pdp-related'),...document.querySelectorAll('.pdp-related *')].find(e=>e.scrollWidth>e.clientWidth+20&&/auto|scroll/.test(getComputedStyle(e).overflowX))||null);
    const e=rel.asElement();if(e){await e.evaluate(x=>x.setAttribute('data-test-track',''));assert(await swipe(s.get('[data-test-track]'))>20,'related swipe')}else assert.deepEqual(await p.locator('.pdp-related a').evaluateAll(a=>a.filter(x=>x.getBoundingClientRect().right>innerWidth+1).length),0,'related cards cut off');
    const img=await p.locator('main img:visible').evaluateAll(a=>a.filter(i=>{const r=i.getBoundingClientRect();return r.width>innerWidth+1}).map(i=>i.src));assert.deepEqual(img,[]);await s.overflow();
    if(shots.includes(w)){await s.shot('.pdp-details','details-'+w);await s.shot('.pdp-upsell','recommendations-'+w);await s.shot('#how-to-apply-uv-dtf','application-'+w);await s.shot('.gang-builder-btn','cta-'+w)}return e?'related cards scroll':'related cards all fit';
  });
  await p.context().close();
}};
groups.responsiveA=responsive([1440,768,320]);groups.responsiveB=responsive([1366,1024,390]);groups.responsiveC=responsive([1280,430,375,360]);
(async()=>{
  const browser=await chromium.launch({channel:'chrome'}),queue=Object.keys(groups).filter(n=>!only.length||only.includes(n));
  try{await Promise.all([1,2,3].map(async()=>{for(let n;n=queue.shift();){const t=Date.now();
    try{await groups[n](browser)}catch(e){results.push({group:n,test:'Group completed',status:'FAIL',detail:e.message.slice(0,300)});console.log('FAIL',n,e.message.slice(0,400))}
    for(const c of browser.contexts())if(c.group===n)await c.close();console.log('done',n,Math.round((Date.now()-t)/1000)+'s')}}));
    const own=[...errors].filter(x=>!/shopifycloud/.test(x)&&/theme\.js|cart-drawer\.js|gang|ReferenceError|TypeError|SyntaxError/.test(x));results.push({group:'console',test:'No theme script errors',status:own.length?'FAIL':'PASS',detail:own.join(' ')});if(own.length)console.log('FAIL console',own);
  }finally{await browser.close()}
  if(!only.length){
    fs.writeFileSync(dir+'/browser.json',JSON.stringify({results,externalErrors:[...errors],network:[...network]},null,2)+'\n');
  }
  const f=results.filter(r=>r.status==='FAIL').length;console.log(results.filter(r=>r.status==='PASS').length,'PASS',f,'FAIL');if(f)process.exitCode=1;
})();

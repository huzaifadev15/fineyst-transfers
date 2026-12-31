// DTF Gang Sheet Builder product page audit. Needs playwright-core on NODE_PATH, Chrome, and the Shopify CLI
// preview on 127.0.0.1:9292. Pass group names to run a subset. Only GET requests are allowed, and the external
// builder is never opened: its navigation is captured and stopped. A full run writes browser.json and selection-45.csv.
const {chromium}=require('playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict');
const base='http://127.0.0.1:9292',path='/products/build-your-own-gang-sheet',url=base+path+'?country=US',dir='tests/gang-sheet-audit';
const only=process.argv.slice(2),results=[],errors=new Set(),network=new Set(),cache=new Map(),matrix=[];
const prices={1:'$16.99',2:'$19.99',5:'$49.99',7:'$69.99',10:'$89.99',15:'$109.99',20:'$129.99',30:'$179.99',40:'$210.99'};
const films={'RGB + CMYK':'',Glitter:'glitter','Glow in the Dark':'glow-in-dark','Gold Foil':'gold-foil','Silver Foil':'silver-foil'};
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
const groups={
  async selection(b){
    const s=await session(b,'selection'),{p,test}=s,before=JSON.parse(fs.readFileSync(dir+'/builder-urls.before.json','utf8'));
    await test('All 45 size and film combinations: size, film, price, summary, builder link = earlier link + film',async()=>{
      const sizes=p.locator('[data-gang-size]'),fl=p.locator('[data-gang-film]');assert.equal(await sizes.count(),9);assert.equal(await fl.count(),5);
      for(const [i,ft] of [1,2,5,7,10,15,20,30,40].entries())for(const [j,[film,id]] of Object.entries(films).entries()){
        await sizes.nth(i).click();await fl.nth(j).click();
        const r=await p.evaluate(()=>{const t=k=>document.querySelector('[data-gang-summary-'+k+']')?.textContent.trim(),a=q=>[...document.querySelectorAll(q+'[aria-pressed="true"]')],z=a('[data-gang-size]'),f=a('[data-gang-film]');
          return {sizes:z.length,films:f.length,button:z[0].querySelector('.gang-size-price').textContent.trim(),filmId:f[0].dataset.filmId,filmName:f[0].querySelector('.gang-film-name').textContent.trim(),active:document.querySelectorAll('[data-gang-size].is-active,[data-gang-film].is-active').length,size:t('size'),film:t('film'),price:t('price'),href:document.querySelector('[data-gang-builder-cta]').getAttribute('href')}});
        const u=new URL(r.href),label=ft===1?'1 Foot':ft+' Feet',old=before.find(x=>x.size===label),want=[...new URL(old.href).searchParams,...(id?[['film',id]]:[])].sort().join('|');
        const ok={sizeOk:r.sizes===1&&r.size===label&&u.searchParams.get('ft')===String(ft),filmOk:r.films===1&&r.active===2&&r.film===film&&r.filmName===film&&r.filmId===id,priceOk:[r.button,r.price,u.searchParams.get('price')].every(x=>x===prices[ft]),urlOk:[...u.searchParams].sort().join('|')===want&&u.pathname===new URL(old.href).pathname};
        matrix.push({ft,film,price:r.price,...ok,filmInUrl:(u.searchParams.get('film')||'')===id});
      }
      const bad=matrix.filter(m=>!(m.sizeOk&&m.filmOk&&m.priceOk&&m.urlOk));assert.deepEqual(bad,[]);assert.equal(matrix.length,45);return '45 of 45';
    });
    const sent=matrix.filter(m=>m.filmInUrl).length;
    results.push({group:'selection',test:'Specialty films are sent, standard film sends nothing',status:sent===45?'PASS':'FAIL',detail:sent+' of 45'});
    await test('Compare-at price and discount follow the size',async()=>{
      await p.locator('[data-gang-size]').nth(4).click();assert.equal(await s.text('[data-gang-summary-compare]'),'$169.40');assert.equal(await s.text('[data-gang-summary-off]'),'47% off');
      await p.locator('[data-gang-size]').first().click();assert(!await s.get('[data-gang-summary-compare]').isVisible());assert(!await s.get('[data-gang-summary-off]').isVisible());
    });
    await test('Builder button opens the builder link',async()=>{
      await p.locator('[data-gang-size]').nth(4).click();const h=await s.get('[data-gang-builder-cta]').getAttribute('href');await s.get('[data-gang-builder-cta]').click();await p.waitForTimeout(600);assert.deepEqual(s.nav,[h]);
    });
    await test('Links from the price calculator still preselect a sheet',async()=>{
      await p.goto(url+'&lengthIn=120&qty=3',{waitUntil:'domcontentloaded',timeout:60000});assert.equal(await s.text('[data-gang-summary-size]'),'10 Feet');assert.equal(new URL(await s.get('[data-gang-builder-cta]').getAttribute('href')).searchParams.get('qty'),'3');
    });
  },
  async content(b){
    const s=await session(b,'content'),{p,test}=s;
    const main=await p.evaluate(()=>{const m=document.querySelector('main').cloneNode(true);m.querySelectorAll('script,style,svg').forEach(e=>e.remove());return [...m.querySelectorAll('*')].filter(e=>e.children.length===0||[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())).map(e=>[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join(' ').trim()).filter(Boolean)});
    const all=main.join('\n');
    await test('No wrong product, cashback, review count or unsupported claim',async()=>{
      for(const x of [/transfers by size/i,/cashback|rewards/i,/\$2\.00/,/1,582|22,?860/,/verified (buyer|user)/i,/customers say|AI-generated/i,/live pricing/i,/VIVID\+|100\+ wash/i,/free shipping/i,/blank tees/i,/press on anything|any fabric/i,/snap guides|low-resolution|under 150 DPI|saved layouts/i,/volume discounts apply/i,/liquid error/i])assert(!x.test(all),x+' '+(all.match(x)||[''])[0]);
    });
    await test('24 hour wording only for gang sheets, on the whole page',async()=>{
      const l=await p.evaluate(()=>{const c=document.body.cloneNode(true);c.querySelectorAll('script,style,noscript').forEach(e=>e.remove());return c.textContent.split('\n').map(x=>x.trim()).filter(x=>/24.?h(ou)?r/i.test(x))});
      assert(l.length>=2);assert.deepEqual(l.filter(x=>!/gang sheet/i.test(x)),[]);
    });
    await test('Approved shipping copy with original return terms',async()=>{
      assert(all.includes('Eligible gang sheets are printed and shipped within 24 hours. Shipping rates are calculated at checkout. Free local delivery is available on eligible orders of $75 or more within 10 miles of our Timonium, Maryland location.'));
      assert(all.includes('Made-to-order sheets cannot be returned, but the reprint guarantee covers any print defect.'));
    });
    await test('Film list matches the selectable styles',async()=>{
      const row=p.locator('.pdp-acc-item').nth(2);assert.deepEqual(await row.locator('li').allTextContents(),Object.keys(films));assert(!/puff|reflective|type menu/i.test(await row.textContent()));
      assert.deepEqual((await p.locator('.gang-film-name').allTextContents()).map(x=>x.trim()),Object.keys(films));
    });
    await test('Eight accordions open and close',async()=>{
      const n=p.locator('.pdp-acc-btn');assert.equal(await n.count(),8);
      for(let i=0;i<8;i++){const h=()=>p.locator('.pdp-acc-panel').nth(i).evaluate(e=>e.getBoundingClientRect().height);const shut=await h();await n.nth(i).click();await p.waitForTimeout(400);assert(await h()>shut+20,'row '+i);if(i===2)continue;await n.nth(i).click();await p.waitForTimeout(400);assert(await h()<=shut+1,'close '+i)}
      await n.nth(5).click();await p.waitForTimeout(400);await s.shot('.pdp-details','details-1440');
    });
    await test('Gallery: four DTF images, unique alt text, loading, navigation',async()=>{
      const g=await p.locator('[data-gallery-slide] img').evaluateAll(a=>a.map(i=>({alt:i.alt,src:i.src.split('/').pop().split('?')[0],w:i.getAttribute('width'),loading:i.loading})));
      assert.equal(g.length,4);assert.equal(new Set(g.map(x=>x.alt)).size,4);assert(g.every(x=>x.alt&&!/uv|tumbler/i.test(x.alt+x.src)),JSON.stringify(g));assert.deepEqual(g.map(x=>x.loading),['eager','eager','lazy','lazy']);
      const active=()=>p.locator('[data-gallery-slide]').evaluateAll(a=>a.findIndex(e=>e.classList.contains('is-active')));
      await p.evaluate(()=>scrollTo(0,0));for(let i=0;i<4;i++){await p.locator('[data-gallery-thumb]').nth(i).click();assert.equal(await active(),i);await p.waitForTimeout(250);
        const r=await p.locator('[data-gallery-slide] img').nth(i).evaluate(async e=>{await e.decode();const b=e.getBoundingClientRect();return [e.naturalWidth/e.naturalHeight,b.width/b.height,e.naturalWidth]});assert(Math.abs(r[0]-1)<.01&&Math.abs(r[1]-1)<.02&&r[2]>=360,JSON.stringify(r))}
      await s.get('.gallery-arrow--next').click();const n=await active();await s.get('.gallery-arrow--prev').click();assert.notEqual(await active(),n);return g.map(x=>x.src+': '+x.alt).join(' | ');
    });
    await test('Reviews: pagination, no totals, badges or summary',async()=>{
      assert.equal(await p.locator('.rv-summary,.rv-says,.rv-item-verified').count(),0);const items=p.locator('.rv-item');const n=await items.count();assert.equal(n,10);
      const vis=()=>items.evaluateAll(a=>a.map((e,i)=>e.getClientRects().length?i:-1).filter(i=>i>=0));assert.deepEqual(await vis(),[0,1,2,3,4]);assert(await s.get('[data-rv-prev]').isDisabled());
      await s.get('[data-rv-next]').click();assert.deepEqual(await vis(),[5,6,7,8,9]);assert(await s.get('[data-rv-next]').isDisabled());await s.get('[data-rv-page="1"]').click();assert.deepEqual(await vis(),[0,1,2,3,4]);await s.get('[data-rv-page="2"]').click();await s.get('[data-rv-prev]').click();assert.deepEqual(await vis(),[0,1,2,3,4]);await p.waitForTimeout(900);await s.shot('.pdp-reviews','reviews-1440');
    });
    await test('Structured data has no rating',async()=>{
      const d=(await p.locator('script[type="application/ld+json"]').allTextContents()).map(x=>JSON.parse(x)).filter(x=>x['@type']==='Product');assert.equal(d.length,1);assert(!d[0].aggregateRating&&!d[0].review);assert.equal(d[0].name,'DTF Gang Sheet Builder');
    });
  },
  async recommendations(b){
    const s=await session(b,'recommendations'),{p,test}=s;
    await test('Recommendations: heading, 12 products, images, titles, prices, links, arrows',async()=>{
      assert.equal(await s.text('.pdp-upsell-title'),'Complete Your Order With Blank Apparel');assert.equal(await s.text('.pdp-upsell-sub'),'No Minimums | Explore Our Blank Apparel');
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
    await s.shot('.gang-builder-btn','cta-1440');await s.shot('.pdp-qa','qa-1440');
  },
};
const responsive=list=>async b=>{for(const w of list){
  const s=await session(b,'responsive',w),{p,test}=s;
  await test('Layout, size, film, builder button '+w,async()=>{
    await s.overflow();await p.waitForTimeout(500);if([1440,768,390].includes(w))await p.screenshot({path:dir+'/product-'+w+'.png'});
    for(const i of [8,0,4])await s.tap(p.locator('[data-gang-size]').nth(i));await s.tap(p.locator('[data-gang-film]').nth(3));
    assert.deepEqual([await s.text('[data-gang-summary-size]'),await s.text('[data-gang-summary-film]'),await s.text('[data-gang-summary-price]')],['10 Feet','Gold Foil','$89.99']);
    const cut=await p.locator('[data-gang-size],[data-gang-film],.gang-builder-btn').evaluateAll(a=>a.filter(e=>{const r=e.getBoundingClientRect();return r.left<0||r.right>innerWidth+1||e.scrollWidth>e.clientWidth+2}).map(e=>e.textContent.trim()));assert.deepEqual(cut,[]);
    // The space left by the rewards box must close up.
    const gap=await p.evaluate(()=>{const a=document.querySelector('.gang-builder-btn').getBoundingClientRect(),z=document.querySelector('.bnpl').getBoundingClientRect();return z.top-a.bottom});assert(gap>=0&&gap<60,'gap '+gap);
    await s.tap(s.get('[data-gang-builder-cta]'));await p.waitForTimeout(500);assert.equal(s.nav.length,1);if([390,768].includes(w))await s.shot('[data-gang-sizes]','selector-'+w);
  });
  await test('Gallery, accordions, recommendations, reviews by touch '+w,async()=>{
    await s.tap(p.locator('[data-gallery-thumb]').nth(2));assert(await p.locator('[data-gallery-slide]').nth(2).evaluate(e=>e.classList.contains('is-active')));await s.tap(s.get('.gallery-arrow--next'));assert(await p.locator('[data-gallery-slide]').nth(3).evaluate(e=>e.classList.contains('is-active')));
    for(let i=0;i<8;i++){await s.tap(p.locator('.pdp-acc-btn').nth(i));await p.waitForTimeout(320);assert(await p.locator('.pdp-acc-panel').nth(i).evaluate(e=>e.getBoundingClientRect().height>20),'row '+i)}await s.overflow();
    const t=s.get('[data-upsell-track]');await s.center(t);const box=await t.boundingBox(),cdp=await p.context().newCDPSession(p),y=box.y+80;let x=box.x+box.width*.75;
    const touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts});await touch('touchStart',[{x,y}]);for(let i=0;i<12;i++){x-=box.width*.04;await touch('touchMove',[{x,y}]);await p.waitForTimeout(16)}await touch('touchEnd',[]);await p.waitForTimeout(700);
    assert(await t.evaluate(e=>e.scrollLeft>20),'touch scroll');
    await s.tap(s.get('[data-rv-next]'));assert.equal(await p.locator('.rv-item:visible').count(),5);await p.waitForTimeout(800);await s.overflow();
    if([390,768].includes(w)){await s.shot('.pdp-details','details-'+w);await s.shot('.pdp-reviews','reviews-'+w);await s.shot('.pdp-upsell','recommendations-'+w);await s.shot('.gang-builder-btn','cta-'+w)}
  });
  await p.context().close();
}};
groups.responsiveA=responsive([1440,768]);groups.responsiveB=responsive([1366,390]);groups.responsiveC=responsive([1280,375,360]);
(async()=>{
  const browser=await chromium.launch({channel:'chrome'}),queue=Object.keys(groups).filter(n=>!only.length||only.includes(n));
  try{await Promise.all([1,2,3].map(async()=>{for(let n;n=queue.shift();){const t=Date.now();
    try{await groups[n](browser)}catch(e){results.push({group:n,test:'Group completed',status:'FAIL',detail:e.message.slice(0,300)});console.log('FAIL',n,e.message.slice(0,400))}
    for(const c of browser.contexts())if(c.group===n)await c.close();console.log('done',n,Math.round((Date.now()-t)/1000)+'s')}}));
    const own=[...errors].filter(x=>!/shopifycloud/.test(x)&&/theme\.js|cart-drawer\.js|gang|ReferenceError|TypeError|SyntaxError/.test(x));results.push({group:'console',test:'No theme script errors',status:own.length?'FAIL':'PASS',detail:own.join(' ')});if(own.length)console.log('FAIL console',own);
  }finally{await browser.close()}
  if(!only.length){
    fs.writeFileSync(dir+'/browser.json',JSON.stringify({results,externalErrors:[...errors],network:[...network]},null,2)+'\n');
    const r=v=>v?'PASS':'FAIL';fs.writeFileSync(dir+'/selection-45.csv','Sheet ft,Film,Displayed price,Size,Film selection,Price,Existing link parameters unchanged,Film value in link\n'+matrix.map(m=>[m.ft,m.film,m.price,r(m.sizeOk),r(m.filmOk),r(m.priceOk),r(m.urlOk),r(m.filmInUrl)].join(',')).join('\n')+'\n');
  }
  const f=results.filter(r=>r.status==='FAIL').length;console.log(results.filter(r=>r.status==='PASS').length,'PASS',f,'FAIL');if(f)process.exitCode=1;
})();

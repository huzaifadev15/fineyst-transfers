// UV DTF Perma Stickers browser audit. Needs playwright-core on NODE_PATH, Chrome, and the Shopify CLI
// preview on 127.0.0.1:9292. Three groups run at a time in separate contexts; pass group names to run a subset.
// Every non-GET request is intercepted, so nothing is uploaded, carted or ordered on the store.
// Checks labelled SIMULATED use an in-memory upload, cart and checkout.
const {chromium}=require('playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict');
const base='http://127.0.0.1:9292',url=base+'/products/uv-dtf-perma-stickers',dir='tests/uv-dtf-audit';
fs.mkdirSync(dir,{recursive:true});
const only=process.argv.slice(2),widths=[1440,1366,1280,768,390,375,360];
// Static files are read from the preview once and shared by all contexts. Trackers are skipped.
const cache=new Map(),tracker=/google|facebook|tiktok|clarity|shop\.app|web-pixels|\/wpm\/|monorail|otlp|\.mp4$/;
const results=[],errors=new Set(),network=new Set(),payloads={};
function pdf(){
  const c='0 0 0 rg 15 15 100 75 re f\n',o=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 216 144] /Resources <<>> /Contents 4 0 R >>','<< /Length '+c.length+' >>\nstream\n'+c+'endstream'];
  let s='%PDF-1.4\n',x='xref\n0 5\n0000000000 65535 f \n';
  o.forEach((b,i)=>{x+=String(s.length).padStart(10,'0')+' 00000 n \n';s+=(i+1)+' 0 obj\n'+b+'\nendobj\n'});
  return Buffer.from(s+x+'trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n'+s.length+'\n%%EOF');
}
const svg=(w,h,inner)=>Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${inner??`<rect width="${w*.8}" height="${h*.8}" fill="#0b3d2e"/>`}</svg>`);
const svgFile=(name,w,h,inner)=>({name,mimeType:'image/svg+xml',buffer:svg(w,h,inner)});

async function session(browser,group,{width=1440,uploads='ok'}={}){
  const ctx=await browser.newContext({viewport:{width,height:width>800?960:844},hasTouch:true});
  ctx.group=group;
  const p=await ctx.newPage();
  const s={p,uploads,posts:[],cart:[],n:0};
  p.setDefaultTimeout(9000);
  p.on('dialog',d=>{s.dialog=d.message();d.dismiss()});
  p.on('pageerror',e=>errors.add((e.stack||e.message).split('\n').slice(0,3).join(' | ').replace(/\?[^ )]+/g,'')));
  p.on('console',m=>{if(m.type()==='error')errors.add(m.text().split('?')[0].slice(0,160))});
  p.on('response',r=>{if(r.status()>=400)network.add(r.status()+' '+r.url().split('?')[0])});
  const cartJson=()=>({token:'simulated',items:s.cart.map((i,n)=>({key:'line-'+n+'-'+i.uid,id:i.id,variant_id:i.id,product_id:8123821391971,handle:'uv-dtf-perma-stickers',product_title:'UV DTF Perma Stickers',title:'UV DTF Perma Stickers',variant_title:null,url:'/products/uv-dtf-perma-stickers',image:null,price:0,final_price:0,original_price:0,line_price:0,final_line_price:0,quantity:i.quantity,properties:i.properties})),item_count:s.cart.reduce((n,i)=>n+i.quantity,0),total_price:0});
  await ctx.route('**/*',async r=>{
    const q=r.request(),path=new URL(q.url()).pathname,local=q.url().startsWith(base);
    if(local&&path==='/cart.js')return r.fulfill({json:cartJson()});
    if(q.method()==='GET'||q.method()==='HEAD'){
      if(tracker.test(q.url().split('?')[0]))return r.abort('blockedbyclient');
      if(!/\/cdn\//.test(path)||!/\.(js|css|webp|png|jpe?g|svg|woff2?)$/i.test(path))return r.continue();
      if(!cache.has(q.url()))cache.set(q.url(),r.fetch().then(async x=>({status:x.status(),headers:x.headers(),body:await x.body()})));
      try{return await r.fulfill(await cache.get(q.url()))}catch{cache.delete(q.url());return r.abort().catch(()=>{})}
    }
    if(!local||!/upload$|\/cart\/|\/checkout$/.test(path))return r.abort('blockedbyclient');
    if(path.endsWith('/upload')){
      if(s.uploads==='fail')return r.fulfill({status:500,json:{error:'failed'}});
      if(s.uploads==='bad')return r.fulfill({json:{url:'javascript:alert(1)'}});
      if(s.uploads==='hold')await new Promise(k=>{s.release=k});
      return r.fulfill({json:{url:'https://example.invalid/uv-'+(++s.n)+'.png'}}).catch(()=>{});
    }
    const body=q.postDataJSON();s.posts.push({path,body});
    if(path==='/cart/add.js'){await new Promise(k=>setTimeout(k,250));for(const i of body.items)s.cart.push({...i,uid:s.posts.length});return r.fulfill({json:{items:body.items}});}
    if(path==='/cart/change.js'){const i=cartJson().items.findIndex(x=>x.key===body.id);if(body.quantity>0)s.cart[i].quantity=body.quantity;else s.cart.splice(i,1);return r.fulfill({json:cartJson()});}
    if(path.endsWith('/checkout'))return r.fulfill({json:{ok:false,message:'Simulated checkout stop'}});
    return r.abort('blockedbyclient');
  });
  await p.goto(url+'?country=US',{waitUntil:'domcontentloaded',timeout:60000});assert.equal(await p.evaluate(()=>Shopify.country),'US'); // Products are not sold in every market, so the audit always shops as US.
  await p.waitForFunction(()=>document.querySelector('[data-dtf-order]')?.dtfOrder&&window.FineystCartDrawer,null,{timeout:30000});
  s.get=q=>p.locator(q).first();
  s.text=q=>s.get(q).textContent();s.value=q=>s.get(q).inputValue();
  // Shoppers scroll a control clear of the sticky header before touching it.
  s.tap=async q=>{await s.get(q).evaluate(e=>{document.documentElement.style.scrollBehavior='auto';e.scrollIntoView({block:'center'})});await p.waitForTimeout(350);await s.get(q).tap()};
  s.fill=(q,v)=>s.get(q).fill(String(v));
  s.sizes=async()=>(await Promise.all(['w','h','qty'].map(k=>s.value('[data-size-'+k+']')))).map(Number);
  s.upload=async(f,ready=true)=>{
    const n=await p.locator('.upload-file-item').count(),add=[].concat(f).length;
    await s.get('[data-upload-input]').setInputFiles(f);
    await p.waitForFunction(k=>document.querySelectorAll('.upload-file-item').length===k,n+add);
    if(ready)await p.waitForFunction(()=>!document.querySelector('.upload-file-progress-msg'),null,{timeout:16000});
  };
  s.disabled=()=>s.get('[data-checkout-btn]').isDisabled();
  s.image=async(name,w,h,type)=>({name,mimeType:type,buffer:Buffer.from(await p.evaluate(({w,h,type})=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');if(type==='image/jpeg'){g.fillStyle='#f7ebc4';g.fillRect(0,0,w,h)}g.scale(w/600,h/600);g.fillStyle='#0b3d2e';g.beginPath();g.arc(300,300,275,0,7);g.fill();g.fillStyle='#b6f000';g.font='bold 200px Arial';g.textAlign='center';g.fillText('UV',300,370);return c.toDataURL(type).split(',')[1]},{w,h,type}),'base64')});
  s.test=async(name,fn)=>{
    try{const d=await fn();results.push({group,test:name,status:'PASS',detail:typeof d==='string'?d:''});console.log('PASS',group,name)}
    catch(e){results.push({group,test:name,status:'FAIL',detail:String(e.message).slice(0,300)});console.log('FAIL',group,name,String(e.message).slice(0,300))}
  };
  s.overflow=async()=>{const x=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert(x<=1,'Overflow '+x)};
  s.shot=async(q,name)=>{await s.get(q).evaluate(e=>{document.documentElement.style.scrollBehavior='auto';window.scrollTo(0,e.getBoundingClientRect().top+scrollY-190)});await p.waitForTimeout(450);await p.screenshot({path:dir+'/'+name+'.png'})};
  // Customer route: close button (the open drawer covers the header), then the visible cart icon.
  s.closeCart=async()=>{await s.get('.fineyst-cart-drawer__close').click();await p.waitForFunction(()=>!document.querySelector('[data-fineyst-cart-drawer]').classList.contains('is-open'))};
  s.openCart=async()=>{
    // Phones hide the header while scrolling down and show it on scroll up.
    await p.evaluate(()=>{document.documentElement.style.scrollBehavior='auto';scrollTo(0,300)});await p.waitForTimeout(150);await p.mouse.move(200,400);await p.mouse.wheel(0,-120);await p.waitForTimeout(500);
    await p.locator('.cart-icon-link:visible').first().click();await p.waitForSelector('[data-fineyst-cart-drawer].is-open');
  };
  return s;
}
const groups={
  async content(b){
    const s=await session(b,'content'),{p,test}=s;
    await test('No garment, heat setting or unsupported claims',async()=>{
      const t=await p.evaluate(()=>[...document.querySelectorAll('main .shopify-section, #MainContent .shopify-section, .shopify-section')].filter(e=>!e.querySelector('header.site-header,footer')).map(e=>e.innerText+' '+[...e.querySelectorAll('.pdp-acc-panel')].map(x=>x.textContent)).join('\n'));
      for(const bad of [/cotton|polyester|denim|nylon/i,/°\s*F|300.?320/i,/pressing (instructions|guide)/i,/names & numbers/i,/stretchab/i,/t-?shirt|left-chest|hoodie/i,/waterproof|scratch.?resistant|dishwasher.?safe|wash durab/i,/cashback/i,/22860|1,582/,/liquid error/i])assert(!bad.test(t),bad+' '+(t.match(bad)||[''])[0]);
      assert(/No heat press required/i.test(t));
    });
    await test('24 hour promise limited to gang sheets',async()=>{
      const l=(await p.locator('body').evaluate(e=>e.textContent)).split('\n').filter(x=>/24.?hour/i.test(x)&&!/gang sheet/i.test(x));assert.deepEqual(l,[]);
    });
    await test('Eight UV accordion rows open',async()=>{
      const want=['Price Calculator','Product Features','Compatible Surfaces','Free Reprint Guarantee','How to Apply UV DTF Stickers','Shipping & Returns','Artwork Upload Recommendations','Care Instructions'];
      assert.deepEqual((await p.locator('.pdp-acc-label').allTextContents()).map(x=>x.trim()),want);
      for(let i=0;i<8;i++){await p.locator('.pdp-acc-btn').nth(i).click();await p.waitForTimeout(350);assert(await p.locator('.pdp-acc-panel').nth(i).evaluate(e=>e.getBoundingClientRect().height>20),want[i])}
      await s.shot('.pdp-details','details-1440');
    });
    await test('Accordion calculator',async()=>{
      await s.fill('[data-dtf-calculator] [data-quantity]',15);assert.match(await s.text('[data-dtf-calculator] output'),/120\.00/);
      await s.fill('[data-dtf-calculator] [data-width]',23);assert.match(await s.text('[data-dtf-calculator] output'),/0\.25 to 22/);
    });
    await test('Guide button reaches the visible UV steps',async()=>{
      const c=s.get('.media-split a.btn-blue');assert.equal((await c.textContent()).trim(),'How to Apply UV DTF Stickers');
      await c.click();await p.waitForTimeout(1200);
      const y=await s.get('#how-to-apply-uv-dtf h2').evaluate(e=>e.getBoundingClientRect().top);assert(y>0&&y<900,'heading at '+y);
      assert.equal(await p.locator('.uv-apply-step').count(),5);
    });
    await test('Popup calculator, steppers, validation, close',async()=>{
      await p.evaluate(()=>scrollTo(0,0));await s.get('[data-fy-calc-open]').click();
      for(const [w,h,q,t] of [[10,10,15,'120.00'],[1,9.5,2,'3.98'],[22,22,250,'3,?625.00']]){await s.fill('#fyc-w',w);await s.fill('#fyc-h',h);await s.fill('#fyc-q',q);assert.match(await s.text('#fyc-sub'),new RegExp(t))}
      for(const q of ['0','-1','1.5','']){await s.fill('#fyc-q',q);assert(await s.get('#fyc-cta').isDisabled(),q)}
      await s.fill('#fyc-q',1);await s.get('.fyc-step [data-f="q"][data-d="1"]').click();assert.equal(await s.value('#fyc-q'),'2');
      await s.get('#fyc-close').click();
    });
    await test('Product gallery and thumbnails',async()=>{
      const n=await p.locator('[data-gallery-thumb]').count();assert(n>1);
      for(let i=0;i<n;i++){await p.locator('[data-gallery-thumb]').nth(i).click();assert(await p.locator('[data-gallery-slide]').nth(i).evaluate(e=>e.classList.contains('is-active')))}
      await s.get('.gallery-arrow--prev').click();await s.get('.gallery-arrow--next').click();return n+' images';
    });
    await test('Studio opens before any upload and its export becomes a priced UV design',async()=>{
      await p.evaluate(()=>scrollTo(0,0));await s.get('.upload-tab[data-open-studio]').click();await s.get('.fs-ov #at').click();await p.waitForTimeout(600);await s.get('.fs-ov #use').click();
      await p.waitForFunction(()=>document.querySelector('[data-size-row]')&&!document.querySelector('[data-checkout-btn]').disabled);
      assert.equal(await p.evaluate(()=>document.querySelector('[data-dtf-order]').dtfOrder.lines()[0].film),'UV DTF');await s.get('.upload-file-remove').click();
    });
    await test('Hard goods carousel',async()=>{
      assert.match(await s.text('.pdp-upsell-title'),/hard goods/);assert.equal((await s.text('.pdp-upsell-sub')).trim(),'No Minimums');
      await s.get('[data-upsell-next]').click();await p.waitForTimeout(700);assert(await s.get('[data-upsell-track]').evaluate(e=>e.scrollLeft>0));
    });
    await test('No broken images',async()=>{
      await p.evaluate(async()=>{for(let y=0;y<document.body.scrollHeight;y+=700){scrollTo(0,y);await new Promise(r=>setTimeout(r,90))}});await p.waitForTimeout(1500);
      const bad=await p.evaluate(()=>[...document.images].filter(i=>i.getAttribute('src')&&(!i.complete||!i.naturalWidth)).map(i=>i.currentSrc||i.src));
      // Lazy images scrolled sideways out of view have not started. Request those directly.
      const failed=[];await Promise.all([...new Set(bad)].map(async u=>{const x=await p.context().request.get(u);if(!x.ok())failed.push(x.status()+' '+u)}));assert.deepEqual(failed,[]);
      return await p.evaluate(()=>[...document.images].filter(i=>i.naturalWidth).length)+' loaded';
    });
    await test('No broken links on product sections',async()=>{
      const links=await p.evaluate(o=>[...new Set([...document.querySelectorAll('.shopify-section a[href]')].filter(a=>!a.closest('header.site-header,footer')).map(a=>a.href).filter(h=>h.startsWith(o)))],base);
      const anchors=links.filter(l=>l.includes('#')&&l.split('#')[1]&&l.startsWith(url));
      for(const a of anchors)assert(await p.evaluate(i=>!!document.getElementById(i),a.split('#')[1]),a);
      const targets=[...new Set(links.map(l=>l.split('#')[0]))],bad=[];
      await Promise.all([0,1,2,3].map(async()=>{for(let l;l=targets.pop();){const r=await p.context().request.get(l);if(!r.ok())bad.push(r.status()+' '+l)}}));
      assert.deepEqual(bad,[]);return links.length+' links';
    });
    for(const [q,n] of [['.feature-tiles','surfaces'],['.media-split','application'],['#how-to-apply-uv-dtf','steps'],['.pdp-related','related'],['.pdp-qa','qa']])await s.shot(q,n+'-1440');
  },
  async uploads(b){
    const s=await session(b,'uploads'),{p,test}=s;
    await test('Add to Cart disabled with no artwork; forced clicks add nothing',async()=>{
      assert(await s.disabled());
      await s.get('[data-checkout-btn]').evaluate(e=>{e.click();e.disabled=false;e.click()});await p.waitForTimeout(400);
      assert.equal(s.posts.length,0);assert.match(await s.text('[data-order-status]'),/Upload your artwork/);
      await s.get('[data-checkout-btn]').evaluate(e=>{e.disabled=true});
    });
    const cases=[['PNG transparent',await s.image('a.png',600,600,'image/png'),[2,2,1]],['PNG opaque',svgFile('x.svg',1,1),null],['JPG',await s.image('b.jpg',1200,600,'image/jpeg'),[4,2,1]],['WEBP',await s.image('c.webp',900,600,'image/webp'),[3,2,1]],['SVG',svgFile('d.svg',600,300),[2,1,1]],['PDF single page',{name:'e.pdf',mimeType:'application/pdf',buffer:pdf()},[3,2,1]],['AI PDF-compatible',{name:'e.ai',mimeType:'application/postscript',buffer:pdf()},[3,2,1]]].filter(c=>c[2]);
    for(const [name,file,want] of cases)await test('SIMULATED upload '+name,async()=>{
      await s.upload(file);assert.deepEqual(await s.sizes(),want);assert(!await s.disabled(),await s.text('[data-order-status]'));
      if(name==='PNG transparent')assert.equal(await s.get('[data-canvas-art]').evaluate(i=>{const c=document.createElement('canvas'),g=c.getContext('2d');g.drawImage(i,0,0);return g.getImageData(0,0,1,1).data[3]}),0);
      await s.get('.upload-file-remove').click();assert(await s.disabled());
    });
    const invalid=[['corrupt PNG',{name:'x.png',mimeType:'image/png',buffer:Buffer.from('nope')}],['TXT',{name:'x.txt',mimeType:'text/plain',buffer:Buffer.from('hi')}],['TIFF',{name:'x.tif',mimeType:'image/tiff',buffer:Buffer.from('II*\0\x08\0\0\0\0\0\0\0\0\0','latin1')}],['AI without PDF content',{name:'x.ai',mimeType:'application/postscript',buffer:Buffer.from('%!PS-Adobe')}],['EPS',{name:'x.eps',mimeType:'application/postscript',buffer:Buffer.from('%!PS')}],['empty file',{name:'x.png',mimeType:'image/png',buffer:Buffer.alloc(0)}],['blank transparent',svgFile('x.svg',50,50,'')],['scripted SVG',svgFile('x.svg',50,50,'<script>1</script><rect width="9" height="9"/>')],['renamed PDF',{name:'x.pdf',mimeType:'application/pdf',buffer:Buffer.from('hello')}]];
    for(const [name,file] of invalid)await test('Rejects '+name,async()=>{
      await s.upload(file);assert(await s.disabled());const m=await s.text('.upload-file-err');assert(m.length>10);await s.get('.upload-file-remove').click();return m;
    });
    await test('Rejects over 20 MB',async()=>{
      await s.get('[data-upload-input]').evaluate(i=>{const d=new DataTransfer();d.items.add(new File([new Uint8Array(20*1024*1024+1)],'big.png',{type:'image/png'}));i.files=d.files;i.dispatchEvent(new Event('change'))});
      await p.waitForSelector('.upload-file-err');assert(await s.disabled());await s.get('.upload-file-remove').click();
    });
    await test('SIMULATED server failure and unsafe URL block ordering',async()=>{
      for(const mode of ['fail','bad']){s.uploads=mode;await s.upload(svgFile('f.svg',600,600));assert(await s.disabled(),mode);assert(/Upload failed/.test(await s.text('.upload-file-err')));await s.get('.upload-file-remove').click()}
      s.uploads='ok';
    });
    await test('SIMULATED pending upload blocks ordering, then enables',async()=>{
      s.uploads='hold';await s.upload(svgFile('h.svg',600,600),false);await p.waitForSelector('[data-size-row]');
      assert(await s.disabled());assert.match(await s.text('[data-order-status]'),/wait for all artwork/);
      s.uploads='ok';await p.waitForTimeout(200);s.release();await p.waitForFunction(()=>!document.querySelector('[data-checkout-btn]').disabled);
    });
    await test('One failed design blocks the whole order',async()=>{
      s.uploads='fail';await s.upload(svgFile('i.svg',300,300));assert(await s.disabled());assert.match(await s.text('[data-order-status]'),/Design 2/);
      await p.locator('.upload-file-remove').last().click();assert(!await s.disabled());s.uploads='ok';
    });
    await test('Replace keeps size, quantity and notes',async()=>{
      await s.fill('[data-size-w]',10);await s.fill('[data-size-qty]',15);await s.get('[data-notes-toggle]').check();await s.fill('[data-notes]','Keep');
      const [c]=await Promise.all([p.waitForEvent('filechooser'),s.get('[aria-label^="Replace"]').click()]);await c.setFiles(svgFile('new.svg',900,900));
      await p.waitForFunction(()=>document.querySelector('.upload-file-name').textContent.includes('new.svg')&&!document.querySelector('[data-checkout-btn]').disabled);
      assert.deepEqual(await s.sizes(),[10,10,15]);assert.equal(await s.value('[data-notes]'),'Keep');
    });
    await test('Drag and drop',async()=>{
      await s.get('[data-upload-dropzone]').evaluate((z,t)=>{const d=new DataTransfer();d.items.add(new File([t],'drop.svg',{type:'image/svg+xml'}));z.dispatchEvent(new DragEvent('drop',{dataTransfer:d,bubbles:true,cancelable:true}))},svg(600,300).toString());
      await p.waitForFunction(()=>document.querySelectorAll('.upload-file-ok').length===2);
    });
  },
  async order(b){
    const s=await session(b,'order'),{p,test}=s,total='[data-order-total]',opt=[];
    await s.upload(await s.image('A.png',600,600,'image/png'));
    await test('All 16 popular sizes update one row and fit square art',async()=>{
      const o=await s.get('[data-popular-select]').evaluate(e=>[...e.options].slice(1).map(x=>x.text.match(/[\d.]+/g).slice(0,2).map(Number)));assert.equal(o.length,16);
      for(const [i,[w,h]] of o.entries()){await s.get('.size-tab[data-size-tab="popular"]').click();await s.get('[data-popular-select]').selectOption({index:i+1});const m=Math.min(w,h);assert.deepEqual(await s.sizes(),[m,m,1]);assert.equal(await p.locator('[data-size-row]').count(),1);if(w!==h)assert.match(await s.text('[data-size-message]'),/preserve proportions/);assert.equal(await s.text('[data-dim-w]'),m+'″')}
    });
    await test('Invalid dimensions and quantities are rejected with a message',async()=>{
      for(const [q,vs,ok] of [['w',['','0','-1','22.01','23','1.001','0.1'],10],['h',['0','-2','22.5'],10],['qty',['','0','-2','1.5'],1]])for(const v of vs){
        await s.fill('[data-size-'+q+']',v);assert(await s.disabled(),q+v);assert(await s.get('[data-size-message]').isVisible());assert(!/NaN|Infinity/.test(await s.text('[data-editor]')));await s.fill('[data-size-'+q+']',ok);
      }
      await s.fill('[data-size-w]',4.18);assert.deepEqual(await s.sizes(),[4.18,4.18,1]);
    });
    await test('Reference sizes 10×10 quantity totals',async()=>{
      await s.fill('[data-size-w]',10);
      for(const [q,t] of Object.entries({1:'9.99',14:'139.86',15:'120.00',49:'392.00',50:'350.00',99:'693.00',100:'600.00',249:'1494.00',250:'1250.00'})){await s.fill('[data-size-qty]',q);assert.equal(await s.text(total),'Subtotal $'+t)}
      await s.fill('[data-size-qty]',1);
    });
    await s.get('[data-notes-toggle]').check();await s.fill('[data-notes]','Note A');await s.get('.precut-label input').check();
    await s.upload(await s.image('B.jpg',600,600,'image/jpeg'));
    await test('Two designs total $10.73 with independent options',async()=>{
      assert.equal(await s.text(total),'Subtotal $10.73');assert.equal(await s.value('[data-notes]'),'');assert(!await s.get('.precut-label input').isChecked());
      await s.get('[data-notes-toggle]').check();await s.fill('[data-notes]','Note B');
      await p.locator('[data-designs] button').first().click();assert.deepEqual(await s.sizes(),[10,10,1]);assert.equal(await s.value('[data-notes]'),'Note A');assert(await s.get('.precut-label input').isChecked());
      await p.locator('[data-designs] button').last().click();assert.deepEqual(await s.sizes(),[2,2,1]);assert.equal(await s.value('[data-notes]'),'Note B');
      await s.shot('[data-designs]','two-designs-1440');await s.get(total).evaluate(e=>e.scrollIntoView({block:'center'}));await p.waitForTimeout(300);await p.screenshot({path:dir+'/subtotal-1440.png'});
    });
    await test('Extra size row is intentional and removable',async()=>{
      await s.get('[data-size-add]').click();assert.equal(await p.locator('[data-size-row]').count(),2);assert.equal(await s.text(total),'Subtotal $11.47');
      await p.locator('[data-size-remove]').last().click();assert.equal(await s.text(total),'Subtotal $10.73');
    });
    await test('SIMULATED Add to Cart sends two correct lines once',async()=>{
      await s.get('[data-checkout-btn]').evaluate(e=>{e.click();e.click();e.click()});
      await p.waitForSelector('[data-fineyst-cart-drawer].is-open');
      const adds=s.posts.filter(x=>x.path==='/cart/add.js');assert.equal(adds.length,1,'duplicate submissions');
      const items=adds[0].body.items;assert.equal(items.length,2);
      const [a,c]=items.map(i=>i.properties);
      assert.deepEqual([a['_Fineyst unit price'],c['_Fineyst unit price']],['9.99','0.74']);
      assert.deepEqual([a.Size,c.Size],['10.00" x 10.00"','2.00" x 2.00"']);
      assert.deepEqual([a.Film,c.Film],['UV DTF','UV DTF']);assert(items.every(i=>i.id===44522159505507&&i.quantity===1));
      assert.deepEqual([a['_Fineyst design notes'],c['_Fineyst design notes']],['Note A','Note B']);
      assert.equal(a['Pre-cut Transfers'],'yes');assert(!c['Pre-cut Transfers']);assert.notEqual(a._Artwork,c._Artwork);assert.notEqual(a['_Fineyst print id'],c['_Fineyst print id']);
      for(const i of [a,c]){assert(!Object.keys(i).some(k=>/sheet/i.test(k)));assert(!Object.entries(i).some(([k,v])=>k[0]!=='_'&&/https?:/.test(v)))}
      payloads.cartAdd=adds[0].body;
    });
    await test('SIMULATED drawer subtotal and checkout payload match $10.73',async()=>{
      assert.equal((await s.text('[data-cart-drawer-subtotal]')).trim(),'$10.73');await p.waitForTimeout(400);await p.screenshot({path:dir+'/cart-1440.png'});
      await s.get('[data-cart-drawer-checkout]').click();await p.getByText('Simulated checkout stop').first().waitFor();
      const l=s.posts.find(x=>x.path.endsWith('/checkout')).body.lineItems;payloads.checkout={lineItems:l};
      assert.equal(l.reduce((n,i)=>n+Math.round(i.unitPrice*100)*i.quantity,0),1073);
      assert(l.every(i=>i.film==='UV DTF'&&i.productTitle==='UV DTF Perma Stickers'&&!('sheetFt' in i)&&i.artworkUrls.length===1));
      assert.deepEqual(l.map(i=>i.designNotes),['Note A','Note B']);
    });
    await test('SIMULATED cart increase, decrease, tier change and remove',async()=>{
      const sub=async t=>p.waitForFunction(x=>document.querySelector('[data-cart-drawer-subtotal]').textContent.trim()===x&&!document.querySelector('[data-fineyst-cart-drawer]').classList.contains('is-busy'),t);
      await s.get('[data-cart-drawer-action="increase"]').click();await sub('$20.72');
      await s.get('[data-cart-drawer-action="decrease"]').click();await sub('$10.73');
      s.cart[0].quantity=14;await s.closeCart();await s.openCart();await sub('$140.60');await s.get('[data-cart-drawer-action="increase"]').click();await sub('$120.74');
      await s.get('[data-cart-drawer-action="remove"]').click();await sub('$0.74');
    });
    await test('SIMULATED legacy $0.00 cart line cannot check out',async()=>{
      s.cart=[{id:44522159505507,quantity:1,properties:{},uid:9}];const n=s.posts.length;
      await s.closeCart();await s.openCart();await p.waitForFunction(()=>document.querySelector('[data-cart-drawer-subtotal]').textContent.trim()==='$0.00');await s.get('[data-cart-drawer-checkout]').click();const e=p.getByText(/UV DTF sticker is missing artwork/).first();await e.waitFor();const m=await e.textContent();assert.match(m,/UV DTF sticker is missing artwork/);assert.equal(s.posts.length,n);return m;
    });
    await test('Calculator size carries into the upload',async()=>{
      await p.goto(url+'?country=US&w=8&h=8&qty=50',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>document.querySelector('[data-dtf-order]')?.dtfOrder);
      await s.upload(svgFile('q.svg',600,600));assert.deepEqual(await s.sizes(),[8,8,50]);assert.equal(await s.text(total),'Subtotal $245.00');
    });
  },
  async editor(b){
    const s=await session(b,'editor'),{p,test}=s;
    await s.upload([await s.image('A.png',600,600,'image/png'),svgFile('B.svg',1200,600)]);
    await p.locator('[data-designs] button').first().click();
    await s.fill('[data-size-w]',10);await s.fill('[data-size-qty]',15);await s.get('[data-notes-toggle]').check();await s.fill('[data-notes]','Design A');await s.get('.precut-label input').check();
    const src=()=>s.get('[data-canvas-art]').getAttribute('src');
    const changed=async was=>{await p.waitForFunction(x=>document.querySelector('[data-canvas-art]').src!==x,was,{timeout:18000});await p.waitForFunction(()=>!document.querySelector('.upload-file-progress-msg'))};
    const kept=async()=>{assert.deepEqual(await s.sizes(),[10,10,15]);assert.equal(await s.value('[data-notes]'),'Design A');assert(await s.get('.precut-label input').isChecked());assert.equal(await s.text('[data-order-total]'),'Subtotal $121.19');
      assert.deepEqual(await p.evaluate(()=>document.querySelector('[data-dtf-order]').dtfOrder.lines().map(l=>[l.film,l.unitPrice,l.size])),[['UV DTF',8,'10.00" x 10.00"'],['UV DTF',1.19,'4.00" x 2.00"']])};
    await test('Editor starts at $121.19 with UV lines',kept);
    for(const tool of ['swap','erase','filters','crop','text'])await test(tool+' keeps size, options and UV pricing',async()=>{
      const was=await src();await s.get('[data-edit-tool="'+tool+'"]').click();
      if(tool==='swap'){await s.get('#pal .de-pc:not(.de-chk)').click();await s.get('#pre .de-pc').click();await s.get('.de-m #go').click()}
      if(tool==='erase'){await s.get('.de-m #cw canvas').click();await s.get('.de-m [data-a="u"]').click();await s.get('.de-m [data-a="r"]').click()}
      if(tool==='filters')await p.getByText('Sepia',{exact:true}).first().click();
      if(tool==='text')await s.get('.de-m #at').click();
      await s.get('.de-m [data-a="o"]').click();await changed(was);await kept();
    });
    await test('Upscale and revert',async()=>{const w=()=>s.get('[data-canvas-art]').evaluate(i=>i.naturalWidth),n=await w();let was=await src();await s.get('[data-dtf-upscale]').click();await changed(was);assert.equal(await w(),n*2);await kept();was=await src();await s.get('[data-dtf-upscale]').click();await changed(was);assert.equal(await w(),n)});
    const studio=async()=>{if(!await s.get('[data-rail-more-panel]').isVisible())await s.get('[data-rail-more]').click();await s.get('[data-rail-more-panel] [data-open-studio]').click();await s.get('.fs-ov #at').waitFor();await p.waitForTimeout(900)};
    const pix=()=>s.get('.fs-ov #cv').evaluate(c=>{const m=document.createElement('canvas');m.width=m.height=96;m.getContext('2d').drawImage(c,0,0,96,96);return m.toDataURL()});
    await test('Studio text, shape, duplicate, delete, layers, undo, redo',async()=>{
      await studio();const step=async a=>{await a();await p.waitForTimeout(500);return pix()};
      const o=await pix(),t=await step(()=>s.get('.fs-ov #at').click());assert.notEqual(o,t,'text');
      const u=await step(()=>s.get('.fs-ov #un').click());assert.equal(u,o,'undo');
      assert.notEqual(await step(()=>s.get('.fs-ov #re').click()),u,'redo');
      const layers=async()=>{await s.get('.fs-rail [data-tab="layers"]').click();return p.locator('.fs-ly').count()};
      const n=await layers();await s.get('.fs-rail [data-tab="elements"]').click();await s.get('.fs-ov #pn .fs-card').click();await p.waitForTimeout(400);assert.equal(await layers(),n+1,'shape');
      const order=()=>p.locator('.fs-ly span').allTextContents();const o1=await order();await s.get('.fs-ly [data-a="dn"]').click();await p.waitForTimeout(300);assert.notDeepEqual(await order(),o1,'layer order');
      await s.get('.fs-ov #dup').click();await p.waitForTimeout(400);assert.equal(await layers(),n+2,'duplicate');
      await s.get('.fs-ov #del').click();await p.waitForTimeout(400);assert.equal(await layers(),n+1,'delete');
      await s.get('.fs-ov #un').click();await p.waitForTimeout(400);assert.equal(await layers(),n+2,'undo delete');
      await p.screenshot({path:dir+'/studio-1440.png'});
      const was=await src();await s.get('.fs-ov #use').click();await changed(was);await kept();
    });
    await test('Second design untouched, then edited independently',async()=>{
      await p.locator('[data-designs] button').last().click();assert.deepEqual(await s.sizes(),[4,2,1]);assert.equal(await s.value('[data-notes]'),'');
      const was=await src();await studio();await s.get('.fs-ov #at').click();await p.waitForTimeout(400);await s.get('.fs-ov #use').click();await changed(was);assert.deepEqual(await s.sizes(),[4,2,1]);
      await p.locator('[data-designs] button').first().click();await kept();
    });
    await test('Preview colors and mockups',async()=>{
      await p.waitForTimeout(600);const m=()=>s.get('.mockup-product').getAttribute('src');const a=await m();await p.locator('[data-swatch]').nth(3).click();await p.waitForTimeout(500);assert.notEqual(await m(),a);
      assert.deepEqual(await p.locator('.mockup-product').evaluateAll(a=>a.map(i=>i.alt)),['Laptop','Glass','Mug','Tumbler','Phone Case','Van']);await p.locator('[data-swatch]').first().click();
    });
    await test('Delete artwork activates the other design',async()=>{await s.get('[data-canvas-delete]').click();assert.deepEqual(await s.sizes(),[4,2,1]);assert.equal(await s.text('[data-order-total]'),'Subtotal $1.19')});
  },
};
const responsive=list=>async b=>{
  for(const w of list){
    const s=await session(b,'responsive',{width:w}),{p,test}=s;
    await test('Page overflow and layout '+w,async()=>{await s.overflow();if([1440,768,390].includes(w))await p.screenshot({path:dir+'/product-'+w+'.png'})});
    await s.upload([await s.image('A.png',600,600,'image/png'),await s.image('B.png',600,600,'image/png')]);
    await test('Touch upload, sizing and totals '+w,async()=>{
      await s.tap('[data-designs] button');await s.fill('[data-size-w]',10);assert.equal(await s.text('[data-order-total]'),'Subtotal $10.73');
      await s.tap('[data-stepper="q:up"]');assert.equal(await s.text('[data-order-total]'),'Subtotal $20.72');await s.tap('[data-stepper="q:dn"]');assert.equal(await s.text('[data-order-total]'),'Subtotal $10.73');
      await s.tap('.size-tab[data-size-tab="popular"]');await s.get('[data-popular-select]').selectOption({index:1});assert.equal(await s.text('[data-order-total]'),'Subtotal $1.48');await s.fill('[data-size-w]',10);
      await s.tap('[data-canvas-zoom]');await s.tap('[data-canvas-zoom]');assert(!await s.disabled());await s.overflow();
      if([768,390].includes(w)){await s.shot('[data-sizes]','sizes-'+w);await s.shot('[data-editor]','editor-'+w)}
    });
    await test('Header spacing survives hide, resize and load '+w,async()=>{
      const pad=()=>p.evaluate(()=>parseFloat(getComputedStyle(document.querySelector('main')).paddingTop));
      await p.evaluate(()=>{document.documentElement.style.scrollBehavior='auto';scrollTo(0,0)});await p.waitForTimeout(400);const rest=await pad();assert(rest>100,'offset '+rest);
      await p.evaluate(()=>scrollTo(0,700));await p.waitForTimeout(100);await p.evaluate(()=>dispatchEvent(new Event('resize')));assert.equal(await pad(),rest);
      await p.waitForTimeout(500);await p.evaluate(()=>dispatchEvent(new Event('resize')));assert.equal(await pad(),rest);
      // The first control must be reachable below the header at the top of the page.
      await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(500);await p.locator('[data-designs] button').first().tap();return rest+'px';
    });
    await test('Accordion, guide and cart drawer '+w,async()=>{
      await s.tap('.pdp-acc-btn');await p.waitForTimeout(350);await s.fill('[data-dtf-calculator] [data-quantity]',50);assert.match(await s.text('[data-dtf-calculator] output'),/350\.00/);await s.overflow();
      if([768,390].includes(w)){await s.shot('.pdp-details','details-'+w);await s.shot('.media-split','application-'+w);await s.shot('#how-to-apply-uv-dtf','steps-'+w);await s.shot('.feature-tiles','surfaces-'+w)}
      await s.tap('[data-checkout-btn]');await p.waitForSelector('[data-fineyst-cart-drawer].is-open');await p.waitForTimeout(400);assert.equal((await s.text('[data-cart-drawer-subtotal]')).trim(),'$10.73');await s.overflow();await s.closeCart();await s.openCart();
      await p.waitForTimeout(600);if(w===390)await p.screenshot({path:dir+'/cart-390.png'});
    });
    await p.context().close();
  }
};
groups.responsiveA=responsive([1440,768,375,360]);groups.responsiveB=responsive([1366,1280,390]);
(async()=>{
  const browser=await chromium.launch({channel:'chrome'}),names=Object.keys(groups).filter(n=>!only.length||only.includes(n));
  try{
    const queue=[...names];
    await Promise.all([1,2,3].map(async()=>{for(let n;n=queue.shift();){const t=Date.now();
      try{await groups[n](browser)}catch(e){results.push({group:n,test:'Group completed',status:'FAIL',detail:e.message.slice(0,300)});console.log('FAIL',n,e.message.slice(0,400))}
      for(const c of browser.contexts())if(c.group===n)await c.close();console.log('done',n,Math.round((Date.now()-t)/1000)+'s')}}));
    const own=[...errors].filter(x=>/dtf-by-size\.js|design-(studio|tools)\.js|theme\.js|cart-drawer\.js|ReferenceError|Cannot (read|set)/.test(x));
    results.push({group:'console',test:'No uncaught theme script errors',status:own.length?'FAIL':'PASS',detail:own.join(' ')});if(own.length)console.log('FAIL console',own);
  }finally{await browser.close()}
  if(!only.length){
    results.sort((a,b)=>a.group.localeCompare(b.group));
    fs.writeFileSync(dir+'/browser.json',JSON.stringify({results,externalErrors:[...errors],network:[...network]},null,2)+'\n');
    fs.writeFileSync(dir+'/payloads.json',JSON.stringify({note:'SIMULATED in-memory cart and checkout. example.invalid artwork references.',...payloads},null,2)+'\n');
  }
  const f=results.filter(r=>r.status==='FAIL').length;console.log(results.length-f,'PASS',f,'FAIL');if(f)process.exitCode=1;
})();

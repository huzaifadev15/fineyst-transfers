// Run with NODE_PATH pointing to playwright-core. Targets a Shopify CLI localhost preview only.
// Do not create production Files, carts, checkouts, or paid AI requests.
const {chromium}=require('playwright-core');
const fs=require('node:fs');
const assert=require('node:assert/strict');
function pdfSample() {
 const stream='0 0 0 rg 15 15 100 75 re f\n';
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
   '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 216 144] /Resources <<>> /Contents 4 0 R >>',
   '<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream'];
 let src='%PDF-1.4\n',xref='xref\n0 5\n0000000000 65535 f \n';
 objects.forEach((body,i)=>{
   xref+=String(src.length).padStart(10,'0')+' 00000 n \n';
   src+=(i+1)+' 0 obj\n'+body+'\nendobj\n';
 });
 return Buffer.from(src+xref+'trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n'+src.length+'\n%%EOF');
}
const dir='tests/dtf-audit';
fs.mkdirSync(dir,{recursive:true});
const results=[],network=new Set(),errors=new Set();
const check=(test,pass,detail='')=>{results.push({test,status:pass?'PASS':'FAIL',detail});console.log(pass?'PASS':'FAIL',test,detail)};
const url='http://127.0.0.1:9292/products/dtf-transfers';
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try{
 const ctx=await b.newContext({viewport:{width:1440,height:960},hasTouch:true});
 const p=await ctx.newPage();
 let pendingDisabled=false, pendingValidated=false;
 p.on('pageerror',e=>errors.add((e.stack||e.message).split('\n').slice(0,3).join('\n').replace(/\?[^ )]+/g,'')));
 p.on('console',m=>{if(m.type()==='error')errors.add(m.text().split('?')[0].slice(0,160))});
 p.on('response',r=>{if(r.status()>=400)network.add(r.status()+' '+r.url().split('?')[0])});
 p.on('requestfailed',r=>network.add(r.failure().errorText+' '+r.url().split('?')[0].slice(0,150)));
 await ctx.route('**/*',async route=>{
   const req=route.request();
   if(req.method()==='POST' && req.url().endsWith('/apps/gang-sheet-builder/upload') && !pendingDisabled){
     try {
       [pendingDisabled,pendingValidated]=await p.evaluate(()=>{
         const root=document.querySelector('[data-dtf-order]');
         const disabled=root.querySelector('[data-checkout-btn]').disabled;
         try {root.dtfOrder.lines();return [disabled,false];}
         catch(e){return [disabled,/wait for all artwork/i.test(e.message)];}
       });
     } finally {await route.abort('blockedbyclient');}
     return;
   }
   if(req.method()!=='GET' && req.method()!=='HEAD')return route.abort('blockedbyclient');
   return route.continue();
 });
 p.setDefaultTimeout(6500);
 p.on('dialog',d=>d.dismiss());
 const get=s=>p.locator(s).first();
 const value=s=>get(s).inputValue();
 const text=s=>get(s).textContent();
 const click=async s=>get(s).click();
 const wait=t=>p.waitForTimeout(t);
 const upload=async file=>{await get('[data-upload-input]').setInputFiles(file);await wait(350)};
 const sample=async (name,w,h,format='png')=>({name,mimeType:'image/'+format,buffer:Buffer.from(await p.evaluate(({w,h,format})=>{
   const cv=document.createElement('canvas');cv.width=w;cv.height=h;
   const g=cv.getContext('2d');
   if(format==='jpeg'){g.fillStyle='#f7ebc4';g.fillRect(0,0,w,h)}
   g.scale(w/600,h/600);g.fillStyle='#0b3d2e';g.beginPath();g.arc(300,300,275,0,Math.PI*2);g.fill();
   g.fillStyle='#b6f000';g.font='bold 172px Arial';g.textAlign='center';g.fillText('DTF',300,352);
   g.font='bold 39px Arial';g.fillText('SAMPLE',300,420);
   return cv.toDataURL('image/'+format).split(',')[1];
 },{w,h,format}),'base64')});
 await p.goto(url+(url.includes('?')?'&':'?')+'country=US',{waitUntil:'domcontentloaded',timeout:60000});await wait(1800);
 console.log(await p.title(),await p.evaluate(()=>[typeof document.querySelector('[data-dtf-order]')?.dtfOrder,document.body.innerText.match(/Liquid error.{0,100}/g),document.body.innerText.split('\n').filter(s=>/24 hour/i.test(s)),[...document.scripts].filter(n=>n.src).map(n=>n.src.split('?')[0]).filter(src=>src.includes('dtf-'))]));
 check('Empty cart guard',await get('[data-checkout-btn]').isDisabled());
 const png=await sample('round.png',600,600),jpeg=await sample('wide.jpg',1200,600,'jpeg');
 const frame=async (width,tag)=>{
   await p.setViewportSize({width,height:width>800?960:844});
   await wait(380);
   const extra=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
   check(tag+' overflow '+width,extra<=1,String(extra));
   if([1440,390,768].includes(width))await p.screenshot({path:dir+'/'+tag+'-'+width+'.png'});
 };
 const widths=[1440,1366,1280,768,390,375,360];
 const snap=async tag=>{for(const w of widths)await frame(w,tag);await p.setViewportSize({width:1440,height:960});};
 const test=async(name,fn)=>{
   try{await fn();check(name,true)}
   catch(e){check(name,false,String(e.message).slice(0,230));}
 };
 const fill=async(s,n)=>get(s).fill(String(n));
 const w='[data-size-w]',h='[data-size-h]',q='[data-size-qty]',total='[data-order-total]',art='[data-canvas-art]';
 const sizes=async()=>Promise.all([value(w),value(h),value(q)]).then(a=>a.map(Number));
 const active=()=>get(art).getAttribute('src');
 const edited=async previous=>p.waitForFunction(src=>document.querySelector('[data-canvas-art]').src!==src,previous,{timeout:18000});
 await test('Gallery',async()=>{
   await p.locator('[data-gallery-thumb]').nth(1).click();
   assert(await p.locator('[data-gallery-slide]').nth(1).evaluate(el=>el.classList.contains('is-active')));
 });
 await test('Popup pricing and invalid quantity',async()=>{
   await click('[data-fy-calc-open]');
   await fill('#fyc-w',10);await fill('#fyc-h',10);await fill('#fyc-q',15);
   assert.match(await text('#fyc-sub'),/88\.80/);
   await fill('#fyc-q',1.5);
   assert(await get('#fyc-cta').isDisabled());
   await click('#fyc-close');
 });
 await test('Recommendations carousel',async()=>{
   assert(await get('.pdp-upsell-card').getAttribute('href'));
   await click('[data-upsell-next]');await wait(600);
   assert(await get('[data-upsell-track]').evaluate(el=>el.scrollLeft>0));
 });
 await test('Reviews next and previous',async()=>{
   await click('[data-rv-next]');await wait(400);
   assert(await get('.rv-item[data-page="2"]').isVisible());
   await click('[data-rv-prev]');assert(await get('.rv-item[data-page="1"]').isVisible());
 });
 await test('Calculator accordion',async()=>{
   await click('.pdp-acc-btn');await wait(400);
   await fill('[data-dtf-calculator] [data-quantity]',50);
   assert.match(await text('[data-dtf-calculator] output'),/259\.00/);
   await fill('[data-dtf-calculator] [data-width]',23);
   assert.match(await text('[data-dtf-calculator] output'),/22/);
   await fill('[data-dtf-calculator] [data-width]',10);
   await click('.pdp-acc-btn');
 });
 await test('Shipping and rewards copy',async()=>{
   const page=await get('body').innerText();
   assert(!page.split('\n').some(s=>/24.?hour/i.test(s)&&!/gang sheets/i.test(s)));
   assert(!await p.locator('[data-cashback-amount]').count());
 });
 await test('Invalid image and removal',async()=>{
   await upload({name:'corrupt.png',mimeType:'image/png',buffer:Buffer.from('not an image')});
   assert(await get('[data-checkout-btn]').isDisabled());
   assert(await get('.upload-file-err').count());
   await click('.upload-file-remove');
 });
 await test('Oversize file guard',async()=>{
   await get('[data-upload-input]').evaluate(input=>{
     const files=new DataTransfer();
     files.items.add(new File([new Uint8Array(20*1024*1024+1)],'large.png',{type:'image/png'}));
     input.files=files.files;
     input.dispatchEvent(new Event('change'));
   });
   await wait(100);
   assert.match(await text('.upload-file-err'),/20 MB/);
   assert(await get('[data-checkout-btn]').isDisabled());
   await click('.upload-file-remove');
 });
 await p.evaluate(()=>{document.documentElement.style.scrollBehavior='auto';window.scrollTo(0,0)});
 await wait(600);

 await snap('product');
 await test('Transparent blank file rejected',async()=>{
   await upload({name:'empty.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="50" height="50"/>')});
   assert.match(await text('.upload-file-err'),/transparent/);
   await click('.upload-file-remove');
 });
 await upload(png);
 await wait(650);
 console.log('UPLOAD',await text('[data-order-status]'),await text('[data-upload-file-list]'), await text('[data-order-total]'));
 await get('[data-editor]').evaluate(el=>window.scrollTo(0,el.getBoundingClientRect().top+scrollY-180));await wait(450);
 await snap('editor');
 await test('PNG transparency and failed upload guard',async()=>{
   assert(await get(art).evaluate(img=>{
     const c=document.createElement('canvas'),ctx=c.getContext('2d');
     ctx.drawImage(img,0,0);return img.naturalWidth===600&&ctx.getImageData(0,0,1,1).data[3]===0;
   }));
   assert(await get('[data-checkout-btn]').isDisabled());
   assert((await text('[data-order-status]')).includes('Design 1'));
 });
 check('Pending upload disables CTA and rejects revalidation',pendingDisabled&&pendingValidated);
 await test('Swatches and preview color isolation',async()=>{
   const original=await active();
   const swatch=p.locator('[data-swatch]').nth(1);
   await swatch.click();await wait(350);
   const before=await get('.mockup-product').getAttribute('src');
   await p.locator('[data-swatch]').nth(3).click();await wait(300);
   assert.notEqual(before,await get('.mockup-product').getAttribute('src'));
   assert.equal(await get('[data-mockup-art]').getAttribute('src'),original);
   assert.equal(await get('[data-mockup-art]').evaluate(img=>getComputedStyle(img).mixBlendMode),'normal');
 });
 await test('Zoom and touch',async()=>{
   await p.setViewportSize({width:375,height:844});
   await get('[data-canvas-zoom]').tap();
   assert(await get('[data-canvas]').evaluate(el=>el.classList.contains('is-zoomed')));
   await get('[data-canvas-zoom]').tap();
 });
 await p.setViewportSize({width:1440,height:960});
 await test('All popular fits on square art',async()=>{
   await fill(w,10);
   const options=await get('[data-popular-select]').evaluate(el=>[...el.options].slice(1).map(o=>o.text.match(/[\d.]+/g).slice(0,2).map(Number)));
   for(const [i,pair] of options.entries()){
     await click('.size-tab[data-size-tab="popular"]');
     await get('[data-popular-select]').selectOption({index:i+1});
     const side=Math.min(...pair);
     assert.deepEqual(await sizes(),[side,side,1]);
     assert.equal(await p.locator('[data-size-row]').count(),1);
     if(pair[0]!==pair[1])assert.match(await text('[data-size-message]'),/proportions/);
   }
 });
 await test('Dimension and quantity rejection',async()=>{
   for(const [selector,values] of [[w,['',0,-1,22.01,1.001]],[h,[0,-2,23]],[q,['',0,-2,1.5]]]){
     for(const n of values){
       await fill(selector,n);await get(selector).blur();
       assert(await get(total).isHidden(),selector+' '+n);
       assert(await get('[data-size-message]').isVisible());
       await fill(selector,selector===q?1:10);
     }
   }
   await fill(w,4.18);assert.deepEqual(await sizes(),[4.18,4.18,1]);
   await get(w).focus();await p.keyboard.press('Control+a');await p.keyboard.insertText('23.75');await get(w).blur();
   assert(await get(total).isHidden());
   await get(w).focus();await p.keyboard.press('Control+a');await p.keyboard.press('Backspace');
   await p.keyboard.insertText('not-a-number');await get(w).blur();
   assert(await get(total).isHidden());
   await fill(w,22);await click('[data-stepper="w:up"]');assert.equal(+await value(w),22);
   await click('[data-stepper="w:dn"]');assert.equal(+await value(w),21.75);
   await click('[data-stepper="q:dn"]');assert.equal(+await value(q),1);
 });
 await fill(w,10);await fill(q,1);
 await test('Intentional second size, active row and removal',async()=>{
   await click('[data-size-add]');
   assert.equal(await p.locator('[data-size-row]').count(),2);
   await click('.size-tab[data-size-tab="popular"]');
   await get('[data-popular-select]').selectOption({index:1});
   assert.deepEqual(await p.locator(w).evaluateAll(a=>a.map(e=>+e.value)),[10,2]);
   assert.equal(await text(total),'Subtotal $7.76');
   await p.locator('[data-size-remove]').last().click();
   assert.equal(await text(total),'Subtotal $7.39');
 });
 await get('[data-notes-toggle]').check();await fill('[data-notes]','Design A');
 await get('.precut-label input').check();
 await upload(jpeg);
 await test('Two designs $7.76, JPG, notes and pre-cut',async()=>{
   assert.deepEqual(await sizes(),[4,2,1]);
   assert.equal(await text(total),'Subtotal $7.76');
   assert.equal(await value('[data-notes]'),'');
   assert(!await get('.precut-label input').isChecked());
   await get('[data-notes-toggle]').check();await fill('[data-notes]','Design B');
   await get('[data-designs] button').click();
   assert.deepEqual(await sizes(),[10,10,1]);
   assert.equal(await value('[data-notes]'),'Design A');
   assert(await get('.precut-label input').isChecked());
   await p.locator('[data-designs] button').last().click();
   assert.equal(await value('[data-notes]'),'Design B');
   await click('[data-designs] button');
 });
 await test('Quantity discount per design',async()=>{
   const expected={1:'7.76',15:'89.17',50:'259.37',100:'444.37',250:'925.37'};
   for(const [n,t] of Object.entries(expected)){await fill(q,n);assert.equal(await text(total),'Subtotal $'+t)}
 });
 await fill(q,1);
 for(const width of widths){
   await p.setViewportSize({width,height:width>800?960:844});
   await test('Multi-design size controls '+width,async()=>{
     await get('[data-stepper="q:up"]').tap();
     assert.equal(await text(total),'Subtotal $15.15');
     await get('[data-stepper="q:dn"]').tap();
     assert.equal(await text(total),'Subtotal $7.76');
     assert(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
     if([1440,390,768].includes(width)){
       await get('[data-sizes]').evaluate(el=>window.scrollTo(0,el.getBoundingClientRect().top+scrollY-180));
       await wait(500);
       await p.screenshot({path:dir+'/sizes-'+width+'.png'});
       if(width!==768){
         await get(total).evaluate(el=>el.scrollIntoView({block:'center'}));
         await wait(500);
         await p.screenshot({path:dir+'/subtotal-'+width+'.png'});
       }
     }
   });
 }
 await p.setViewportSize({width:1440,height:960});
 await fill(q,15);
 const apply=async tool=>{
   const before=await active();
   await click('[data-edit-tool="'+tool+'"]');
   if(tool==='swap'){
     await click('#pal .de-pc:not(.de-chk)');await click('#pre .de-pc');await click('.de-m #go');
   }
   if(tool==='erase'){
     await click('.de-m #cw canvas');
     await click('.de-m [data-a="u"]');await click('.de-m [data-a="r"]');
   }
   if(tool==='filters')await p.getByText('Sepia',{exact:true}).first().click();
   if(tool==='text')await click('.de-m #at');
   await click('.de-m [data-a="o"]');await edited(before);await wait(300);
   assert.deepEqual(await sizes(),[10,10,15]);assert.equal(await value('[data-notes]'),'Design A');
 };
 for(const tool of ['swap','erase','filters','crop','text']){
   await test(tool+' export and size retention',()=>apply(tool));
   if(await get('.de-x').isVisible())await click('.de-x');
 }
 await test('2x upscale and revert',async()=>{
   const pixels=()=>get(art).evaluate(el=>el.naturalWidth);
   const before=await pixels();
   await click('[data-dtf-upscale]');await wait(700);
   assert.equal(await pixels(),before*2);assert.deepEqual(await sizes(),[10,10,15]);
   await click('[data-dtf-upscale]');await wait(500);assert.equal(await pixels(),before);
 });
 await test('Design Studio, add text, undo/redo and Use Design',async()=>{
   const before=await active();
   await click('[data-rail-more]');await click('[data-rail-more-panel] [data-open-studio]');
   await get('.fs-ov #at').waitFor();await wait(750);
   const pixels=()=>get('.fs-ov #cv').evaluate(canvas=>{
     const small=document.createElement('canvas');
     small.width=small.height=128;
     small.getContext('2d').drawImage(canvas,0,0,128,128);
     return small.toDataURL();
   });
   const original=await pixels();
   await click('.fs-ov #at');await wait(750);/* the text font downloads on first use */for(let i=0;i<30&&await pixels()===original;i++)await wait(250);
   const withText=await pixels();
   await click('.fs-ov #un');await wait(750);
   const undone=await pixels();
   await click('.fs-ov #re');await wait(750);
   const restored=await pixels();
   check('Studio undo/redo pixel changes',original!==withText&&undone===original&&restored!==undone);
   await click('.fs-ov #use');
   await edited(before);await wait(700);
   assert.deepEqual(await sizes(),[10,10,15]);assert.equal(await value('[data-notes]'),'Design A');
   assert(await get('.precut-label input').isChecked());
 });
 await test('Remove and replace with SVG',async()=>{
   await click('[data-canvas-delete]');
   assert.deepEqual(await sizes(),[4,2,1]);
   await upload({name:'sample.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="300"><rect width="500" height="250" fill="green"/></svg>')});
   assert.deepEqual(await sizes(),[2,1,1]);
 }); await test('Crop to a different aspect ratio',async()=>{
   const before=await active();
   await click('[data-edit-tool="crop"]');
   const corner=await get('.de-crop [data-h="se"]').boundingBox();
   await p.mouse.move(corner.x+6,corner.y+6);await p.mouse.down();
   await p.mouse.move(corner.x-90,corner.y+6,{steps:10});await p.mouse.up();
   await click('.de-m [data-a="o"]');await edited(before);
   const [nw,nh]=await sizes();
   assert(nw<2&&nh<=1);
   assert.match(await text('[data-size-message]'),/proportions changed/);
 });
 await test('PDF local rendering and print dimensions',async()=>{
   await upload({name:'sample.pdf',mimeType:'application/pdf',buffer:pdfSample()});
   await p.waitForFunction(()=>document.querySelector('[data-canvas-art]').naturalWidth===900,null,{timeout:16000});
   assert.deepEqual(await sizes(),[3,2,1]);
   assert(await get('[data-checkout-btn]').isDisabled());
 });
 await test('Multiple files in one selection',async()=>{
   await upload([png,jpeg]);
   await p.locator('[data-designs] button').last().click();
   assert.deepEqual(await sizes(),[4,2,1]);
   await p.locator('[data-designs] button').nth(-2).click();
   assert.deepEqual(await sizes(),[2,2,1]);
 });
 await test('Replace file in place and keep size, quantity and notes',async()=>{
   await fill(w,10);await fill(q,15);await get('[data-notes-toggle]').check();await fill('[data-notes]','Replace me');
   const count=await p.locator('[data-designs] button').count();
   const chooser=p.waitForEvent('filechooser');
   await p.locator('[aria-label="Replace round.png"]').last().click();
   const before=await active();
   await (await chooser).setFiles(await sample('new.png',900,900));await edited(before);
   assert.equal(await p.locator('[data-designs] button').count(),count);
   assert.deepEqual(await sizes(),[10,10,15]);assert.equal(await value('[data-notes]'),'Replace me');
 });
 const localErrors=[...errors].filter(x=>/dtf-by-size\.js|design-(studio|tools)\.js|theme\.js|cart-drawer\.js|ReferenceError|Cannot (read|set)/.test(x));
 check('No uncaught theme script errors',!localErrors.length,localErrors.join(' '));
 if(results.some(r=>r.status==='FAIL'))process.exitCode=1;


 } finally {
   console.log('errors',Array.from(errors).slice(0,8),'network',Array.from(network).slice(0,12));
   fs.writeFileSync(dir+'/browser.json',JSON.stringify({results,errors:[...errors],network:[...network]},null,2));
   await b.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1});

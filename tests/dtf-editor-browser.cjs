// DTF Transfers by Size editor checks. Run one group per process to keep memory low:
//   node tests/dtf-editor-browser.cjs polish|order|dialog|sticky|widths-a|widths-b|widths-c|widths-l
// Add "uv" for the UV DTF page (every group except order, which tests/uv-editor-browser.cjs covers).
// Needs NODE_PATH with playwright-core and the theme preview on port 9292. Nothing is uploaded or ordered.
const fs=require('node:fs'),assert=require('node:assert/strict');
const lib=require('./dtf-editor-lib.cjs'),{chromium,art,upload}=lib;
const group=process.argv[2],uv=process.argv[3]==='uv',out=__dirname+(uv?'/uv-editor-audit':'/dtf-editor-audit'),dir=out+'/after';
const open=(b,o={})=>lib.open(b,{...o,page:uv?lib.uvUrl:lib.url});
const P=uv?{cats:['Drinkware','Laptop & Phone','Packaging','Vehicles'],names:['Tumbler Logo','Mug Logo','Glass Logo','Water Bottle Label','Laptop Lid','Phone Case Back','Packaging Seal','Name Label','Box Decal','Vehicle Decal'],pick:['Drinkware','Mug Logo',3],tile:['Mug',3]}
 :{cats:['Adult','Youth','Toddler','Hoodies','Accessories'],names:['Full Front','Full Back','Left Chest','Center Chest','Sleeve','Pocket','Cap','Tote Bag','Apron'],pick:['Adult','Left Chest',4],tile:['Cap',2.5]};
fs.mkdirSync(dir,{recursive:true});
let bad=0,cleanup=null;const results=[];
const test=async(name,fn)=>{
  try{const d=await fn();results.push({name,status:'PASS',detail:d});console.log('PASS',name,d===undefined?'':JSON.stringify(d))}
  catch(e){await cleanup?.();bad++;results.push({name,status:'FAIL',detail:e.message});console.log('FAIL',name,e.message.split('\n').slice(0,6).join(' ').slice(0,400))}
};
const txt=(p,s)=>p.locator(s).first().textContent();
const val=(p,s)=>p.locator(s).first().inputValue();
const rows=p=>p.evaluate(()=>[...document.querySelectorAll('[data-size-row]')].map(r=>['w','h','qty'].map(k=>+r.querySelector('[data-size-'+k+']').value)));
const row=(p,i)=>p.locator('[data-size-row]').nth(i);
const overflow=p=>p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
const useSize=async(p,cat,place)=>{
  await p.locator('.size-guide [data-sizes-open]').click();
  await p.locator('[data-ed-cat="'+cat+'"]').click();
  await p.locator('[data-preset="'+cat+'"]',{has:p.locator('h3',{hasText:new RegExp('^'+place+'$')})}).locator('[data-use-size]').click();
};
const groups={
 async polish(b){
  // Entries with the same box, so they always share a print size: [category, placement] picked, then [category, placement] that must stay free.
  const [A,B]=uv?[['Drinkware','Mug Logo'],['Drinkware','Glass Logo']]:[['Adult','Full Front'],['Adult','Full Back']];
  const entry=(p,[cat,place])=>p.locator('[data-preset="'+cat+'"]',{has:p.locator('h3',{hasText:new RegExp('^'+place+'$')})});
  const marked=p=>p.evaluate(()=>[...document.querySelectorAll('[data-preset].is-current')].map(e=>e.querySelector('h3').textContent+' | '+e.querySelector('[data-use-size]').textContent));
  const list=async(p,cat)=>{await p.locator('.size-guide [data-sizes-open]').click();await p.locator('[data-ed-cat="'+cat+'"]').click()};
  let p=await open(b);await upload(p,await art(p,'square.png',3000,3000));
  await test('Only the picked placement is marked; the same size elsewhere can still be picked',async()=>{
   await list(p,A[0]);assert.deepEqual(await marked(p),[],'nothing picked yet');await entry(p,A).locator('[data-use-size]').click();const size=await rows(p),money=await txt(p,'[data-order-total]');
   await list(p,A[0]);assert.deepEqual(await marked(p),[A[1]+' | Selected Size']);const other=entry(p,B).locator('[data-use-size]');assert.equal(await other.textContent(),'Use This Size');assert(await other.isEnabled());assert.equal(await p.locator('[data-use-size]:text-is("Selected Size")').count(),1);
   await other.click();assert.deepEqual(await rows(p),size);assert.equal(await txt(p,'[data-order-total]'),money);await list(p,A[0]);assert.deepEqual(await marked(p),[B[1]+' | Selected Size']);await p.keyboard.press('Escape');
  });
  await test('Typing a size clears the mark; each design and size row keeps its own; cart lines carry no placement',async()=>{
   await p.locator('[data-size-add]').click();await row(p,1).locator('[data-size-w]').fill('2');await list(p,A[0]);assert.deepEqual(await marked(p),[]);await p.keyboard.press('Escape');
   await row(p,0).locator('[data-size-qty]').focus();await list(p,A[0]);assert.deepEqual(await marked(p),[B[1]+' | Selected Size']);await p.keyboard.press('Escape');
   await row(p,0).locator('[data-size-w]').fill('2.5');await list(p,A[0]);assert.deepEqual(await marked(p),[]);await p.keyboard.press('Escape');
   const keys=await p.evaluate(()=>Object.keys(document.querySelector('[data-dtf-order]').dtfOrder.lines()[0]).sort().join());assert.equal(keys,'artworkUrls,baseUnitPrice,customPrice,film,imageCount,notes,preCut,previewUrl,printId,productTitle,quantity,size,tierSchedule,unitPrice,variantId');
  });
  await test('The discount rule is explained once, in the pricing panel, at every height',async()=>{
   const n=await p.evaluate(()=>(document.querySelector('[data-dtf-order]').innerText.match(/not combined/g)||[]).length);assert.equal(n,1);assert(await p.locator('.ed-order .discount-sub').isVisible());assert.equal(await p.locator('[data-ed-qty]').getAttribute('aria-describedby'),await p.locator('.discount-sub').getAttribute('id'));
   await p.setViewportSize({width:1280,height:700});assert(await p.locator('.discount-sub').isVisible());
  });
  await test('No page errors',async()=>assert.deepEqual(p.errors,[]));await p.context().close();
  for(const [width,height] of [[390,844],[320,640],[844,390],[667,375]]){
   p=await open(b,{width,height});let fail=true;await p.route('**/apps/gang-sheet-builder/upload',r=>fail?r.fulfill({status:500,json:{error:'x'}}):r.fulfill({json:{url:'https://example.invalid/r.png'}}));
   const side=width>height,name=width+'x'+height+' ';
   if(side)await test(name+'header is one slim row that scrolls away, and comes back after editing',async()=>{
    const head=()=>p.evaluate(()=>{const h=document.querySelector('.site-header'),r=h.getBoundingClientRect();return {pos:getComputedStyle(h).position,h:Math.round(r.height),b:Math.round(r.bottom),bar:document.querySelector('.topbar').offsetHeight>0,tabs:document.querySelector('.capsule-tabs-wrap').offsetHeight>0}});
    const a=await head();assert(a.pos==='fixed'&&a.bar&&a.tabs);fail=false;await upload(p,await art(p,'ok.png',1200,1200));
    const z=await head();assert.equal(z.pos,'absolute');assert(!z.bar&&!z.tabs&&z.h<=46&&z.b<=0,JSON.stringify(z));
    const room=await p.evaluate(()=>innerHeight-document.querySelector('[data-ed-bar]').offsetHeight);assert(room>=height*.8,'free height '+room);
    await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await p.waitForTimeout(200);const t=await p.evaluate(()=>[document.querySelector('.site-header').getBoundingClientRect().bottom,document.querySelector('.ed-tabs').getBoundingClientRect().top]);assert(t[1]>=t[0]&&t[1]-t[0]<30,'tabs under header '+t);await p.screenshot({path:dir+'/landscape-top-'+width+'.png'});
    await p.locator('.editor-canvas-wrap').evaluate(e=>scrollTo({top:e.getBoundingClientRect().top+scrollY-4,behavior:'instant'}));await p.waitForTimeout(200);const c=await p.locator('[data-canvas]').boundingBox();assert(c.y>=0&&c.y+c.height<=room,'whole artwork visible '+JSON.stringify(c)+room);await p.screenshot({path:dir+'/landscape-art-'+width+'.png'});
    for(const s of ['.edit-tools [data-open-studio]','[data-ed-zoom="1"]','[data-size-w]','[data-ed-qty]','[data-ed-add]'])await p.locator(s).first().click({trial:true});
    await p.locator('[data-canvas-delete]').click();await p.waitForTimeout(250);const y=await head();assert(y.pos==='fixed'&&y.bar&&y.tabs,'header restored');
    await upload(p,await art(p,'turn.png',900,900));await p.setViewportSize({width:height,height:width});await p.waitForTimeout(300);assert.equal((await head()).pos,'fixed');await p.setViewportSize({width,height});await p.waitForTimeout(300);assert.equal((await head()).pos,'absolute');await p.locator('[data-canvas-delete]').click();await p.waitForTimeout(300);
    const off=await p.evaluate(()=>[parseFloat(getComputedStyle(document.querySelector('main')).paddingTop),document.querySelector('.capsule-tabs-wrap').getBoundingClientRect().bottom-document.querySelector('.site-header').getBoundingClientRect().top]);assert(off[0]>=off[1],'page starts below the header after rotating '+off);fail=true;return {header:z.h,free:room};
   });
   await test(name+'a failed upload is explained above the cart button and leads to the file',async()=>{
    fail=false;await upload(p,await art(p,'one.png',900,900));assert(!await p.locator('[data-ed-bar-alert]').isVisible());
    fail=true;await upload(p,await art(p,'two.png',900,900));await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await p.waitForTimeout(250);
    const alert=p.locator('[data-ed-bar-alert]'),fix=p.locator('[data-ed-bar-fix]');assert(await alert.isVisible());assert.match(await alert.textContent(),/^Design 2 did not upload\./);assert(await p.locator('[data-ed-bar-add]').isDisabled());assert.equal(await p.locator('[data-ed-bar-add]').getAttribute('aria-describedby'),await alert.getAttribute('id'));
    assert((await fix.boundingBox()).height>=44);assert(await overflow(p)<=0);const t=await alert.boundingBox(),n=await p.locator('[data-ed-bar-add]').boundingBox();assert(t.y+t.height<=n.y+1||t.x+t.width<=n.x+1,'overlap');await p.screenshot({path:dir+'/failed-bar-'+width+'.png'});
    await fix.focus();await p.keyboard.press('Enter');await p.waitForTimeout(500);assert(await p.evaluate(()=>document.activeElement.matches('.upload-file-item.is-error [data-file-action=retry]')),'focus on Retry');
    const r=await p.locator('.upload-file-item.is-error').boundingBox(),head=await p.evaluate(()=>Math.max(0,document.querySelector('.site-header').getBoundingClientRect().bottom)),bar=await p.locator('[data-ed-bar]').boundingBox();assert(r.y>=head&&r.y+r.height<=(bar?.y??height),'row in view '+JSON.stringify([r,head,bar]));await p.screenshot({path:dir+'/failed-file-'+width+'.png'});
    fail=false;await p.keyboard.press('Enter');await p.waitForFunction(()=>!document.querySelector('[data-dtf-order]').dtfOrder.state().designs.some(d=>d.pending||d.failed));await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await p.waitForTimeout(250);assert(!await alert.isVisible());assert(!await p.locator('[data-ed-bar-add]').isDisabled());
   });
   await test(name+'size list scrolls to its last entry while the page behind stays still',async()=>{
    await p.locator('[data-ed-tab-btn=guide]').click();await p.locator('.size-guide [data-sizes-open]').click();const y=await p.evaluate(()=>scrollY);const last=p.locator('[data-preset="'+P.cats[0]+'"] [data-use-size]').last();
    await last.scrollIntoViewIfNeeded();const r=await last.boundingBox();assert(r.y>=0&&r.y+r.height<=height,JSON.stringify(r));const c=await p.locator('[data-sizes-dialog] [data-ed-close]').boundingBox();assert(c.y>=0&&c.y+c.height<=height,'close button stays in view');
    assert(await p.evaluate(()=>document.querySelector('[data-ed-presets]').scrollTop)>0);assert.equal(await p.evaluate(()=>scrollY),y);await last.click();assert(!await p.locator('[data-sizes-dialog]').isVisible());
   });
   await test(name+'no page errors',async()=>assert.deepEqual(p.errors,[]));await p.context().close();
  }
 },
 async order(b){
  const p=await open(b);
  await test('Editor parts are hidden before upload',async()=>{
    assert(!await p.locator('.discount-card').isVisible());assert(!await p.locator('.size-guide').isVisible());assert(!await p.locator('[data-ed-bar]').isVisible());
    assert(await p.locator('.pdp-form').isVisible());assert(await p.locator('.pdp-media').isVisible());
  });
  const blocks=await p.evaluate(()=>[...document.querySelector('.pdp-info').children].filter(e=>e.offsetHeight).map(e=>e.classList[0]));
  await upload(p,await art(p,'square.png',3000,3000));
  await test('10 x 10 prices match the approved table',async()=>{
    assert.deepEqual(await rows(p),[[10,10,1]]);
    for(const [q,t] of [[1,'7.39'],[15,'88.80'],[50,'259.00'],[100,'444.00'],[250,'925.00']]){
      await p.locator('[data-ed-qty]').fill(String(q));
      assert.equal(await txt(p,'[data-order-total]'),'Subtotal $'+t);assert.equal(await txt(p,'[data-size-total]'),'$'+t);assert.equal((await rows(p))[0][2],q);
    }
  });
  await test('Tier buttons and steppers set the same quantity as Step 2',async()=>{
    await p.locator('[data-ed-chips] [data-qty="50"]').click();assert.equal((await rows(p))[0][2],50);
    assert.equal(await txt(p,'[data-ed-line-off]'),'30% off');assert.equal(await p.locator('.tier-row.is-active .tier-qty').textContent(),'50-99');
    assert.equal(await p.locator('[data-ed-chips] [aria-pressed=true]').getAttribute('data-qty'),'50');
    await p.locator('[data-ed-step="-1"]').click();assert.equal((await rows(p))[0][2],49);
    assert.match(await p.locator('.tier-row.is-active [data-tier-hint]').textContent(),/Add 1 more to this line to reach 30% off/);
    await row(p,0).locator('[data-size-qty]').fill('100');assert.equal(await val(p,'[data-ed-qty]'),'100');
  });
  await test('Empty or invalid quantity blocks the cart',async()=>{
    await p.locator('[data-ed-qty]').fill('');assert(await p.locator('[data-checkout-btn]').isDisabled());assert.equal(await p.locator('[data-ed-qty]').getAttribute('aria-invalid'),'true');
    await p.locator('[data-ed-qty]').fill('1');assert(!await p.locator('[data-checkout-btn]').isDisabled());
  });
  await test('Manual, Popular and Size Guide give the same price for the same size',async()=>{
    const seen=[];const read=async()=>seen.push([...(await rows(p))[0],await txt(p,'[data-size-price]')].join());
    const reset=()=>row(p,0).locator('[data-size-w]').fill('5');
    for(const [size,cat,place,option] of [[4,'Adult','Left Chest','4″ × 4″ — Left-Chest Logo'],[8,'Adult','Center Chest','8″ × 8″ — Medium Front Print'],[11,'Hoodies','Full Front','11″ × 11″ — Adult Full Front']]){
      seen.length=0;
      await row(p,0).locator('[data-size-w]').fill(String(size));await read();await reset();
      await p.locator('.size-tab[data-size-tab=popular]').click();await p.locator('[data-popular-select]').selectOption({label:option});await read();await reset();
      await useSize(p,cat,place);await read();
      assert.equal(new Set(seen).size,1,seen.join(' | '));
    }
    return seen[0];
  });
  await test('Use This Size keeps quantity, pre-cut and the other rows, and never duplicates a size',async()=>{
    await p.locator('[data-ed-qty]').fill('15');await p.locator('.precut-label input').check();
    await p.locator('[data-size-add]').click();await row(p,1).locator('[data-size-w]').fill('3');await row(p,1).locator('[data-size-qty]').fill('7');
    await useSize(p,'Accessories','Cap');
    assert.deepEqual(await rows(p),[[11,11,15],[2.5,2.5,7]]);assert(await p.locator('.precut-label input').isChecked());
    await useSize(p,'Hoodies','Full Front');
    assert.deepEqual(await rows(p),[[11,11,15],[2.5,2.5,7]]);
    assert.match(await txt(p,'[data-ed-live]'),/already in this design/);assert(await row(p,0).evaluate(e=>e.hasAttribute('data-current')));
  });
  await test('Designs keep their own sizes, notes and options',async()=>{
    await p.locator('[data-notes-toggle]').check();await p.locator('[data-notes]').fill('Note one');
    await upload(p,await art(p,'tall.png',1500,3000),await art(p,'wide.png',3000,1000));
    assert.equal(await p.locator('[data-designs] button').count(),3);
    await p.locator('[data-designs] button').nth(1).click();
    assert(!await p.locator('[data-notes-toggle]').isChecked());assert(!await p.locator('.precut-label input').isChecked());
    await useSize(p,'Adult','Full Front');assert.deepEqual(await rows(p),[[7,14,1]]);
    await p.locator('[data-designs] button').nth(2).click();
    await useSize(p,'Adult','Full Front');assert.deepEqual(await rows(p),[[11,3.67,1]]);
    await p.locator('[data-designs] button').nth(0).click();
    assert.deepEqual(await rows(p),[[11,11,15],[2.5,2.5,7]]);assert.equal(await val(p,'[data-notes]'),'Note one');assert(await p.locator('.precut-label input').isChecked());
  });
  await test('Subtotal is the sum of separate lines, with no combined discount',async()=>{
    const lines=await p.evaluate(()=>document.querySelector('[data-dtf-order]').dtfOrder.lines().map(l=>[l.size,l.quantity,l.unitPrice,l.baseUnitPrice,l.notes,l.preCut]));
    const cents=lines.reduce((n,l)=>n+Math.round(l[2]*100)*l[1],0);
    assert.equal(await txt(p,'[data-order-total]'),'Subtotal $'+(cents/100).toFixed(2));
    assert.equal(lines.length,4);assert.equal(await txt(p,'[data-ed-total-qty]'),'Total quantity: 24');
    for(const l of lines)assert(l[1]>=15?l[2]<l[3]:l[2]===l[3]);
    return lines;
  });
  await test('Garment tiles show the active artwork at its real proportions',async()=>{
    await p.locator('[data-designs] button').nth(1).click();
    const d=await p.evaluate(()=>({art:document.querySelector('[data-canvas-art]').src,tiles:[...document.querySelectorAll('[data-mockup]:not([hidden])')].map(m=>{const i=m.querySelector('[data-mockup-art]');return [m.dataset.name,m.querySelector('[data-mockup-size]').textContent,i.src,getComputedStyle(i).objectFit]})}));
    assert.equal(d.tiles.length,6);for(const t of d.tiles){assert.equal(t[2],d.art);assert.equal(t[3],'contain')}
    const r=await p.locator('[data-canvas-art]').evaluate(i=>i.clientWidth/i.clientHeight);assert(Math.abs(r-.5)<.01,String(r));
    return d.tiles.map(t=>t.slice(0,2).join(' '));
  });
  await test('Garment color changes the preview only',async()=>{
    const snap=()=>p.evaluate(()=>[document.querySelector('.mockup-product').src.length+document.querySelector('.mockup-product').src.slice(-80),document.querySelector('[data-canvas-art]').src,document.querySelector('[data-mockup-art]').src,JSON.stringify(document.querySelector('[data-dtf-order]').dtfOrder.lines())]);
    for(const name of ['Black','Grey','Red','Blue','White']){const a=await snap();await p.locator('[data-swatch][title="'+name+'"]').click();const z=await snap();assert.notEqual(a[0],z[0]);assert.deepEqual(a.slice(1),z.slice(1));assert.equal(await p.locator('[data-swatch][title="'+name+'"]').getAttribute('aria-pressed'),'true')}
    await p.locator('[data-custom-toggle]').click();const a=await snap();await p.locator('[data-color-hex]').fill('#7c3aed');await p.locator('[data-color-hex]').press('Enter');await p.waitForTimeout(200);assert.notEqual(a[0],(await snap())[0]);
    await p.keyboard.press('Escape');
  });
  await test('Background preview, zoom, pan and fit',async()=>{
    const bg=()=>p.locator('[data-canvas]').evaluate(e=>getComputedStyle(e).backgroundColor+getComputedStyle(e).backgroundImage.slice(0,6));
    const seen=[await bg()];await p.locator('[data-ed-bg="#1A1A1A"]').click();seen.push(await bg());await p.locator('[data-ed-bg="#FFFFFF"]').click();seen.push(await bg());
    await p.locator('[data-ed-bg-custom]').fill('#ff0000');seen.push(await bg());assert.equal(new Set(seen).size,4,seen.join());await p.locator('[data-ed-bg=""]').click();assert.equal(await bg(),seen[0]);
    await p.locator('[data-ed-zoom="1"]').click();await p.locator('[data-ed-zoom="1"]').click();assert.equal(await txt(p,'[data-ed-zoom-value]'),'200%');
    const c=await p.locator('[data-canvas]').boundingBox();await p.mouse.move(c.x+c.width/2,c.y+c.height/2);await p.mouse.down();await p.mouse.move(c.x+c.width/2+30,c.y+c.height/2+40);await p.mouse.up();
    assert.equal(await p.locator('[data-canvas-art]').evaluate(e=>e.style.getPropertyValue('--ed-y')),'40px');
    await p.locator('[data-ed-zoom=fit]').click();assert.equal(await txt(p,'[data-ed-zoom-value]'),'100%');
    await p.locator('[data-canvas-zoom]').click();await p.waitForTimeout(100);assert.equal(await txt(p,'[data-ed-zoom-value]'),'200%');await p.locator('[data-canvas-zoom]').click();
  });
  await test('Ruler lines match the artwork edges',async()=>{
    await p.waitForTimeout(150);
    const d=await p.evaluate(()=>{const r=s=>document.querySelector(s).getBoundingClientRect(),a=r('[data-canvas-art]'),w=r('.canvas-dim--w'),h=r('.canvas-dim--h');return [a.left-w.left,a.right-w.right,a.top-h.top,a.bottom-h.bottom].map(n=>+n.toFixed(1))});
    assert(d.every(n=>Math.abs(n)<=1.5),d.join());return d;
  });
  await test('Extreme shapes are refused instead of stretched',async()=>{
    await upload(p,await art(p,'strip.png',3000,100));
    await p.locator('[data-designs] button').nth(3).click();const before=await rows(p);
    await p.locator('.size-guide [data-sizes-open]').click();
    const c=p.locator('[data-preset=Adult]',{has:p.locator('h3',{hasText:/^Left Chest$/})});
    assert(await c.locator('[data-use-size]').isDisabled());assert.match(await c.textContent(),/Not available/);await p.keyboard.press('Escape');assert.deepEqual(await rows(p),before);
  });
  await test('Removing designs, then the last one, returns to the upload page',async()=>{
    for(let i=4;i>0;i--){await p.locator('[data-canvas-delete]').click();await p.waitForTimeout(150)}
    assert(!await p.locator('.size-guide').isVisible());assert(await p.locator('.pdp-media').isVisible());assert(await p.locator('[data-checkout-btn]').isDisabled());
    assert.deepEqual(await p.evaluate(()=>[...document.querySelector('.pdp-info').children].filter(e=>e.offsetHeight).map(e=>e.classList[0])),blocks,'upload page order');
    await upload(p,await art(p,'again.png',900,900));assert(await p.locator('.size-guide').isVisible());
  });
  await test('No page errors',async()=>assert.deepEqual(p.errors,[]));
 },
 async dialog(b){
  for(const [width,height] of [[1440,900],[390,844]]){
   const phone=width<700,p=await open(b,{width,height}),t=width+' ';
   await upload(p,await art(p,'square.png',3000,3000));
   if(phone)await p.locator('[data-ed-tab-btn=guide]').click();
   cleanup=()=>p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close())).catch(()=>{});
   const opener=p.locator('.size-guide [data-sizes-open]'),dlg=p.locator('[data-sizes-dialog]');
   const focused=s=>p.waitForFunction(s=>document.activeElement.matches(s),s,{timeout:1500}).then(()=>true,()=>false);/* the close event is async */
   await test(t+'Opens, traps focus and closes with Escape, button and backdrop',async()=>{
     for(const how of phone?['Escape','button']:['Escape','button','backdrop']){
       await opener.click();assert(await dlg.isVisible());
       for(let i=0;i<14;i++){await p.keyboard.press('Tab');assert(await p.evaluate(()=>{const a=document.activeElement;return a===document.body||!!a.closest('dialog[open]')}),'focus left the dialog')}
       const y=await p.evaluate(()=>scrollY);
       if(how==='Escape')await p.keyboard.press('Escape');else if(how==='button')await dlg.locator('[data-ed-close]').click();else await p.mouse.click(5,450);
       assert(!await dlg.isVisible(),how);assert(await focused('.size-guide [data-sizes-open]'),'focus restored after '+how);
       await p.waitForFunction(()=>document.documentElement.style.overflow==='',null,{timeout:1000});assert.equal(await p.evaluate(()=>scrollY),y);
     }
   });
   await test(t+'Every category lists its locations with garment, artwork and size',async()=>{
     await opener.click();const out={};
     for(const cat of P.cats){
       await p.locator('[data-ed-cat="'+cat+'"]').click();await p.waitForFunction(()=>[...document.querySelectorAll('[data-preset]:not([hidden]) img')].every(i=>i.naturalWidth>100),null,{timeout:6000}).catch(()=>{});
       out[cat]=await p.evaluate(()=>[...document.querySelectorAll('[data-preset]')].filter(e=>e.offsetWidth).map(e=>{const [g,a]=e.querySelectorAll('img');return {n:e.querySelector('h3').textContent,s:e.querySelector('[data-preset-size]').textContent,ok:g.naturalWidth>100&&a.naturalWidth>100,over:e.scrollWidth-e.clientWidth}}));
       assert(out[cat].length);for(const e of out[cat]){assert(e.ok,cat+' '+e.n+' image');assert(e.over<=0,e.n);assert.match(e.s,/″ × /)}
     }
     const names=new Set(Object.values(out).flat().map(e=>e.n));
     for(const n of P.names)assert(names.has(n),n);
     await p.keyboard.press('Escape');return Object.fromEntries(Object.entries(out).map(([k,v])=>[k,v.length]));
   });
   await test(t+'Category tabs work from the keyboard',async()=>{
     const at=c=>'[data-ed-cat="'+c+'"]',last=P.cats.at(-1);await opener.click();await p.locator(at(last)).focus();await p.keyboard.press('ArrowRight');assert(await focused(at(P.cats[0])));await p.keyboard.press('End');assert(await focused(at(last)+'[aria-selected=true]'));await p.keyboard.press('Home');await p.keyboard.press('Escape');
   });
   await test(t+'Use This Size closes the list and returns focus',async()=>{
     await useSize(p,P.pick[0],P.pick[1]);assert(!await dlg.isVisible());assert(await focused('.size-guide [data-sizes-open]'));const n=P.pick[2];assert.deepEqual(await rows(p),[[n,n,1]]);assert((await txt(p,'[data-ed-live]')).includes(n+'″ × '+n+'″'));
   });
   await test(t+'Garment tile opens a large preview',async()=>{
     const tile=p.locator('[data-guide-open]').nth(1);await tile.click();const d=p.locator('[data-preview-dialog]');assert(await d.isVisible());assert.equal(await d.locator('h2').textContent(),P.tile[0]);
     assert((await d.locator('.ed-tile').boundingBox()).width>(await tile.boundingBox()).width*1.5);
     const bx=await d.boundingBox();assert(bx.x>=0&&bx.y>=0&&bx.x+bx.width<=width&&bx.y+bx.height<=height);
     await p.screenshot({path:dir+'/garment-preview-'+width+'.png'});
     await d.locator('[data-use-size]').click();assert.deepEqual(await rows(p),[[P.tile[1],P.tile[1],1]]);assert(await focused('[data-guide-open]'));
     await tile.click();await d.locator('[data-sizes-open]').click();assert(await dlg.isVisible()&&!await d.isVisible());await p.keyboard.press('Escape');assert(await focused('[data-guide-open]'));assert.equal(await p.evaluate(()=>document.documentElement.style.overflow),'');
   });
   if(!phone)await test(t+'Hover enlarges a tile without leaving the window',async()=>{
     for(const i of [0,1,2,5]){const tile=p.locator('.mockup:not([hidden]) .mockup-tile').nth(i);const big=tile.locator('.ed-zoomer');const a=await big.boundingBox();await tile.hover();await p.waitForTimeout(260);const z=await big.boundingBox();assert(z.width>a.width*1.7);assert(z.x>=0);}
     await p.screenshot({path:dir+'/hover-1440.png'});await p.mouse.move(700,880);
   });
   await test(t+'Custom color picker stays in the window',async()=>{
     await p.locator('[data-custom-toggle]').click();const r=await p.locator('[data-color-picker]').boundingBox();
     assert(r.x>=0&&r.y>=0&&r.x+r.width<=width&&r.y+r.height<=height,JSON.stringify(r));await p.locator('[data-custom-toggle]').click();assert(!await p.locator('[data-color-picker]').isVisible());
   });
   await test(t+'Modal screenshots',async()=>{
     await p.locator('[data-swatch][title=Red]').click();await opener.click();await p.waitForTimeout(400);await p.screenshot({path:dir+'/size-modal-'+width+'.png'});
     const bx=await dlg.boundingBox();if(phone)assert.deepEqual([bx.x,bx.y,bx.width,bx.height],[0,0,width,height]);
     await p.locator('[data-ed-cat="'+P.cats.at(-1)+'"]').click();await p.waitForTimeout(300);await p.screenshot({path:dir+'/size-modal-'+P.cats.at(-1).toLowerCase()+'-'+width+'.png'});await p.keyboard.press('Escape');
   });
   await test(t+'No page errors',async()=>assert.deepEqual(p.errors,[]));
   await p.context().close();
  }
 },
 async sticky(b){
  for(const [width,height] of [[1920,1000],[1440,900],[1366,768],[1280,720]]){
   const p=await open(b,{width,height});await upload(p,await art(p,'square.png',3000,3000));
   await test(width+'x'+height+' side panels stay pinned, clear of the header and footer content',async()=>{
     const at=()=>p.evaluate(()=>{const r=s=>{const b=document.querySelector(s).getBoundingClientRect();return {t:Math.round(b.top),b:Math.round(b.bottom),l:Math.round(b.left),w:Math.round(b.width)}};return {g:r('.size-guide'),m:r('.editor-mid'),o:r('.ed-order'),head:Math.round(Math.max(document.querySelector('.site-header').getBoundingClientRect().bottom,document.querySelector('.capsule-tabs-wrap').getBoundingClientRect().bottom)),up:r('.pdp-upsell'),card:r('.upload-card'),y:scrollY}});
     const go=async y=>{await p.evaluate(y=>scrollTo({top:y,behavior:'instant'}),y);await p.waitForTimeout(160);return at()};
     const s=await go(0),total=s.g.w+s.m.w+s.o.w;
     assert(Math.abs(s.g.w/total-.25)<.02&&Math.abs(s.m.w/total-.5)<.02,'columns '+[s.g.w,s.m.w,s.o.w]);
     assert(s.o.l+s.o.w-s.g.l<=1440);
     const end=s.card.b,a=await go(350),c=await go(Math.round((350+end-height)/2)),d=await go(end-height);
     for(const k of ['g','o']){assert.equal(a[k].t,c[k].t,k+' moved while pinned');assert.equal(c[k].t,d[k].t,k)}
     assert(a.m.t>c.m.t&&c.m.t>d.m.t,'center must scroll');
     assert(a.g.t>=a.head,'guide under header');
     const fits=a.o.b-a.o.t<=height-a.head-28;if(fits)assert(a.o.t>=a.head,'order under header');assert(a.o.b<=height,'Add to Cart reachable');
     if(width===1440)for(const [n,y] of [['top',0],['middle',350],['end',end-height]]){await go(y);await p.screenshot({path:dir+'/scroll-1440-'+n+'.png'})}
     const z=await go(end+200);assert(z.g.b<=z.up.t+1&&z.o.b<=z.up.t+1,'panels must stop before the products below '+JSON.stringify(z));
     if(width===1440)await p.screenshot({path:dir+'/scroll-1440-released.png'});
     return {columns:[s.g.w,s.m.w,s.o.w],header:a.head,guide:a.g,order:a.o,orderFits:fits,centerTravel:a.m.t-d.m.t};
   });
   await test(width+' no nested scroll in the center, no sideways scroll',async()=>{
     assert(await overflow(p)<=0);assert(await p.evaluate(()=>{for(let e=document.querySelector('.editor-stage');e&&e!==document.documentElement;e=e.parentElement)if(/auto|scroll|hidden/.test(getComputedStyle(e).overflowY))return false;return true}));
   });
   await p.context().close();
  }
 },
 async widths(b,list){
  for(const item of list){
   const [width,height]=Array.isArray(item)?item:[item,item>1099?900:item>700?1000:800];
   const p=await open(b,{width,height}),small=width<1100;
   const files=[await art(p,'square.png',3000,3000),await art(p,'tall.png',1500,3000),await art(p,'wide.png',3000,1000)];
   await upload(p,files[0]);await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(300);await p.screenshot({path:dir+'/editor-'+width+'.png'});
   await upload(p,files[1],files[2]);await p.locator('[data-size-add]').click();
   for(const i of [0,1,2]){
    await p.locator('[data-designs] button').nth(i).click();await p.waitForTimeout(120);
    await test(width+' '+['square','portrait','landscape'][i]+': fits, nothing clipped or overflowing',async()=>{
     assert(await overflow(p)<=0,'page overflow '+await overflow(p));
     const d=await p.evaluate(()=>{
       const a=document.querySelector('[data-canvas-art]').getBoundingClientRect(),c=document.querySelector('[data-canvas]').getBoundingClientRect(),out=[];
       if(a.left<c.left||a.right>c.right||a.top<c.top||a.bottom>c.bottom)out.push('artwork clipped');
       for(const e of document.querySelectorAll('.pdp-info :is(button,input:not([type=file]),select,textarea,h2,dd,.tier-row,.size-cell)')){const r=e.getBoundingClientRect();if(!r.width||e.closest('.dtf-designs,.pdp-upsell,.editor-canvas'))continue;if(r.left<0||r.right>innerWidth+.5)out.push('offscreen '+(e.className||e.tagName));const box=e.closest('.editor-panel,.ed-order,.upload-card')?.getBoundingClientRect();if(box&&(r.left<box.left-.5||r.right>box.right+.5))out.push('outside card '+(e.className||e.id||e.tagName))}
       for(const r of document.querySelectorAll('.size-row')){const f=[...r.children].filter(e=>e.offsetWidth).map(e=>e.getBoundingClientRect());for(let i=0;i<f.length;i++)for(let j=i+1;j<f.length;j++)if(f[i].left<f[j].right-1&&f[j].left<f[i].right-1&&f[i].top<f[j].bottom-1&&f[j].top<f[i].bottom-1)out.push('size row overlap '+i+'/'+j)}
       return [...new Set(out)]});
     assert.deepEqual(d,[]);
    });
   }
   if(small){
    await test(width+' touch targets are at least 44px and fields at least 16px',async()=>{
     const d=await p.evaluate(()=>{const out=[];for(const e of document.querySelectorAll('.pdp-info :is(button,select,input,textarea)')){const r=e.getBoundingClientRect();if(!r.width||e.closest('.pdp-upsell'))continue;if(e.matches('input:not([type=checkbox],[type=color],[type=file]),select,textarea')&&parseFloat(getComputedStyle(e).fontSize)<16)out.push('font '+e.className+e.id);if(e.matches('button')&&!e.matches('.size-stepper,.pdp-info-dot,.ai-toggle')&&(r.height<43.5||r.width<43.5))out.push((e.className||e.textContent.trim())+' '+Math.round(r.width)+'x'+Math.round(r.height))}return [...new Set(out)]});
     assert.deepEqual(d,[]);
    });
    await test(width+' tabs switch between image and size guide',async()=>{
     await p.locator('[data-ed-tab-btn=guide]').click();assert(await p.locator('.size-guide').isVisible()&&!await p.locator('.editor-stage').isVisible());
     const cols=await p.evaluate(()=>getComputedStyle(document.querySelector('.size-guide-grid')).gridTemplateColumns.split(' ').length);assert.equal(cols,width<768&&width<height?2:3);
     const g=await p.evaluate(()=>{const g=document.querySelector('.size-guide').getBoundingClientRect(),t=document.querySelector('.ed-tabs').getBoundingClientRect();return [g.left,innerWidth-g.right,g.width,t.width].map(Math.round)});assert(Math.abs(g[0]-g[1])<=1&&g[2]===g[3],'guide centered and full width '+g);assert(await overflow(p)<=0);
     await p.screenshot({path:dir+'/guide-'+width+'.png'});
     await p.locator('[data-ed-tab-btn=image]').click();assert(await p.locator('.editor-stage').isVisible());
    });
    await test(width+' order bar: shown while editing, hidden while typing and beside the real button',async()=>{
     const bar=p.locator('[data-ed-bar]');await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(250);assert(await bar.isVisible(),'visible at top');
     const r=await bar.boundingBox();assert(Math.abs(r.y+r.height-p.viewportSize().height)<1);assert.equal(await txt(p,'[data-ed-bar-total]'),(await txt(p,'[data-order-total]')).replace('Subtotal ',''));
     await p.locator('[data-ed-qty]').focus();await p.waitForTimeout(120);assert(!await bar.isVisible(),'hidden while typing');
     const f=await p.locator('[data-ed-qty]').boundingBox();assert(f.y>=0&&f.y+f.height<=p.viewportSize().height);
     await p.evaluate(()=>document.activeElement.blur());await p.locator('[data-checkout-btn]').scrollIntoViewIfNeeded();await p.waitForTimeout(250);assert(!await bar.isVisible(),'hidden beside real button');
     await p.evaluate(()=>scrollTo(0,document.body.scrollHeight));await p.waitForTimeout(400);assert(!await bar.isVisible(),'hidden at footer');
    });
    await test(width+' discount table expands',async()=>{
     const n=()=>p.locator('.tier-row:visible').count();assert.equal(await n(),2);await p.locator('[data-tier-viewall]').click();assert.equal(await n(),5);await p.locator('[data-tier-viewall]').click();assert.equal(await n(),2);
    });
   }
   await test(width+' no page errors',async()=>assert.deepEqual(p.errors,[]));
   await p.context().close();
  }
 }
};
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 const lists={a:[1920,1440,1366,1280],b:[1024,768,430,414],c:[390,375,360,320],l:[[844,390],[667,375]]};
 try{group.startsWith('widths-')?await groups.widths(b,lists[group.slice(7)]):await groups[group](b)}
 catch(e){bad++;console.log('FAIL group',e.message.slice(0,500))}
 finally{await b.close()}
 fs.writeFileSync(out+'/'+group+'.json',JSON.stringify(results,null,1));
 console.log(group,results.length-results.filter(r=>r.status==='FAIL').length+'/'+results.length);process.exit(bad?1:0);
})();

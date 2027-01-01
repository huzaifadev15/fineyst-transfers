// UV DTF by Size editor: approved prices, size list, options and artwork placement.
//   node tests/uv-editor-browser.cjs prices|prices-b|order|place|color
// Needs NODE_PATH with playwright-core and the theme preview on port 9292. Nothing is uploaded or ordered.
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium,open:launch,art,upload,uvUrl,url}=require('./dtf-editor-lib.cjs');
const group=process.argv[2],out=__dirname+'/uv-editor-audit';
// Approved UV rates written out here on purpose (same list as tests/uv-pricing.cjs), so a changed rate fails.
const src=fs.readFileSync(__dirname+'/uv-pricing.cjs','utf8'),bands=JSON.parse(src.match(/const bands=(\[\[[\s\S]*?\]\])/)[1]);
// Approved rule: area rounds up to a whole square inch, the discounted unit price rounds up to a cent.
const base=(w,h)=>{const a=Math.ceil(Math.round(w*100)*Math.round(h*100)/10000);return bands.find(x=>a>=x[0]&&a<=x[1])[2]};
const PCT=[[1,0],[15,20],[50,30],[100,40],[250,50]];
const open=(b,o={})=>launch(b,{...o,page:uvUrl});
let bad=0;const results=[];
const test=async(name,fn)=>{try{const d=await fn();results.push({name,status:'PASS',detail:d});console.log('PASS',name,d===undefined?'':JSON.stringify(d).slice(0,600))}catch(e){bad++;results.push({name,status:'FAIL',detail:e.message});console.log('FAIL',name,e.message.split('\n').slice(0,6).join(' ').slice(0,400))}};
const rows=p=>p.evaluate(()=>[...document.querySelectorAll('[data-size-row]')].map(r=>['w','h','qty'].map(k=>+r.querySelector('[data-size-'+k+']').value)));
const txt=(p,s)=>p.locator(s).first().textContent();
const useSize=async(p,cat,place)=>{await p.locator('.size-guide [data-sizes-open]').click();await p.locator('[data-ed-cat="'+cat+'"]').click();await p.locator('[data-preset="'+cat+'"]',{has:p.locator('h3',{hasText:new RegExp('^'+place+'$')})}).locator('[data-use-size]').click()};
const groups={
 async color(b){
  const p=await open(b);await upload(p,await art(p,'square.png',1200,1200));await p.evaluate(()=>{window.art0=document.querySelector('[data-canvas-art]').src;document.querySelectorAll('.mockup-product').forEach(i=>{i.loading='eager'})});await p.waitForFunction(()=>[...document.querySelectorAll('.mockup-product')].every(i=>i.src.startsWith('data:')));
  // Share of pixels, in a box given in percent of the photo, whose color or opacity differs from the white (untouched) photo.
  const read=()=>p.evaluate(async()=>{const o={};for(const i of document.querySelectorAll('.mockup-product')){await i.decode();const c=document.createElement('canvas');c.width=c.height=100;const g=c.getContext('2d');g.drawImage(i,0,0,100,100);o[i.dataset.garment]=[...g.getImageData(0,0,100,100).data]}return o});
  const px=(d,x,y)=>d.slice((y*100+x)*4,(y*100+x)*4+4),far=(a,z)=>Math.max(...[0,1,2].map(i=>Math.abs(a[i]-z[i])));
  const white=await read(),pick=async n=>{await p.locator('[data-swatch][title='+n+']').click();await p.waitForTimeout(450);return read()};
  for(const n of ['Blue','Black'])await test(n+': bodies change; lids, metal, windows, lamps and tires do not',async()=>{
   const c=await pick(n),out={};
   for(const [item,body,keep] of [['bottle',[50,60],[[50,20],[50,26]]],['tumbler',[50,60],[[50,5]]],['laptop',[50,60],[[50,21]]],['mug',[40,50],[]],['phone',[50,60],[]],['vehicle',[40,72],[[30,35],[50,15],[18,95]]]]){
    assert(far(px(white[item],...body),px(c[item],...body))>60,item+' body not painted');for(const k of keep)assert(far(px(white[item],...k),px(c[item],...k))<=6,item+' '+k+' changed '+px(white[item],...k)+' > '+px(c[item],...k));
    // Shading survives: the painted body still has lighter and darker areas.
    const t=[];for(let x=20;x<80;x+=2)for(let y=45;y<80;y+=2){const q=px(c[item],x,y);if(q[3]>250)t.push(q[0]+q[1]+q[2])}out[item]=Math.max(...t)-Math.min(...t);assert(out[item]>=12,item+' looks flat');
   }
   return out;
  });
  await test('Glass is tinted but stays see-through',async()=>{const c=await pick('Blue'),a=px(c.glass,50,35);assert(a[3]<220&&a[3]>80,'opacity '+a[3]);assert(a[2]>a[0]+15,'tint '+a);return a});
  await test('White returns the original photo, and the customer artwork is never recolored',async()=>{const c=await pick('White');for(const k in white)assert.deepEqual(c[k],white[k],k);assert(await p.evaluate(()=>[...document.querySelectorAll('[data-canvas-art],[data-mockup-art]')].every(i=>i.src===window.art0)))});
  await pick('Blue');await p.locator('.size-guide').screenshot({path:out+'/after/uv-guide-blue.png'});await p.locator('.size-guide [data-sizes-open]').click();await p.waitForTimeout(400);await p.screenshot({path:out+'/after/size-modal-blue-1440.png'});
  await test('No page errors',async()=>assert.deepEqual(p.errors,[]));
 },
 async prices(b){
  const p=await open(b);
  for(const [shape,w,h] of group==='prices'?[['square',1200,1200],['portrait',1000,1500]]:[['landscape',1500,1000],['decimal ratio',1370,1000]]){
   await upload(p,await art(p,shape+'.png',w,h));
   await test(shape+': manual, Popular Size and size list agree for every preset at every tier edge',async()=>{
    const d=await p.evaluate(()=>{
     const q=s=>document.querySelector(s),root=q('[data-dtf-order]'),api=root.dtfOrder,fire=(e,v,t='input')=>{e.value=v;e.dispatchEvent(new Event(t,{bubbles:true}))};
     const read=()=>{const s=api.state();return [s.row.w,s.row.h,s.price.unit,s.price.total,q('[data-size-price]').textContent,q('[data-order-total]').textContent].join('|')};
     const sel=q('[data-popular-select]'),opts=[...sel.options].filter(o=>/[×x]/.test(o.textContent)&&/\d/.test(o.textContent)),out=[];
     const list=[...opts.map(o=>['popular',o,...o.textContent.match(/([\d.]+)\D+([\d.]+)/).slice(1).map(Number)]),...[...document.querySelectorAll('[data-preset]')].map(e=>['list',e,+e.dataset.widthIn,+e.dataset.heightIn])];
     for(const qty of [1,14,15,49,50,99,100,249,250]){
      api.setQuantity(qty);
      for(const [how,el,bw,bh] of list){
       fire(q('[data-size-w]'),'1.01');
       if(how==='popular'){sel.selectedIndex=el.index;sel.dispatchEvent(new Event('change',{bubbles:true}))}else el.querySelector('[data-use-size]').click();
       const a=read(),s=api.state();
       // Same size typed by hand, from the edge that set it.
       fire(q('[data-size-w]'),'1.01');fire(q('[data-size-w]'),String(s.row.w));if(api.state().row.h!==s.row.h)fire(q('[data-size-h]'),String(s.row.h));
       out.push({how,bw,bh,qty,a,z:read(),w:s.row.w,h:s.row.h,unit:s.price.unit,total:s.price.total,q:s.row.q,pct:s.price.pct});
      }
     }
     return out});
    for(const r of d){
     assert.equal(r.a,r.z,JSON.stringify(r));assert(r.w<=r.bw&&r.h<=r.bh,'over the limit '+JSON.stringify(r));assert(Math.abs(r.w/r.bw-1)<.01||Math.abs(r.h/r.bh-1)<.01,'one side fills the limit');assert.equal(r.q,r.qty);
     const pct=PCT.filter(t=>r.qty>=t[0]).at(-1)[1];assert.equal(r.pct,pct);const unit=Math.ceil(base(r.w,r.h)*(100-pct)/100);assert.equal(r.unit,unit,JSON.stringify(r));assert.equal(r.total,unit*r.qty);
    }
    return {cases:d.length,sizes:new Set(d.map(r=>r.w+'x'+r.h)).size};
   });
   await test(shape+': decimals and the 22″ limit',async()=>{
    for(const v of ['0.25','2.37','9.99','22']){await p.locator('[data-size-w]').fill(v);const s=await p.evaluate(()=>document.querySelector('[data-dtf-order]').dtfOrder.state());const fits=s.row.h<=22&&s.row.h>=.25;assert.equal(!s.price.error,fits,v+' x '+s.row.h);assert.equal(s.row.w,+v,'not rounded')}
    await p.locator('[data-size-w]').fill('22.01');assert(await p.locator('[data-checkout-btn]').isDisabled());await p.locator('[data-size-w]').fill('3');
   });
   await p.locator('[data-canvas-delete]').click();
  }
  await test('No page errors',async()=>assert.deepEqual(p.errors,[]));
 },
 async 'prices-b'(b){return groups.prices(b)},
 async order(b){
  const p=await open(b);await upload(p,await art(p,'square.png',1200,1200));
  await test('Only UV wording, options and tools',async()=>{
   const t=await p.locator('[data-dtf-order]').innerText();assert(!/garment|t-shirt|pre-cut|pressing|heat press|background remov/i.test(t),t.match(/.{20}(garment|t-shirt|pre-cut|pressing|heat press|background remov).{20}/i)?.[0]);
   assert.match(t,/Die-cut my stickers/);assert.match(t,/Price per sticker/);assert.equal(await p.locator('[data-controls="bg-options"]').count(),0);
   assert.deepEqual(await p.locator('.mockup:visible').evaluateAll(a=>a.map(e=>e.dataset.name)),['Tumbler','Mug','Water Bottle','Glass','Laptop','Phone Case']);
  });
  await test('Use This Size changes only the selected row; duplicates select and focus the existing row',async()=>{
   await p.locator('[data-ed-qty]').fill('15');await p.locator('.precut-label input').check();await p.locator('[data-notes-toggle]').check();await p.locator('[data-notes]').fill('Matte please');
   await p.locator('[data-size-add]').click();await p.locator('[data-size-row]').nth(1).locator('[data-size-w]').fill('3');await p.locator('[data-size-row]').nth(1).locator('[data-size-qty]').fill('7');
   await useSize(p,'Laptop & Phone','Laptop Lid');assert.deepEqual(await rows(p),[[4,4,15],[8,8,7]]);
   await useSize(p,'Drinkware','Tumbler Logo');assert.deepEqual(await rows(p),[[4,4,15],[8,8,7]]);assert.match(await txt(p,'[data-ed-live]'),/already in this design/);
   await p.waitForFunction(()=>document.activeElement===document.querySelectorAll('[data-size-row]')[0],null,{timeout:1500});assert(await p.locator('[data-size-row]').first().evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight}),'row on screen');
   assert(await p.locator('.precut-label input').isChecked());assert.equal(await p.locator('[data-notes]').inputValue(),'Matte please');
  });
  await test('Other designs keep their own sizes, notes and options; totals add separate lines',async()=>{
   await upload(p,await art(p,'tall.png',800,1600),await art(p,'wide.png',1600,800));await p.locator('[data-designs] button').nth(2).click();await useSize(p,'Drinkware','Water Bottle Label');assert.deepEqual(await rows(p),[[5,2.5,1]]);assert(!await p.locator('.precut-label input').isChecked());
   await p.locator('[data-designs] button').nth(0).click();assert.deepEqual(await rows(p),[[4,4,15],[8,8,7]]);
   const l=await p.evaluate(()=>document.querySelector('[data-dtf-order]').dtfOrder.lines());assert.equal(l.length,4);assert(l.every(x=>/^UV/i.test(x.film)));assert.deepEqual(l.map(x=>x.notes),['Matte please','Matte please','','']);assert(l[0].preCut&&!l[2].preCut);
   assert.equal(await txt(p,'[data-order-total]'),'Subtotal $'+(l.reduce((n,x)=>n+Math.round(x.unitPrice*100)*x.quantity,0)/100).toFixed(2));assert.equal(l[1].unitPrice,l[1].baseUnitPrice,'7 pieces get no discount from the 15 on another line');
   return l.map(x=>[x.size,x.quantity,x.unitPrice,x.film,x.preCut]);
  });
  await test('Active line details are separate from the order total',async()=>{assert.match(await txt(p,'[data-ed-line-size]'),/4″ × 4″, qty 15/);assert.equal(await txt(p,'[data-ed-line-unit]'),'$1.60');assert.equal(await txt(p,'[data-ed-line-off]'),'20% off');assert.equal(await txt(p,'[data-ed-total-qty]'),'Total quantity: 24')});
  await test('Item color changes the preview only',async()=>{const l=()=>p.evaluate(()=>JSON.stringify(document.querySelector('[data-dtf-order]').dtfOrder.lines())),m=()=>p.locator('.mockup-product').first().getAttribute('src');const a=await l(),x=await m();await p.locator('[data-swatch][title=Black]').click();await p.waitForTimeout(400);assert.notEqual(await m(),x);assert.equal(await l(),a);await p.locator('[data-swatch][title=White]').click()});
  await test('No page errors',async()=>assert.deepEqual(p.errors,[]));
  await p.context().close();
  const o=await launch(b,{page:url});await test('DTF page has none of the UV settings',async()=>{const d=await o.evaluate(()=>({t:document.querySelector('[data-dtf-order]').textContent,n:[...document.querySelectorAll('[data-mockup]')].map(e=>e.dataset.name)}));assert(!/Tumbler|sticker|Die-cut|Laptop/i.test(d.t+d.n));return d.n.length});await o.context().close();
  for(const h of ['puff-transfers','uv-dtf-gang-sheet-upload','premium-dtf-gang-sheets','uv-dtf-gang-sheet-builder','build-your-own-gang-sheet']){const r=await fetch('http://127.0.0.1:9292/products/'+h+'?country=US'),t=await r.text();await test('Editor files are not loaded on '+h,async()=>{assert.equal(r.status,200,'status '+r.status);assert(!/dtf-editor\.(js|css)|data-ed-add/.test(t))})}
 },
 async place(b){
  const p=await open(b);await upload(p,await art(p,'square.png',1200,1200));await p.evaluate(()=>{document.querySelectorAll('.mockup-product').forEach(i=>{i.loading='eager'})});
  await p.waitForFunction(()=>[...document.querySelectorAll('.mockup-product')].every(i=>i.complete&&i.naturalWidth));
  await test('Artwork area sits on the item, clear of its edges',async()=>{
   await p.locator('.size-guide [data-sizes-open]').click();const all=[];
   for(const c of await p.locator('[data-ed-cat]').all()){await c.click();await p.waitForTimeout(250);
    all.push(...await p.evaluate(()=>{
     // Share of the artwork box (grown by 2% of the tile on each side) that covers solid pixels of the item photo.
     return [...document.querySelectorAll('[data-preset]')].filter(e=>e.offsetWidth).map(e=>{
      const [g,a]=e.querySelectorAll('img'),G=g.getBoundingClientRect(),A=a.getBoundingClientRect(),W=300,H=Math.round(300*G.height/G.width),c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
      const k=getComputedStyle(g).objectFit==='contain'?Math.min(W/g.naturalWidth,H/g.naturalHeight):0,dw=k?g.naturalWidth*k:W,dh=k?g.naturalHeight*k:H;x.drawImage(g,(W-dw)/2,(H-dh)/2,dw,dh);
      const bw=+e.dataset.widthIn,bh=+e.dataset.heightIn,m=W*.02,s=W/G.width,l=(A.left-G.left)*s-m,t=(A.top-G.top)*s-m,w=A.width*s+2*m,h=A.height*s+2*m,d=x.getImageData(Math.round(l),Math.round(t),Math.round(w),Math.round(h)).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>20)n++;
      return {item:e.querySelector('h3').textContent,solid:+(n/(d.length/4)).toFixed(3),box:+(A.width/A.height).toFixed(2),want:+(bw/bh).toFixed(2)}})}));
   }
   await p.keyboard.press('Escape');for(const i of all)assert(i.solid>.97,JSON.stringify(i));return all;
  });
  for(const [n,w,h] of [['square',1200,1200],['tall',600,1800],['wide',1800,600]]){if(n!=='square'){await p.locator('[data-canvas-delete]').click();await upload(p,await art(p,n+'.png',w,h))}
   await p.locator('.size-guide').screenshot({path:out+'/after/uv-guide-'+n+'.png'});}
 }
};
(async()=>{const b=await chromium.launch({channel:'chrome'});try{await groups[group](b)}catch(e){bad++;console.log('FAIL group',e.message.slice(0,500))}finally{await b.close()}
 fs.writeFileSync(out+'/uv-'+group+'.json',JSON.stringify(results,null,1));console.log('uv',group,results.filter(r=>r.status==='PASS').length+'/'+results.length);process.exit(bad?1:0)})();

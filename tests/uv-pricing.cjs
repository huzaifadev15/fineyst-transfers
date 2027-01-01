// UV DTF Perma Stickers pricing regression. NODE_PATH needs liquidjs and playwright-core. Run from theme root.
// Fully local: the section is rendered with liquidjs and every request is intercepted.
// SIMULATED: upload responses use the reserved example.invalid host. No live service is contacted.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {Liquid}=require('liquidjs'),{chromium}=require('playwright-core');
const read=p=>fs.readFileSync(p,'utf8').replaceAll('\r','').replace(/^\uFEFF/,'');
const handle='uv-dtf-perma-stickers',quantities=[1,14,15,49,50,99,100,249,250];
// Independent expectations. Deliberately not read from the theme, so a changed rate fails here.
const bands=[[1,3,29],[4,6,74],[7,9,119],[10,19,199],[20,29,299],[30,39,399],[40,49,499],[50,59,599],[60,69,699],[70,79,749],[80,89,799],[90,99,899],[100,109,999],[110,119,1049],[120,129,1099],[130,139,1199],[140,149,1249],[150,159,1299],[160,169,1349],[170,179,1399],[180,189,1449],[190,199,1499],[200,209,1599],[210,219,1699],[220,229,1799],[230,239,1899],[240,249,1999],[250,259,2099],[260,269,2199],[270,279,2299],[280,309,2399],[310,349,2499],[350,389,2599],[390,429,2699],[430,469,2799],[470,509,2899]];
const reference={'1x1':29,'1x3':29,'2x2':74,'2x3':74,'1x9':119,'1x9.5':199,'4x4':199,'5x5':299,'6x6':399,'7x7':499,'8x8':699,'9x9':799,'10x10':999,'12x12':1249,'22x6':1199,'22x12':2199,'22x22':2899};
const tenByTen={1:999,14:13986,15:12000,49:39200,50:35000,99:69300,100:60000,249:149400,250:125000};
const pct=q=>q>=250?50:q>=100?40:q>=50?30:q>=15?20:0;
const areaOf=(w,h)=>Math.ceil(Math.round(w*100)*Math.round(h*100)/10000);
const base=(w,h)=>bands.find(([a,b])=>areaOf(w,h)>=a&&areaOf(w,h)<=b)[2];
const expected=(w,h,q)=>Math.ceil(base(w,h)*(100-pct(q))/100)*q;
// Largest two-decimal rectangle whose rounded-up area is exactly n square inches.
function boundary(n){
  for(let p=n*10000;p>(n-1)*10000;p--)for(let a=Math.ceil(Math.sqrt(p));a<=2200;a++)if(p%a===0&&p/a>=25)return [a/100,p/a/100];
}
const sizes=new Map();
const add=(group,w,h)=>{const k=w+'x'+h;if(!sizes.has(k))sizes.set(k,{group,w,h})};
for(const k of Object.keys(reference))add('reference',...k.split('x').map(Number));
for(const [w,h] of [[0.25,0.25],[1.01,3],[1.5,2],[2.01,2],[4.18,4.18],[3.33,2.75],[10.01,10.01],[9.99,10],[21.99,22],[7.25,7.13]])add('decimal',w,h);
for(const [low,high] of bands)for(const n of [low,high])if(n<=484)add('slab boundary',...boundary(n));

const engine=new Liquid({root:'snippets',extname:'.liquid'});
engine.registerFilter('json',JSON.stringify);
for(const f of ['image_url','image_tag','asset_url'])engine.registerFilter(f,x=>String(x?.src||x||''));
engine.registerFilter('money',c=>'$'+(Number(c)/100).toFixed(2));
const main=JSON.parse(read('templates/product.uv-dtf-transfer.json').split('*/').pop()).sections.main;
const [body,schema]=read('sections/'+main.type+'.liquid').split('{% schema %}');
for(const s of JSON.parse(schema.split('{% endschema %}')[0]).settings)main.settings[s.id]??=s.default;
main.blocks=main.block_order.map(id=>({...main.blocks[id],id}));
const product={handle,title:'UV DTF Perma Stickers',available:true,selected_or_first_available_variant:{id:44522159505507,available:true}};
const pageHtml=engine.parseAndRenderSync(body.replace(/{%-?\s*render\s+'(?!pdp-price-calc|fineyst-uv-bands|by-size-editor)[^%]*%}/g,''),{section:main,product})
  .replace(/<script src=[^>]*><\/script>/g,'')+engine.parseAndRenderSync("{% render 'dtf-product-copy', label: 'Price Calculator' %}");
const drawerHtml=engine.parseAndRenderSync(read('snippets/cart-drawer.liquid'),{routes:{}});
const drawer=read('assets/cart-drawer.js').replace('  window.FineystCartDrawer = {','  window.cartTest={totalCents,prepareCheckout};window.FineystCartDrawer = {');
const theme=read('assets/theme.js').replace("  btn.addEventListener('click', function () {\n    if (addingToCart","  window.cartItemsFor=cartItemsFor;\n  btn.addEventListener('click', function () {\n    if (addingToCart");
assert(theme.includes('window.cartItemsFor=')&&drawer.includes('window.cartTest='),'Test hooks no longer match the source');
const cartSource=read('sections/main-cart-items.liquid').split('{% schema %}')[0].replace(/<script>[\s\S]*<\/script>/,'');
// The server-rendered cart page, with Shopify's integer division for integers.
const cartEngine=new Liquid({root:'snippets',extname:'.liquid'});
for(const f of ['image_url','image_tag','asset_url'])cartEngine.registerFilter(f,x=>String(x?.src||x||''));
cartEngine.registerFilter('money',c=>'$'+(Number(c)/100).toFixed(2));
cartEngine.registerFilter('divided_by',(a,b)=>Number.isInteger(+a)&&Number.isInteger(+b)?Math.floor(a/b):a/b);
function cartPageTotal(items){
  const lines=items.map((i,n)=>({key:'k'+n,quantity:i.quantity,properties:i.properties,final_line_price:0,original_line_price:0,final_price:0,price:0,title:product.title,url:'/',image:null,product:{...product,has_only_default_variant:true},variant:{title:'Default Title'}}));
  // Shopify iterates properties as [key,value]. liquidjs does the same with entries, plus keyed reads.
  for(const l of lines){const p=Object.entries(l.properties);Object.assign(p,l.properties);p.forEach(e=>{e.first=e[0];e.last=e[1]});l.properties=p;}
  const html=cartEngine.parseAndRenderSync(cartSource,{cart:{items:lines,item_count:items.reduce((n,i)=>n+i.quantity,0),total_price:0},routes:{cart_url:'/cart',all_products_collection_url:'/'}});
  const summary=html.slice(html.indexOf('cart-summary'));
  return {html,totals:[...summary.matchAll(/\$([\d.]+)/g)].map(m=>Math.round(m[1]*100))};
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const report=[],errors=[];
    const open=async()=>{
      const p=await browser.newPage();
      p.on('pageerror',e=>errors.push(e.message));
      let n=0;
      await p.route('**/*',r=>{
        const q=r.request();
        if(q.isNavigationRequest())return r.fulfill({contentType:'text/html',body:'<meta charset=utf-8>'+drawerHtml+pageHtml+'<script>'+read('assets/dtf-by-size.js')+'</script><script>'+theme+'</script><script>'+drawer+'</script>'});
        if(q.method()==='POST'&&q.url().endsWith('/upload'))return r.fulfill({json:{url:'https://example.invalid/uv-'+(++n)+'.png'}});
        return r.abort();
      });
      await p.goto('http://localhost/uv');
      return p;
    };
    const first=await open();
    const popular=await first.evaluate(()=>[...document.querySelectorAll('[data-popular-select] option')].slice(1).map(o=>o.textContent.match(/[\d.]+/g).slice(0,2).map(Number)));
    assert.equal(popular.length,16);
    for(const [w,h] of popular)add('popular',w,h);
    const queue=[...sizes.values()],popularKeys=new Set(popular.map(p=>p.join('x')));
    const pages=[first,...await Promise.all([1,2,3].map(open))];
    await Promise.all(pages.map(async page=>{
      for(let job;job=queue.shift();){
        const rows=await page.evaluate(async({w,h,quantities,popularIndex})=>{
          const el=s=>document.querySelector(s),root=el('[data-dtf-order]'),cents=s=>Math.round(Number((s.match(/\$([\d.]+)/)||[])[1])*100);
          const input=(e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))};
          const wait=async f=>{for(let i=0;i<400;i++){if(f())return;await new Promise(r=>setTimeout(r,5))}throw Error('Timed out '+w+'x'+h+' '+el('[data-order-status]').textContent)};
          if(el('[data-size-row]'))el('[data-canvas-delete]').click();
          const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+Math.round(w*300)+'" height="'+Math.round(h*300)+'"><rect width="50" height="50"/></svg>';
          el('[data-upload-dropzone]').dispatchEvent(new CustomEvent('dtf:artwork-ready',{detail:{file:new File([svg],'a.svg',{type:'image/svg+xml'})}}));
          await wait(()=>el('[data-size-row]')&&!el('[data-checkout-btn]').disabled);
          const row=el('[data-size-row]'),f=k=>row.querySelector('[data-size-'+k+']'),out=[];
          const initial=[+f('w').value,+f('h').value];
          if(popularIndex>=0){input(f('w'),1);const s=el('[data-popular-select]');s.selectedIndex=popularIndex+1;s.dispatchEvent(new Event('change'));}
          const shown=[+f('w').value,+f('h').value,document.querySelectorAll('[data-size-row]').length];
          const accordion=el('[data-dtf-calculator]');
          input(accordion.querySelector('[data-width]'),w);input(accordion.querySelector('[data-height]'),h);
          input(el('#fyc-w'),w);input(el('#fyc-h'),h);
          for(const q of quantities){
            input(f('qty'),q);input(el('#fyc-q'),q);input(accordion.querySelector('[data-quantity]'),q);
            const items=cartItemsFor(root.dtfOrder.lines(),[]),item={...items[0],handle:'uv-dtf-perma-stickers',final_line_price:0};
            const line=cartTest.prepareCheckout([item])[0];
            out.push({q,editor:cents(f('total').textContent),subtotal:cents(el('[data-order-total]').textContent),
              popup:cents(el('#fyc-per').textContent)*q,popupTotal:cents(el('#fyc-sub').textContent),
              accordion:cents(accordion.querySelector('output').textContent.split('Total')[1]),
              cart:cartTest.totalCents({items:[item],total_price:0}),payload:Math.round(line.unitPrice*100)*line.quantity,
              film:line.film,title:line.productTitle,sheet:line.sheetFt??null,item:items[0]});
          }
          return {initial,shown,out};
        },{w:job.w,h:job.h,quantities,popularIndex:popular.findIndex(p=>p[0]===job.w&&p[1]===job.h)});
        const key=job.w+'x'+job.h;
        for(const r of rows.out){
          const want=expected(job.w,job.h,r.q),bad=[];
          if(reference[key]&&r.q===1&&want!==reference[key])bad.push('reference table');
          if(key==='10x10'&&want!==tenByTen[r.q])bad.push('quantity reference');
          for(const k of ['editor','subtotal','popup','accordion','cart','payload'])if(r[k]!==want)bad.push(k);
          r.page=cartPageTotal([r.item]).totals.at(-1);
          if(r.page!==want)bad.push('cart page');
          if(r.film!=='UV DTF'||r.title!==product.title)bad.push('identity');
          if(r.sheet!==null)bad.push('sheet length');
          if(rows.initial.join('x')!==key)bad.push('initial size');
          if(rows.shown.join('x')!==key+'x1')bad.push('selected size');
          if(bad.length)console.error(key,r.q,want,bad,r);
          report.push([popularKeys.has(key)?job.group+' + popular':job.group,key,areaOf(job.w,job.h),r.q,want,r.editor,r.popup,r.accordion,r.cart,r.page,r.payload,bad.length?'FAIL':'PASS',bad.join(' ')]);
        }
      }
    }));
    // Two-design subtotals through the same serializer and both cart renderers.
    const a=k=>report.find(r=>r[1]==='10x10'&&r[3]===k)[4],b=report.find(r=>r[1]==='2x2'&&r[3]===1)[4];
    assert.equal(a(1)+b,1073);
    const line=(size,unit,cents,q)=>({quantity:q,properties:{'_Fineyst unit price':(unit/100).toFixed(2),'_Fineyst base unit price':(cents/100).toFixed(6),Size:size,Film:'UV DTF',_Artwork:'https://example.invalid/a.png','_Fineyst print id':size}});
    const pair=cartPageTotal([line('10.00" x 10.00"',999,999,1),line('2.00" x 2.00"',74,74,1)]);
    assert(pair.totals.includes(1073),'Cart page two-design total '+pair.totals);
    assert(!/24 hours/i.test(pair.html),'UV cart page shipping promise');
    assert(!/Sheet Length/i.test(cartPageTotal([{...line('2.00" x 2.00"',74,74,1),properties:{...line('2.00" x 2.00"',74,74,1).properties,'Sheet Length':'1 ft'}}]).html),'Sheet length hidden');
    console.log('PASS cart page two designs $10.73, no 24 hour promise, no sheet length');
    if(errors.length)throw Error(errors[0]);
    report.sort((x,y)=>x[0].localeCompare(y[0])||x[2]-y[2]||x[1].localeCompare(y[1])||x[3]-y[3]);
    const usd=n=>Number.isFinite(n)?(n/100).toFixed(2):'ERR';
    fs.writeFileSync('tests/uv-pricing.csv','Group,Size,Billed sq in,Quantity,Expected,Editor,Popup calculator,Accordion calculator,Cart drawer,Cart page,Checkout payload,PASS/FAIL,Failed checks\n'+
      report.map(r=>r.map((v,i)=>i>=4&&i<=10?usd(v):v).join(',')).join('\n')+'\n');
    const failed=report.filter(r=>r[11]==='FAIL').length;
    console.log(sizes.size,'sizes',report.length,'cases',failed,'failures');
    if(failed)process.exitCode=1;
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

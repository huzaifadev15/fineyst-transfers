// NODE_PATH should contain liquidjs and playwright-core. Run from theme root.
// Optional product keys (dtf uv gang uvgang) run a subset, so parts can run in parallel.
// Only a full run rewrites tests/pricing.csv.
const only = process.argv.slice(2);
const fs = require('node:fs');
const { Liquid } = require('liquidjs');
const { chromium } = require('playwright-core');
const read = path => fs.readFileSync(path, 'utf8');
const engine = new Liquid({root:'snippets',extname:'.liquid'});
engine.registerFilter('json', JSON.stringify);
const products = {
  dtf:['dtf-transfer','dtf-transfers'],
  uv:['uv-dtf-transfer','uv-dtf-perma-stickers'],
  gang:['premium-dtf','premium-dtf-gang-sheets'],
  uvgang:['uv-gang-sheet','uv-dtf-gang-sheet-builder']
};
const catalog = Object.fromEntries(Object.values(products).map(([,handle]) =>
  [handle,{handle,url:'/products/'+handle,selected_or_first_available_variant:{id:123}}]));
const html = {};
for (const key of ['home',...Object.keys(products)]) {
  const [name,handle] = products[key] || [];
  const template = name ? 'product.'+name : 'index';
  const sections = JSON.parse(read('templates/'+template+'.json').split('*/').pop()).sections;
  const section = name ? sections.main : Object.values(sections).find(s=>s.type==='fineyst-instant-price');
  const [body,schema] = read('sections/'+section.type+'.liquid').split('{% schema %}');
  const defaults = JSON.parse(schema.split('{% endschema %}')[0]).settings;
  for(const setting of defaults) section.settings[setting.id] ??= setting.default;
  section.blocks = (section.block_order||[]).map(id=>({...section.blocks[id],id}));
  const source = body.replace(/{%-?\s*render\s+'(?!pdp-price-calc|fineyst-uv-bands|product-scope|by-size-editor)[^%]*%}/g,'');
  html[key] = engine.parseAndRenderSync(source,{section,product:catalog[handle],all_products:catalog});
}
// Feed sample references to the serializer in isolation. No upload success is simulated.
const dtf = read('assets/dtf-by-size.js').replace('  root.dtfOrder=',`  window.serializeFixture=()=>{
    readCurrent();
    return buildLines(designs.map((d,i)=>({...d,url:'https://example.invalid/design-'+i+'.png',
      previewUrl:'https://example.invalid/preview-'+i+'.png'})),123);
  };
  root.dtfOrder=`);
const theme = read('assets/theme.js').replaceAll('\r','').replace("  btn.addEventListener('click', function () {\n    if (addingToCart", "  window.lines = {sizeLineItems,gangSheetLineItems,cartItemsFor};\n  btn.addEventListener('click', function () {\n    if (addingToCart");
const drawer = read('assets/cart-drawer.js').replace('  window.FineystCartDrawer = {',
 '  window.cartTest = {lineTotalCents,totalCents,prepareCheckout,render}; window.FineystCartDrawer = {');
const drawerHtml=engine.parseAndRenderSync(read('snippets/cart-drawer.liquid'),{routes:{}});
// These two products share the per-design controller. UV keeps its own rate table.
const bySize = ['dtf','uv'];
const quantities = [1,5,10,14,15,25,49,50,99,100,249,250];
(async()=>{
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const pages = {}, pageErrors=[], requests=[];
    for(const key of Object.keys(html)){
      const p = pages[key] = await browser.newPage();
      p.on('pageerror',e=>pageErrors.push([key,e.message]));
      await p.route('**/*',route=>{
        const path = new URL(route.request().url()).pathname;
        if(route.request().method()==='POST'){
          if(key==='dtf'&&path!=='/apps/gang-sheet-builder/upload')
            requests.push({path,body:route.request().postDataJSON()});
          return route.abort('blockedbyclient');
        }
        const product = Object.keys(products).find(k=>path===catalog[products[k][1]].url);
        if(route.request().isNavigationRequest()) return route.fulfill({contentType:'text/html',body:
          '<meta charset=utf-8>'+drawerHtml+html[key]+'<script>'+(bySize.includes(key)?dtf:'')+'</script><script>'+theme+'</script><script>'+drawer+'</script>'});
        if(product) return route.fulfill({contentType:'text/html',body:html[product]});
        return route.abort();
      });
      await p.goto('http://localhost/'+key);

    }
    const home = pages.home;
    const report = [];
    const table = JSON.parse(theme.match(/var prices = (.*);/)[1]);
    const initial=await home.evaluate(()=>['w','h','q','total'].map(k=>{
      const e=document.querySelector('[data-'+k+']');return e.value||e.textContent;
    }));
    for(const [key,[,handle]] of Object.entries(products)){
      if(only.length&&!only.includes(key))continue;
      const page = pages[key], sheet=key.endsWith('gang');
      const choices = await page.evaluate(({sheet,key})=>{
        const selectors = sheet ? '[data-gang-size-select] option,[data-gang-size]' : '[data-popular-select] option';
        const result = {};
        Array.from(document.querySelectorAll(selectors)).forEach((el,index)=>{
          if(!sheet&&!el.value)return;
          const label = (el.querySelector('.gang-size-label')||el).textContent;
          const nums = label.match(/[\d.]+/g).map(Number);
          const size = sheet ? [Number(document.querySelector('[data-sheet-width]')?.dataset.sheetWidth)||22,nums[0]*(/inch/i.test(label)?1:12)] : nums.slice(0,2);
          result[size.join('x')]={index,price:sheet?Math.round(parseFloat(el.dataset.price.replace('$',''))*100):null};
        });
        return result;
      },{sheet,key});
      await home.locator('[data-k="'+key+'"]').click();
      await home.waitForSelector('.fx-size');
      const chips = await home.evaluate(()=>{
        const sizes={};
        for(let i=0;i<document.querySelectorAll('.fx-size').length;i++){
          document.querySelectorAll('.fx-size')[i].click();
          sizes[document.querySelector('[data-w]').value+'x'+document.querySelector('[data-h]').value]=i;
        }
        return sizes;
      });
      const sizes=[...new Set([...Object.keys(chips),...Object.keys(choices),...Object.keys(table[key]||{})])];
      console.log(key,'chips/product/union',Object.keys(chips).length,Object.keys(choices).length,sizes.length);
      if(!sizes.length||!Object.keys(choices).length||!Object.keys(chips).length) throw Error('Missing controls');
      const popupDefault = sheet ? null : await page.evaluate(()=>{
        document.querySelector('[data-fy-calc-open]').click();
        return ['w','h','q','per'].map(k=>{const e=document.querySelector('#fyc-'+k);return e.value||e.textContent});
      });
      // Regression probes outside the preset report, including minimum and fractional area.
      const custom=sheet?[]:['0.25x0.25','10.01x10.01','4.18x4.18'];
      for(const size of sizes.concat(custom)){
        const [w,h]=size.split('x').map(Number);
        const args={w,h,quantities,handle,key,index:choices[size]?.index,chip:chips[size]};
        const instant=await home.evaluate(({w,h,quantities,chip})=>{
          const el=k=>document.querySelector('[data-'+k+']');
          function input(k,n){el(k).value=n;el(k).dispatchEvent(new Event('input'))}
          const total=()=>Math.round(Number(el('total').textContent.slice(1))*100);
          return quantities.map(q=>{
            input('q',q);
            let preset=null;
            if(chip!=null){
              document.querySelectorAll('.fx-size')[chip].click();
              preset=total();
            }
            input('w',w.toFixed(2)); input('h',h.toFixed(2));
            return {manual:total(),preset,url:el('go').href};
          });
        },args);
        const links=[];
        if(sheet)for(const {url} of instant){
          await page.goto('http://localhost/'+key+new URL(url).search);
          links.push(await page.evaluate(key=>{
            const el=s=>document.querySelector(s);
            if(key==='gang')return {
              index:el('[data-gang-size-select]').selectedIndex,
              qty:+el('[data-gang-size-qty]').value,
              total:Math.round(Number(el('[data-gang-size-total]').textContent.slice(1))*100)
            };
            const params=new URL(el('[data-gang-builder-cta]').href).searchParams;
            return {qty:+params.get('qty'),length:+params.get('ft')*12,
              unit:Math.round(Number(params.get('price').replace('$',''))*100)};
          },key));
        }
        const product=await page.evaluate(async({w,h,quantities,key,index,handle})=>{
          const el=s=>document.querySelector(s);
          function input(e,n){e.value=n;e.dispatchEvent(new Event('input',{bubbles:true}))}
          const cents=e=>Math.round(Number(e.textContent.replace('$',''))*100);
          let original;
          function cart(sheet){
            const btn=el('[data-checkout-btn]');
            const items=lines.cartItemsFor((sheet?lines.gangSheetLineItems:['dtf','uv'].includes(key)?window.serializeFixture:lines.sizeLineItems)(btn,sheet?['https://example.invalid/sheet.png']:[]),[]);
            const item={...items.at(-1),handle};
            original??=item;
            const changed={...original,quantity:item.quantity};
            if(cartTest.lineTotalCents(changed)!==cartTest.lineTotalCents(item) ||
               cartTest.prepareCheckout([changed])[0].unitPrice!==cartTest.prepareCheckout([item])[0].unitPrice)
              throw Error('Cart quantity change failed');
            const line=cartTest.prepareCheckout([item])[0];
            return {cart:cartTest.lineTotalCents(item),payload:Math.round(line.unitPrice*100)*line.quantity,
              base:Math.round(Number(item.properties['_Fineyst base unit price'])*100),marker:item.properties['_Fineyst preset']};
          }
          if(key==='gang'){
            const select=el('[data-gang-size-select]');
            select.selectedIndex=index; select.dispatchEvent(new Event('change'));
            return quantities.map(q=>{
              input(el('[data-gang-size-qty]'),q);
              return {preset:cents(el('[data-gang-size-total]')),...cart(true)};
            });
          }
          if(key==='uvgang'){
            document.querySelectorAll('[data-gang-size]')[index].click();
            const unit=cents(el('[data-gang-summary-price]'));
            return quantities.map(q=>({preset:unit*q}));
          }
          const dpi=Number(el('[data-editor]').dataset.dpi)||300;
          const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w*dpi+'" height="'+h*dpi+'"><rect width="50" height="50"/></svg>';
          const file=new File([svg],'test.svg',{type:'image/svg+xml'});
          if(['dtf','uv'].includes(key)&&el('[data-size-row]'))el('[data-canvas-delete]').click();
          const old=el('[data-size-row]');
          el('[data-upload-dropzone]').dispatchEvent(new CustomEvent('dtf:artwork-ready',{detail:{file}}));
          for(let i=0;i<100&&el('[data-size-row]')===old;i++)await new Promise(r=>setTimeout(r,10));
          const first=el('[data-size-row]');
          if(!first||first===old) throw Error('Upload failed');
          const loaded=cents(first.querySelector('[data-size-total]'));
          if(!loaded)throw Error("Missing initial price");
          const bands=el('[data-tiers]').dataset.bands.split(',').map(x=>x.match(/(\d+)-(\d+):\s*([\d.]+)/)).filter(Boolean);
          const band=bands.find(m=>Math.ceil(w*h)>=+m[1]&&Math.ceil(w*h)<=+m[2]);
          const fallback=band&&Math.round(Number(band[3])*100);
          const defaults=quantities.map(q=>{
            input(first.querySelector('[data-size-qty]'),q);
            return cents(first.querySelector('[data-size-total]'));
          });
          const manual=quantities.map((q,i)=>{
            input(first.querySelector('[data-size-w]'),w+0.01);
            input(first.querySelector('[data-size-w]'),w);
            input(first.querySelector('[data-size-h]'),h);
            input(first.querySelector('[data-size-qty]'),q);
            input(el('#fyc-w'),w);input(el('#fyc-h'),h);input(el('#fyc-q'),q);
            return {manual:cents(first.querySelector('[data-size-total]')),popup:cents(el('#fyc-per'))*q,
              tier:cents(el('[data-tier].is-active [data-tier-price]'))*q,loaded,initial:defaults[i],fallback,...cart(false)};
          });
          if(index!=null){
            const select=el('[data-popular-select]');
            select.selectedIndex=index;select.dispatchEvent(new Event('change'));
            const row=el('[data-size-rows]').lastElementChild;
            if((['dtf','uv'].includes(key)?row!==first:row===first)||+row.querySelector('[data-size-w]').value!==w||+row.querySelector('[data-size-h]').value!==h)throw Error('Wrong selected dimensions');
            quantities.forEach((q,i)=>{
              input(row.querySelector('[data-size-qty]'),q);
              manual[i].preset=cents(row.querySelector('[data-size-total]'));
              manual[i].selectedCart=cart(false);
            });
          }
          return manual;
        },args);
        quantities.forEach((q,i)=>{
          const a=instant[i], b=product[i], preset=a.preset??b.preset;
          const base=choices[size]?.price??b.fallback;
          const pct=sheet?0:q>=250?50:q>=100?40:q>=50?30:q>=15?20:0;
          const expected=Math.ceil(base*(100-pct)/100)*q;
          const checks={home:a.manual,expected};
          const tableOnly=args.chip==null && args.index==null;
          if(!tableOnly)checks.button=preset;
          for(const name of ['manual','preset','cart','payload','popup','tier']) if(name in b)checks[name]=b[name];
          if(b.selectedCart)Object.assign(checks,{selectedCart:b.selectedCart.cart,selectedPayload:b.selectedCart.payload});
          if(!sheet)checks.uploadDefault=b.initial;
          const errors=Object.keys(checks).filter(k=>checks[k]!==expected);
          if(sheet){
            const link=links[i];
            if(link.qty!==q || (key==='gang' ? link.index!==args.index || link.total!==expected :
              link.length!==h || link.unit!==base))errors.push('sheet preselection');
          }else{
            if(b.loaded!==base)errors.push('upload initial');
            const defaultMatches=([dw,dh,dq])=>+dw===w&&+dh===h&&+dq===q;
            if(defaultMatches(popupDefault)&&Math.round(+popupDefault[3].slice(1)*100)*q!==expected)errors.push('popup default');
            if(key==='dtf'&&defaultMatches(initial)&&Math.round(+initial[3].slice(1)*100)!==expected)errors.push('homepage default');
          }
          if(!Number.isInteger(expected))errors.push('missing rate');
          if(sheet&&(+new URL(a.url).searchParams.get('lengthIn')!==h||+new URL(a.url).searchParams.get('qty')!==q))errors.push('link');
          if(!sheet&&b.base!==base)errors.push('base');
          if(!sheet&&b.marker)errors.push('marker');
          if(errors.length)console.error(key,size,q,errors,checks);
          if(custom.includes(size)){
            if(errors.length||b.marker)throw Error('Custom size regression: '+size);
            return;
          }
          report.push([handle,size,q,a.manual,preset,errors.length?'FAIL':tableOnly?'N/A':'PASS',a.preset,b.manual,b.preset,b.popup,b.cart,b.payload,expected,b.initial]);
        });
      }
      console.log('Popup default',popupDefault);
    }
    console.log('Homepage initial',initial);
    if(only.length){
      if(pageErrors.length)throw Error(JSON.stringify(pageErrors.slice(0,3)));
      console.log(only.join(),report.length,'cases',report.filter(r=>r[5]==='FAIL').length,'failures');
      if(!report.length||report.some(r=>r[5]==='FAIL'))process.exitCode=1;
      return;
    }
    const switchingRates={};
    for(const key of ['dtf','uv']){
      const row=report.find(r=>r[0]===products[key][1]&&r[1]===initial[0]+'x'+initial[1]&&r[2]===1);
      switchingRates[key]=row[12];
    }
    await home.evaluate(({initial,switchingRates})=>{
      const el=k=>document.querySelector('[data-'+k+']');
      function inputs(w,h,q){
        for(const [k,n] of Object.entries({w,h,q})){
          el(k).value=n;el(k).dispatchEvent(new Event('input'));
        }
      }
      for(const key of ['gang','uvgang']){
        document.querySelector('[data-k="'+key+'"]').click();
        inputs(20,55,1);
        if(new URL(el('go').href).searchParams.get('lengthIn')!=='60')throw Error('Custom sheet fit');
        inputs(23,61,1);
        if(el('go').hasAttribute('href'))throw Error('Oversize sheet');
      }
      inputs(...initial.slice(0,3));
      for(const key of ['dtf','uv','dtf']){
        document.querySelector('[data-k="'+key+'"]').click();
        const expected=switchingRates[key];
        if(Math.round(+el('per').textContent.slice(1)*100)!==expected)throw Error('Switching '+key);
      }
    },{initial,switchingRates});
    const combinations=await pages.dtf.evaluate(async()=>{
      const el=s=>document.querySelector(s), inputs=(field,value)=>{
        const node=el('[data-size-'+field+']');
        node.value=value;
        node.dispatchEvent(new Event('input',{bubbles:true}));
      };
      const expect=(ok,message)=>{if(!ok)throw Error(message)};
      const report=[];
      const root=el('[data-dtf-order]');
      const order=root.dtfOrder;
      const add=async(name,w,h)=>{
        const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'"><rect width="40" height="40"/></svg>';
        const file=new File([svg],name+'.svg',{type:'image/svg+xml'});
        el('[data-upload-dropzone]').dispatchEvent(new CustomEvent('dtf:artwork-ready',{detail:{file}}));
        // The design already open stays on screen until the new one can be shown.
        const ready=()=>el('[data-size-row]')&&order.state().designs.find(d=>d.active)?.name===name+'.svg';
        for(let i=0;i<100&&!ready();i++)await new Promise(resolve=>setTimeout(resolve,10));
        expect(ready(),'Artwork not decoded');
        el('[data-notes-toggle]').checked=true;
        el('[data-notes]').value='Note '+name;
        el('.precut-label input').checked=name==='A';
      };
      el('[data-canvas-delete]').click();
      await add('A',600,600);
      inputs('w',10);
      await add('B',1200,600);
      const payload=()=>lines.cartItemsFor(serializeFixture(),[]).map((item,i)=>({...item,handle:'dtf-transfers',key:'key-'+i}));
      const amounts=(title,items,expected,compareProduct=true)=>{
        const cart={items,total_price:0};
        cartTest.render(cart);
        const lineItems=cartTest.prepareCheckout(items);
        const checkout=lineItems.reduce((n,line)=>n+Math.round(line.unitPrice*100)*line.quantity,0);
        const display='$'+(expected/100).toFixed(2);
        expect(!compareProduct||el('[data-order-total]').textContent==='Subtotal '+display,title+' editor');
        expect(el('[data-cart-drawer-subtotal]').textContent===display,title+' drawer');
        expect(cartTest.totalCents(cart)===expected&&checkout===expected,title+' totals');
        expect(lineItems.length===items.length&&new Set(lineItems.map(l=>l.printId)).size===items.length,title+' identity');
        for(const [i,l] of lineItems.entries()){
          const props=items[i].properties;
          expect(!('sheetFt' in l)&&!('_Fineyst sheet ft' in props)&&!('Sheet Length' in props),title+' sheet metadata');
          expect(l.artworkUrls.length===1&&l.artworkUrl===props._Artwork&&l.previewUrl===props._Preview,title+' references');
          expect(!Object.entries(props).some(([k,v])=>!k.startsWith('_')&&String(v).includes('https:')),title+' public URL');
          const index=l.designNotes==='Note A'?0:1;
          expect(l.designNotes===(index?'Note B':'Note A')&&l.preCut===(index?undefined:'yes'),title+' options');
          expect(l.artworkUrl.endsWith('design-'+index+'.png')&&l.previewUrl.endsWith('preview-'+index+'.png'),title+' mapping');
        }
        report.push({title,lines:lineItems.length,cartCents:cartTest.totalCents(cart),checkoutCents:checkout,status:'PASS'});
      };
      const [a,b]=payload();
      expect(a.properties.Size==='10.00" x 10.00"'&&b.properties.Size==='4.00" x 2.00"','dimensions');
      amounts('A and B',[a,b],776);
      // Exercise the actual request writers and drawer controls. All POSTs are aborted.
      const api=window.FineystCartDrawer;
      await api.addItems([a,b]).catch(()=>{});
      await api.requestCheckout({lineItems:api.prepareCheckout([a,b])}).catch(()=>{});
      for(const action of ['increase','decrease','remove']){
        el('[data-cart-drawer-action="'+action+'"]').click();
        for(let wait=0;wait<100 && el('[data-fineyst-cart-drawer]').classList.contains('is-busy');wait++)
          await new Promise(resolve=>setTimeout(resolve,10));
      }
      el('[data-designs] button').click();
      inputs('qty',15);
      amounts('A x15 plus B',payload(),8917);
      el('[data-size-add]').click();
      const last=el('[data-size-rows]').lastElementChild;
      const w=last.querySelector('[data-size-w]');
      w.value=3;w.dispatchEvent(new Event('input',{bubbles:true}));
      amounts('A x15 plus A 3x3 plus B',payload(),8954);
      amounts('Cart A increased to 50',[{...a,quantity:50},b],25937,false);
      amounts('Cart A removed',[b],37,false);
      amounts('Same design two independent rows',[{...a,quantity:14},{...a,properties:{...a.properties,'_Fineyst print id':'another'}}],11085,false);
      const rejected=fn=>{try{fn();return false}catch{return true}};
      expect(rejected(()=>order.lines()),'Failed upload must never submit');
      for(const invalid of [{quantity:0},{quantity:1.5},{properties:{}},{properties:{...a.properties,_Artwork:''}},
        {properties:{...a.properties,Size:'23" x 23"'}},{properties:{...a.properties,'_Fineyst base unit price':0}}]){
        expect(rejected(()=>cartTest.prepareCheckout([b,{...a,...invalid}])),'Invalid checkout accepted');
      }
      const old={...a,properties:{...a.properties,'_Fineyst sheet ft':'1'}};
      expect(!cartTest.prepareCheckout([old])[0].sheetFt,'Legacy sheet length');
      const gang={handle:'premium-dtf-gang-sheets',quantity:1,properties:{'_Fineyst sheet ft':'5','_Fineyst unit price':'49.99'}};
      expect(cartTest.prepareCheckout([gang])[0].sheetFt==='5','Missing actual sheet length');
      return report;
    });
    const assert=require('node:assert/strict');
    assert.deepEqual(requests.map(r=>r.path),['/cart/add.js','/apps/gang-sheet-builder/checkout','/cart/change.js','/cart/change.js','/cart/change.js']);
    assert.deepEqual(requests[0].body.items.map(i=>i.properties['_Fineyst unit price']),['7.39','0.37']);
    assert.deepEqual(requests[1].body.lineItems.map(i=>i.unitPrice),[7.39,0.37]);
    assert.deepEqual(requests.slice(2).map(r=>[r.body.id,r.body.quantity]),[['key-0',2],['key-0',1],['key-0',0]]);
    console.log('PASS request bodies: add, checkout, increase, minimum, remove (transport aborted)');
    fs.writeFileSync('tests/dtf-audit/payloads.json',JSON.stringify(combinations,null,2)+'\n');
    console.log(combinations.length,'local serialization and cart combinations');
    if(pageErrors.length)throw Error(JSON.stringify(pageErrors.slice(0,3)));
    const csv=['Product,Size,Quantity,Manual Price,Preset Price,PASS/FAIL,Home preset,Editor manual,Product preset,Popup,Cart,Checkout payload,Expected,Upload default with quantity'];
    for(const row of report)csv.push(row.map((n,i)=>i<3||i===5?n:n==null?'N/A':(n/100).toFixed(2)).join(','));
    fs.writeFileSync('tests/pricing.csv',csv.join('\n')+'\n');
    console.log(report.length,'cases', report.filter(r=>r[5]==='FAIL').length,'failures');
    if(report.some(r=>r[5]==='FAIL'))process.exitCode=1;

  } finally {await browser.close()}
})().catch(e=>{console.error(e.message,e.stack?.slice(0,500));process.exitCode=1});

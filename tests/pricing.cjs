// NODE_PATH should contain liquidjs and playwright-core. Run from theme root.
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
  const source = body.replace(/{%-?\s*render\s+'(?!pdp-price-calc|fineyst-uv-bands)[^%]*%}/g,'');
  html[key] = engine.parseAndRenderSync(source,{section,product:catalog[handle],all_products:catalog});
}
const theme = read('assets/theme.js').replaceAll('\r','').replace("  btn.addEventListener('click', function () {\n    if (addingToCart", "  window.lines = {sizeLineItems,gangSheetLineItems,cartItemsFor};\n  btn.addEventListener('click', function () {\n    if (addingToCart");
const drawer = read('assets/cart-drawer.js').split("  drawer.addEventListener('click'")[0] +
 'window.cartTest = {lineTotalCents,prepareCheckout};})();';
const quantities = [1,5,10,15,25,50,100,250];
(async()=>{
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const pages = {}, pageErrors=[];
    for(const key of Object.keys(html)){
      const p = pages[key] = await browser.newPage();
      p.on('pageerror',e=>pageErrors.push([key,e.message]));
      await p.route('**/*',route=>{
        const path = new URL(route.request().url()).pathname;
        const product = Object.keys(products).find(k=>path===catalog[products[k][1]].url);
        if(route.request().isNavigationRequest()) return route.fulfill({contentType:'text/html',body:
          '<meta charset=utf-8><div data-fineyst-cart-drawer></div>'+html[key]+'<script>'+theme+'</script><script>'+drawer+'</script>'});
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
            const items=lines.cartItemsFor((sheet?lines.gangSheetLineItems:lines.sizeLineItems)(btn,[]),[]);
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
          const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w*dpi+'" height="'+h*dpi+'"/>';
          const file=new File([svg],'test.svg',{type:'image/svg+xml'});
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
            if(row===first||+row.querySelector('[data-size-w]').value!==w||+row.querySelector('[data-size-h]').value!==h)throw Error('Wrong selected dimensions');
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
    if(pageErrors.length)throw Error(JSON.stringify(pageErrors.slice(0,3)));
    const csv=['Product,Size,Quantity,Manual Price,Preset Price,PASS/FAIL,Home preset,Editor manual,Product preset,Popup,Cart,Checkout payload,Expected,Upload default with quantity'];
    for(const row of report)csv.push(row.map((n,i)=>i<3||i===5?n:n==null?'N/A':(n/100).toFixed(2)).join(','));
    fs.writeFileSync('tests/pricing.csv',csv.join('\n')+'\n');
    console.log(report.length,'cases', report.filter(r=>r[5]==='FAIL').length,'failures');
    if(report.some(r=>r[5]==='FAIL'))process.exitCode=1;

  } finally {await browser.close()}
})().catch(e=>{console.error(e.message,e.stack?.slice(0,500));process.exitCode=1});

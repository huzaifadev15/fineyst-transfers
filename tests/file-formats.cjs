// Accepted file formats: the picker, badges, instructions, messages and actual behaviour must agree on every page.
// Needs playwright-core on NODE_PATH, Chrome and the Shopify CLI preview on 127.0.0.1:9292. Uploads are answered by this
// file and every other write is blocked. Pass 1440 or 390 for one width.
const {chromium}=require('playwright-core'),zlib=require('node:zlib'),assert=require('node:assert/strict'),fs=require('node:fs');
const base='http://127.0.0.1:9292',dir='tests/file-formats-audit',widths=process.argv.slice(2).length?process.argv.slice(2).map(Number):[1440,390],results=[];
const accept='.png,.jpg,.jpeg,.webp,.svg,.pdf,.ai,image/png,image/jpeg,image/webp,image/svg+xml,application/pdf',badges=['JPEG','JPG','PDF-compatible AI','PNG','SVG','Single-page PDF','WEBP'];
const refused=['eps','psd','tif','tiff','gif'],tracker=/google|facebook|tiktok|clarity|shop\.app|web-pixels|\/wpm\/|monorail|otlp|\.mp4$/;
const crc=b=>{let c=~0;for(const x of b){c^=x;for(let k=0;k<8;k++)c=c&1?0xedb88320^c>>>1:c>>>1}return ~c>>>0},chunk=(t,d)=>{const h=Buffer.alloc(4),e=Buffer.alloc(4),b=Buffer.concat([Buffer.from(t),d]);h.writeUInt32BE(d.length);e.writeUInt32BE(crc(b));return Buffer.concat([h,b,e])};
const png=(w=1500,h=900)=>{const i=Buffer.alloc(13);i.writeUInt32BE(w,0);i.writeUInt32BE(h,4);i[8]=8;i[9]=2;const row=Buffer.alloc(1+w*3,60);row[0]=0;return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',i),chunk('IDAT',zlib.deflateSync(Buffer.concat(Array(h).fill(row)))),chunk('IEND',Buffer.alloc(0))])};
const pdf=()=>{const s='0 0.5 0 rg 50 50 300 200 re f',o=['<</Type/Catalog/Pages 2 0 R>>','<</Type/Pages/Count 1/Kids[3 0 R]>>','<</Type/Page/Parent 2 0 R/MediaBox[0 0 432 288]/Contents 4 0 R/Resources<<>>>>','<</Length '+s.length+'>>stream\n'+s+'\nendstream'];let b='%PDF-1.4\n';const at=[];o.forEach((x,i)=>{at.push(b.length);b+=(i+1)+' 0 obj'+x+'endobj\n'});const x=b.length;return Buffer.from(b+'xref\n0 5\n0000000000 65535 f \n'+at.map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer<</Size 5/Root 1 0 R>>\nstartxref\n'+x+'\n%%EOF')};
const svg=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="900"><rect width="900" height="700" fill="#0B3D2E"/></svg>');
const mime={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',svg:'image/svg+xml',pdf:'application/pdf',ai:'application/postscript',eps:'application/postscript',psd:'image/vnd.adobe.photoshop',tif:'image/tiff',tiff:'image/tiff',gif:'image/gif'};
const bad={eps:'%!PS-Adobe-3.0 EPSF-3.0',psd:'8BPS',tif:'II*\0\x08\0\0\0',tiff:'II*\0\x08\0\0\0',gif:'GIF89a'};
const pages=[['Homepage','/'],['FAQs','/pages/faqs'],['DTF by Size','/products/dtf-transfers'],['UV DTF Perma Stickers','/products/uv-dtf-perma-stickers'],['DTF Gang Sheet Upload','/products/premium-dtf-gang-sheets'],['UV DTF Gang Sheet Upload','/products/uv-dtf-gang-sheet-upload'],['DTF Gang Sheet Builder','/products/build-your-own-gang-sheet'],['UV DTF Gang Sheet Builder','/products/uv-dtf-gang-sheet-builder'],...(process.env.APPAREL||'').split(',').filter(Boolean).map(h=>['Apparel: '+h,'/products/'+h])];

(async()=>{
  fs.mkdirSync(dir,{recursive:true});
  const browser=await chromium.launch({channel:'chrome'});
  for(const width of widths){
    const ctx=await browser.newContext({viewport:{width,height:width>800?900:844},hasTouch:width<800,isMobile:width<800}),p=await ctx.newPage(),uploads=[],errors=[];p.setDefaultTimeout(15000);
    p.on('pageerror',e=>{if(!/Failed to fetch/.test(e.message))errors.push(e.message)});
    await ctx.route('**/*',r=>{const q=r.request(),u=new URL(q.url());if(u.pathname==='/apps/gang-sheet-builder/upload'){uploads.push((q.postDataBuffer().subarray(0,400).toString('latin1').match(/filename="([^"]*)"/)||[])[1]);return r.fulfill({json:{url:'https://example.invalid/'+uploads.length+'.png'}})}return q.method()!=='GET'||tracker.test(q.url().split('?')[0])&&!/fonts/.test(q.url())?r.abort():r.continue()});
    const test=async(name,fn)=>{try{const d=await fn();results.push({width,test:name,status:'PASS',detail:d||''});console.log('PASS',width,name,(d||'').slice(0,220))}catch(e){results.push({width,test:name,status:'FAIL',detail:e.message.slice(0,400)});console.log('FAIL',width,name,e.message.slice(0,400))}};
    const text=s=>p.locator(s).first().textContent().then(t=>t.replace(/\s+/g,' ').trim()),shot=(sel,name)=>p.locator(sel).first().evaluate(e=>{document.documentElement.style.scrollBehavior='auto';e.scrollIntoView({block:'center'})}).then(()=>p.waitForTimeout(350)).then(()=>p.screenshot({path:dir+'/'+name+'-'+width+'.png'}));
    let made;
    for(const [name,path] of pages){
      await p.goto(base+path+'?country=US',{waitUntil:'domcontentloaded',timeout:60000});await p.waitForTimeout(1500);
      made=made||await p.evaluate(async()=>{const c=document.createElement('canvas');c.width=1500;c.height=900;const x=c.getContext('2d');x.fillStyle='#0B3D2E';x.fillRect(0,0,1500,900);const o={};for(const t of ['jpeg','webp'])o[t]=c.toDataURL('image/'+t).split(',')[1];return o});
      const file=ext=>({name:'art.'+ext,mimeType:mime[ext],buffer:bad[ext]?Buffer.from(bad[ext],'latin1'):ext==='png'?png():ext==='svg'?svg:/pdf|ai/.test(ext)?pdf():Buffer.from(made[ext==='webp'?'webp':'jpeg'],'base64')});
      await test(name+': wording, badges and picker agree',async()=>{
        const r=await p.evaluate(()=>{const m=document.body.cloneNode(true);const ld=[...m.querySelectorAll('script[type="application/ld+json"]')].map(s=>s.textContent).join(' ');m.querySelectorAll('script,style,svg').forEach(e=>e.remove());return {t:(m.textContent+' '+ld).replace(/<[^>]+>/g,' ').replace(/\s+/g,' '),alts:[...document.images].map(i=>i.alt).join(' | '),pick:[...document.querySelectorAll('main input[type=file]')].map(i=>i.accept),chips:[...document.querySelectorAll('.upload-type,.pdp-dtf-chip')].map(e=>e.textContent.trim()).sort(),over:document.documentElement.scrollWidth-innerWidth}});
        const claims=[];for(const m of (r.t+' '+r.alts).matchAll(/\b(EPS|PSD|TIFF?)\b/gi)){const near=(r.t+' '+r.alts).slice(Math.max(0,m.index-60),m.index+110);if(!/not accepted right now|Export (your artwork|them|those)/.test(near))claims.push(near)}
        assert.deepEqual(claims,[]);for(const a of r.pick)assert.equal(a,accept);if(r.pick.length)assert.deepEqual(r.chips,badges);assert(r.over<=1,'overflow '+r.over);return r.pick.length+' picker(s)'});
      if(name==='FAQs')await test('FAQs: answer names every accepted format',async()=>{const q=p.locator('details:has-text("What file types can I upload")').first();await q.locator('summary').click();const t=(await q.textContent()).replace(/\s+/g,' ');for(const x of ['PNG, JPG, JPEG, WEBP, SVG, single-page PDF and PDF-compatible AI','up to 20 MB','builders accept PNG, JPG, SVG and PDF','Export your artwork as a PNG or single-page PDF'])assert(t.includes(x),x);await shot('details:has-text("What file types can I upload")','faqs')});
      if(/by Size|Stickers/.test(name)){
        const row=async f=>{await p.setInputFiles('[data-upload-input]',f);await p.waitForFunction(()=>{const e=document.querySelector('.upload-file-list li');return e&&!/Processing/.test(e.textContent)},null,{timeout:30000})},drop=()=>p.locator('.upload-file-remove').first().evaluate(e=>e.click());
        await test(name+': instructions list the same formats',async()=>{const t=await text('.pdp-acc');for(const x of ['JPEG','WEBP','SVG','single-page PDF','PDF-compatible AI','up to 20 MB'])assert(t.includes(x),x);assert.equal(await text('.upload-types-label'),'Accepted File Types (up to 20 MB each):');await shot('[data-upload-dropzone]',name.toLowerCase().replace(/ /g,'-'))});
        for(const ext of ['png','jpg','jpeg','webp','svg','pdf','ai'])await test(name+': accepts '+ext.toUpperCase(),async()=>{const n=uploads.length;await row(file(ext));assert.match(await text('.upload-file-list li'),/Uploaded/);assert.equal(uploads[n],'art.'+ext);await drop()});
        for(const ext of refused)await test(name+': refuses '+ext.toUpperCase(),async()=>{const n=uploads.length;await row(file(ext));const m=await text('.upload-file-list li');assert.match(m,ext==='gif'?/This file type is not supported\. Use a PNG/:new RegExp(ext.toUpperCase()+' files are not accepted right now\\. Use a PNG, JPG, JPEG, WEBP, SVG, single-page PDF or PDF-compatible AI'));assert.equal(uploads.length,n);if(ext==='tiff')await shot('.upload-file-list','refused-'+name.toLowerCase().replace(/ /g,'-'));await drop();return m});
        await test(name+': Design Studio refuses TIFF and takes PNG',async()=>{await p.locator('[data-open-studio]').first().evaluate(e=>e.click());await p.waitForSelector('.fs-ov #cv');await p.locator('.fs-ov [data-tab="uploads"]').click();assert.match(await text('#pn .fs-note'),/^PNG, JPG, JPEG, WEBP or SVG\./);await p.setInputFiles('#uf',file('tif'));assert.match(await text('#ts'),/art\.tif cannot be added/);await p.setInputFiles('#uf',file('png'));await p.waitForSelector('#ug .fs-card img',{state:'attached'});p.once('dialog',d=>d.accept());await p.locator('.fs-ov #x').click();await p.waitForSelector('.fs-ov',{state:'detached'})});
      }
      if(name.startsWith('Apparel')){
        for(const ext of refused)await test(name+': refuses '+ext.toUpperCase()+' and stays on the page',async()=>{await p.setInputFiles('[data-dtf-input]',file(ext));await p.waitForTimeout(400);assert(p.url().includes(path));const m=await text('[data-dtf-text]');assert.match(m,ext==='gif'?/not supported/:new RegExp(ext.toUpperCase()+' files are not accepted right now'));return m});
        await shot('[data-dtf-drop]',path.split('/').pop());
        await test(name+': PNG is handed to DTF by Size and uploads there',async()=>{const n=uploads.length;await p.setInputFiles('[data-dtf-input]',file('png'));await p.waitForURL('**/products/dtf-transfers*',{waitUntil:'domcontentloaded',timeout:30000});await p.waitForFunction(()=>/Uploaded/.test(document.querySelector('.upload-file-list li')?.textContent||''),null,{timeout:30000});assert.equal(uploads[n],'art.png')});
      }
    }
    await test('No script errors',async()=>assert.deepEqual([...new Set(errors)],[]));
    await ctx.close();
  }
  await browser.close();
  for(const w of widths)fs.writeFileSync(dir+'/results-'+w+'.json',JSON.stringify(results.filter(r=>r.width===w),null,1));
  const fails=results.filter(r=>r.status==='FAIL').length;console.log(results.length-fails+'/'+results.length+' passed');process.exitCode=fails?1:0;
})();

// Compact "Add another design" uploader on DTF and UV DTF by Size.
//   node tests/by-size-uploader-browser.cjs dtf|uv 1440|390
// Needs NODE_PATH with playwright-core and the theme preview on port 9292. Every upload is answered here; nothing reaches the server.
const fs=require('node:fs'),assert=require('node:assert/strict'),L=require('./dtf-editor-lib.cjs');
const kind=process.argv[2],width=+process.argv[3],phone=width<700,out=__dirname+'/uv-editor-audit';
const shot=(p,n)=>p.screenshot({path:out+'/after/'+kind+'-'+n+'-'+width+'.png'});
let bad=0;const results=[];
(async()=>{
 const b=await L.chromium.launch({channel:'chrome'});
 const p=await L.open(b,{width,height:phone?844:900,page:kind==='uv'?L.uvUrl:L.url});
 // Each upload gets its own URL. "hold" parks requests so the test decides when and how they finish.
 let mode='ok',n=0;const held=[];
 await p.route('**/apps/gang-sheet-builder/upload',r=>{
  const id=++n,reply=(ok=true)=>r.fulfill(ok?{json:{url:'https://example.invalid/'+id+'.png'}}:{status:500,json:{error:'x'}}).catch(()=>{});
  if(mode==='hold')held.push({id,reply});else if(mode==='net')r.abort('connectionfailed');else reply(mode==='ok');
 });
 const test=async(name,fn)=>{try{const d=await fn();results.push({name,status:'PASS',detail:d});console.log('PASS',name,d===undefined?'':JSON.stringify(d))}catch(e){bad++;results.push({name,status:'FAIL',detail:e.message});console.log('FAIL',name,e.message.split('\n').slice(0,6).join(' ').slice(0,400))}};
 const q=s=>p.locator(s),items=q('.upload-file-item'),act=(i,a)=>items.nth(i).locator('[data-file-action='+a+']');
 const st=()=>p.evaluate(()=>{const s=document.querySelector('[data-dtf-order]').dtfOrder.state();return {n:s.designs.length,names:s.designs.map(d=>d.name),pending:s.designs.filter(d=>d.pending).length,failed:s.designs.filter(d=>d.failed).length,limit:s.limit,error:s.error}});
 const urls=()=>p.evaluate(()=>document.querySelector('[data-dtf-order]').dtfOrder.lines().map(l=>l.artworkUrls[0]));
 const blocked=()=>q('[data-checkout-btn]').isDisabled();
 const status=()=>q('[data-ed-upload-status]').textContent();
 const settle=()=>p.waitForFunction(()=>!document.querySelector('[data-dtf-order]').dtfOrder.state().designs.some(d=>d.pending));
 const waitHeld=c=>p.waitForTimeout(0).then(async()=>{for(let i=0;i<60&&held.length<c;i++)await p.waitForTimeout(50);assert.equal(held.length,c,'uploads in flight')});
 const pick=async(click,files)=>{const [c]=await Promise.all([p.waitForEvent('filechooser'),click()]);if(files)await c.setFiles(files);await p.waitForTimeout(250)};
 const add=files=>pick(()=>q('[data-ed-add]').click(),files);
 const clear=async()=>{while((await st()).n){await act(0,'remove').evaluate(e=>e.click());await p.waitForTimeout(40)}};
 const pics={};for(const [k,w,h] of [['one',1200,1200],['two',900,900],['three',800,1600],['four',1600,800],['five',700,700]])pics[k]=await L.art(p,k+'.png',w,h);
 const bar=()=>q('.upload-card').boundingBox();
 // The product video comes from Shopify Admin and changed after the "before" shots, so it is left out: hidden on UV (there was none), masked on DTF.
 const sameAsBefore=async()=>{
  if(kind==='uv')await p.addStyleTag({content:'.gallery-videos{display:none}'});
  const v=kind==='uv'?null:await p.evaluate(()=>{scrollTo(0,0);const r=document.querySelector('.gallery-videos').getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]});
  await p.evaluate(()=>scrollTo(0,0));await p.mouse.move(0,0);await p.waitForTimeout(500);
  const now=(await p.screenshot()).toString('base64'),was=fs.readFileSync(out+'/before/'+kind+'-pre-upload-'+width+'.png').toString('base64');
  return p.evaluate(async([a,c,v])=>{const load=async s=>{const i=new Image();i.src='data:image/png;base64,'+s;await i.decode();const k=document.createElement('canvas');k.width=i.width;k.height=i.height;const g=k.getContext('2d');g.drawImage(i,0,0);return g.getImageData(0,0,i.width,i.height)};const x=await load(a),y=await load(c);if(x.width!==y.width||x.height!==y.height)return 1;let d=0;for(let i=0;i<x.data.length;i+=4){const px=i/4%x.width,py=Math.floor(i/4/x.width);if(v&&px>=v[0]-1&&px<=v[2]+1&&py>=v[1]-1&&py<=v[3]+1)continue;if(Math.abs(x.data[i]-y.data[i])+Math.abs(x.data[i+1]-y.data[i+1])+Math.abs(x.data[i+2]-y.data[i+2])>40)d++}return d/(x.data.length/4)},[now,was,v]);
 };
 await test('First-upload screen looks the same as before this change',async()=>{
  const d=await sameAsBefore();assert(d<.002,'changed pixels '+d);for(const s of ['.ed-add','.ed-list-toggle','.ed-file-details'])assert(!await q(s).isVisible(),s);assert(await q('[data-upload-browse]').isVisible());return d;
 });
 await test('After the first design the large upload box becomes one compact row',async()=>{
  await L.upload(p,pics.one);const h=(await bar()).height;
  for(const s of ['.upload-dz-main','.upload-types','[data-upload-browse]'])assert(!await q(s).first().isVisible(),s);
  assert(!(await q('.pdp-info :is(h2,h3):visible').allTextContents()).some(s=>/another design/i.test(s)),'duplicate heading');
  assert(h<=(phone?180:122),'height '+h);assert.match(await q('.ed-add-count').textContent(),/1\s*\/\s*25/);assert.equal(await status(),'Design uploaded.');
  const a=await q('[data-ed-add]').boundingBox();assert(a.height>=45);if(phone)assert(Math.abs(a.width-(await bar()).width)<2);
  assert(!await q('.upload-card [data-checkout-btn]').count());
  await q('.upload-card').evaluate(e=>scrollTo(0,e.getBoundingClientRect().top+scrollY-400));await p.waitForTimeout(400);await shot(p,'uploader');return {height:Math.round(h)};
 });
 await test('Row has a full-name tooltip, labelled buttons and readable status',async()=>{
  assert.equal(await act(0,'select').getAttribute('title'),'one.png');assert.equal(await act(0,'remove').getAttribute('aria-label'),'Remove one.png');assert.equal(await act(0,'replace').getAttribute('aria-label'),'Replace one.png');assert.equal(await q('.upload-file-ok').textContent(),'Uploaded');
 });
 await test('File details open and close',async()=>{
  const d=q('[data-ed-details]'),t=q('#ed-file-details');await d.click();assert(await t.isVisible());assert.equal(await d.getAttribute('aria-expanded'),'true');assert.match(await t.textContent(),/PNG.*SVG.*PDF.*20 MB.*25/);await d.press('Enter');assert(!await t.isVisible());
 });
 await test('Cancelling the file picker changes nothing',async()=>{const a=await st(),c=n;await add(null);await add([]);assert.deepEqual(await st(),a);assert.equal(n,c)});
 await test('Add opens one picker, sends one request per file, and the same file can be added again',async()=>{
  let opened=0;const count=()=>opened++;p.on('filechooser',count);const c=n;await add(pics.one);await settle();assert.equal(opened,1);assert.equal(n,c+1);assert.equal((await st()).n,2);
  await add(pics.one);await settle();assert.equal((await st()).n,3);assert.equal(n,c+2);p.off('filechooser',count);assert.equal(new Set(await urls()).size,3);
 });
 await test('Dropping files on the compact area adds them once',async()=>{
  const c=n;await p.evaluate(b64=>{const t=new DataTransfer();t.items.add(new File([Uint8Array.from(atob(b64),x=>x.charCodeAt(0))],'dropped.png',{type:'image/png'}));document.querySelector('.ed-add').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:t}))},pics.two.buffer.toString('base64'));
  await p.waitForTimeout(200);await settle();assert.equal((await st()).n,4);assert.equal(n,c+1);
 });
 await test('More than three designs: open design shown, the rest behind "View all designs"',async()=>{
  const t=q('[data-ed-list-toggle]');assert.equal(await t.textContent(),'View all designs (4)');assert.equal(await q('.upload-file-item:visible').count(),1);await shot(p,'uploader-list-closed');
  await t.click();assert.equal(await q('.upload-file-item:visible').count(),4);assert.equal(await t.getAttribute('aria-expanded'),'true');await shot(p,'uploader-list-open');
  await act(2,'select').click();assert(await items.nth(2).evaluate(e=>e.classList.contains('is-current')));assert.equal(await q('[data-designs] [aria-pressed=true]').textContent(),'3. one.png');await t.click();
  assert.equal(await q('.upload-file-item:visible .upload-file-name').textContent(),'3. one.png');
 });
 await test('A failed upload blocks the cart, stays visible in a closed list, and Retry fixes it',async()=>{
  mode='fail';await add(pics.three);await settle();
  assert.equal((await st()).failed,1);assert(await blocked());assert.match(await status(),/1 of 5 designs failed/);assert(await q('.upload-file-item.is-error').isVisible());
  await q('[data-designs] button').first().click();assert.equal(await q('.upload-file-item:visible').count(),2,'open design and the failed one');await shot(p,'uploader-failed');
  mode='net';await act(4,'retry').focus();await p.keyboard.press('Enter');await p.waitForTimeout(150);await settle();assert.match(await q('.upload-file-err').textContent(),/connection/);
  assert(await p.evaluate(()=>!!document.activeElement.closest('.upload-file-item')),'focus stays in the row');
  mode='ok';await act(4,'retry').click();await p.waitForTimeout(100);await settle();assert.equal((await st()).failed,0);assert(!await blocked());assert.match(await status(),/All 5 designs uploaded/);
 });
 await test('Cart is blocked and progress announced while a file uploads',async()=>{
  await clear();mode='hold';held.length=0;await q('[data-upload-input]').first().setInputFiles(pics.one);await waitHeld(1);
  assert(await blocked());assert.match(await status(),/Processing 1 of 1/);assert.match(await q('.upload-file-progress-msg').textContent(),/Processing/);if(phone)assert(await q('[data-ed-bar-add]').isDisabled());
  held[0].reply();await settle();assert(!await blocked());
 });
 await test('Replacing during an upload ignores the late first answer',async()=>{
  held.length=0;await add(pics.two);await waitHeld(1);await pick(()=>act(1,'replace').click(),pics.four);await waitHeld(2);
  held[1].reply();await settle();const want='https://example.invalid/'+held[1].id+'.png';held[0].reply();await p.waitForTimeout(300);
  assert.equal((await st()).names[1],'four.png');assert.equal((await urls())[1],want);
  held.length=0;await pick(()=>act(1,'replace').click(),pics.five);await waitHeld(1);assert(await blocked());await pick(()=>act(1,'replace').click(),pics.two);await waitHeld(2);held[0].reply(false);await p.waitForTimeout(300);assert.equal((await st()).failed,0,'late failure ignored');assert(await blocked());held[1].reply();await settle();assert.equal((await urls())[1],'https://example.invalid/'+held[1].id+'.png');
 });
 await test('Removing during an upload leaves no trace',async()=>{
  held.length=0;await add(pics.three);await waitHeld(1);await act(2,'remove').click();held[0].reply();await p.waitForTimeout(300);assert.deepEqual((await st()).names,['one.png','two.png']);assert(!await blocked());assert.equal((await urls()).length,2);
 });
 await test('Replace keeps size, quantity and notes, and cancelling it changes nothing',async()=>{
  mode='ok';await q('[data-designs] button').nth(1).click();await q('[data-ed-qty]').fill('50');await q('[data-notes-toggle]').check();await q('[data-notes]').fill('Keep me');
  const rows=()=>p.evaluate(()=>[...document.querySelectorAll('[data-size-row] input')].map(i=>i.value));const a=await rows(),s=await st();
  await pick(()=>act(1,'replace').click(),null);assert.deepEqual(await st(),s);await pick(()=>act(1,'replace').click(),pics.five);await settle();
  assert.deepEqual(await rows(),a);assert.equal(await q('[data-notes]').inputValue(),'Keep me');
 });
 await test('Unusable files say why, offer no Retry, and can be replaced',async()=>{
  const f=(name,mimeType,buffer)=>({name,mimeType,buffer});const c=n;
  await add([f('a.psd','image/vnd.adobe.photoshop',Buffer.from('x')),f('b.exe','application/octet-stream',Buffer.from('x')),f('c.png','image/png',Buffer.alloc(0)),f('d.png','image/png',Buffer.from('not an image')),f('e.png','image/png',Buffer.alloc(20*1024*1024+1))]);await settle();
  assert(await q('[data-dtf-order]').evaluate(e=>e.classList.contains('is-editing')),'editor stays open');assert(await q('.editor-stage').isVisible());assert.equal(await q('[data-designs] [aria-pressed=true]').textContent(),'2. five.png');
  assert(await q('[data-designs] button').nth(2).isDisabled(),'an unreadable file cannot be opened');
  assert.equal((await st()).failed,5);assert.equal(n,c,'nothing sent');assert.equal(await q('[data-file-action=retry]').count(),0);assert.equal(await q('.upload-file-item.is-error:visible').count(),5);assert(await blocked());
  const e=await q('.upload-file-err').allTextContents();assert.match(e[0],/PSD files are not accepted/);assert.match(e[1],/not supported/);assert.match(e[2],/20 MB/);assert.match(e[3],/could not be read/);assert.match(e[4],/20 MB/);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)<=0);await shot(p,'uploader-invalid');
  await pick(()=>act(2,'replace').click(),pics.four);await settle();assert.equal((await st()).failed,4);for(let i=6;i>2;i--)await act(i,'remove').click();assert.equal((await st()).failed,0);assert(!await blocked());return e;
 });
 await test('At 25 files adding stops, Replace and Remove still work',async()=>{
  const k=(await st()).n;await add(Array.from({length:25-k},(_,i)=>({...pics.five,name:'f'+i+'.png'})));await settle();
  const s=await st();assert.equal(s.n,25);assert.equal(s.limit,25);assert(await q('[data-ed-add]').isDisabled());assert(await q('[data-upload-input]').first().isDisabled());assert.match(await q('[data-ed-add-hint]').textContent(),/Limit reached/);assert(await q('[data-ed-add-hint]').isVisible());await shot(p,'uploader-limit');
  let msg='';p.once('dialog',d=>{msg=d.message();d.accept()});await p.evaluate(()=>{const t=new DataTransfer();t.items.add(new File(['x'],'z.png',{type:'image/png'}));document.querySelector('.ed-add').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:t}))});await p.waitForTimeout(150);assert.match(msg,/up to 25/);assert.equal((await st()).n,25);
  const c=q('.upload-file-item.is-current');await pick(()=>c.locator('[data-file-action=replace]').click(),pics.two);await settle();assert.equal((await st()).n,25);assert(!await blocked());
  await q('.upload-file-item.is-current [data-file-action=remove]').click();assert.equal((await st()).n,24);assert(!await q('[data-ed-add]').isDisabled());assert(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)<=0);
 });
 await test('One Add to Cart is reachable at every scroll position',async()=>{
  const end=await p.evaluate(()=>document.documentElement.scrollHeight-innerHeight),seen=new Set();
  for(let y=0;y<=end;y+=600){await p.evaluate(y=>scrollTo({top:y,behavior:'instant'}),y);await p.waitForTimeout(90);
   const c=await p.evaluate(()=>[...document.querySelectorAll('[data-dtf-order] :is([data-checkout-btn],[data-ed-bar-add])')].filter(e=>e.offsetWidth&&!e.closest('[inert]')&&!e.closest('[hidden]')).length);assert.equal(c,1,'at '+y);seen.add(await q('[data-ed-bar]').isVisible())}
  return {barShown:[...seen]};
 });
 await test('Removing the last design restores the original upload screen and focus',async()=>{
  await clear();assert(!await q('.ed-add').isVisible());assert(await q('[data-upload-browse]').isVisible());assert(await blocked());const d=await sameAsBefore();assert(d<.002,'changed pixels '+d);
  await L.upload(p,pics.one);await act(0,'remove').focus();await p.keyboard.press('Enter');await p.waitForTimeout(150);assert(await p.evaluate(()=>document.activeElement.matches('[data-upload-browse]')));
  await L.upload(p,pics.one);assert.equal((await st()).n,1);
 });
 await test('No page errors',async()=>assert.deepEqual(p.errors,[]));
 await b.close();fs.writeFileSync(out+'/uploader-'+kind+'-'+width+'.json',JSON.stringify(results,null,1));
 console.log(kind,width,results.length-bad+'/'+results.length);process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1)});

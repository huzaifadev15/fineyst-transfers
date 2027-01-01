// Shared helpers for the DTF editor checks. Uploads are mocked and every other write request is blocked.
const {chromium}=require('playwright-core');
const url='http://127.0.0.1:9292/products/dtf-transfers?country=US';
const uvUrl='http://127.0.0.1:9292/products/uv-dtf-perma-stickers?country=US';
const TRACKERS=/google|facebook|tiktok|clarity|web-pixels|monorail|doubleclick|shop\.app/;
async function open(browser,{width=1440,height=900,touch=width<1100,page:path=url}={}) {
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch&&width<768,deviceScaleFactor:1});
  await ctx.route('**/*',r=>{
    const q=r.request(),u=q.url();
    if (q.method()==='POST'&&u.includes('/apps/gang-sheet-builder/upload')) return r.fulfill({json:{url:'https://example.invalid/x.png'}});
    if (!['GET','HEAD'].includes(q.method())||TRACKERS.test(new URL(u).host)) return r.abort('blockedbyclient');
    return r.continue();
  });
  const p=await ctx.newPage();
  p.errors=[];
  p.on('pageerror',e=>{if(!/shopifycloud|shop\.app/.test(e.stack||''))p.errors.push(e.message)});
  p.setDefaultTimeout(9000);
  await p.goto(path,{waitUntil:'domcontentloaded',timeout:60000});
  await p.waitForFunction(()=>document.querySelector('[data-dtf-order]')?.dtfOrder,null,{timeout:30000});
  await p.waitForTimeout(1200);
  return p;
}
// Original test art: round badge, transparent outside the circle unless jpeg.
async function art(p,name,w,h) {
  const b64=await p.evaluate(({w,h})=>{
    const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');
    const r=Math.min(w,h)*.06;g.fillStyle='#0b3d2e';g.beginPath();g.roundRect(0,0,w,h,r*4);g.fill();
    g.clearRect(w*.08,h*.08,w*.12,h*.05);
    g.fillStyle='#b6f000';g.font='bold '+Math.min(w,h)*.3+'px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText('FY',w/2,h/2);
    g.strokeStyle='#e0332b';g.lineWidth=r;g.strokeRect(r,r,w-2*r,h-2*r);
    return c.toDataURL('image/png').split(',')[1];
  },{w,h});
  return {name,mimeType:'image/png',buffer:Buffer.from(b64,'base64')};
}
async function upload(p,...files) {
  await p.locator('[data-upload-input]').first().setInputFiles(files);
  await p.waitForFunction(()=>document.querySelector('[data-dtf-order]').classList.contains('is-editing'));
  await p.waitForFunction(()=>!document.querySelector('.upload-file-progress-msg'));
  await p.waitForTimeout(500);
}
module.exports={chromium,url,uvUrl,open,art,upload};

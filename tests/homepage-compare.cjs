// Side-by-side before/after images from the saved screenshots. node tests/homepage-compare.cjs [name...]. Set DIR for another audit folder.
const {chromium}=require('playwright-core'),fs=require('node:fs');
const D=process.env.DIR||'tests/homepage-audit/',want=process.argv.slice(2);fs.mkdirSync(D+'compare',{recursive:true});
const names=fs.readdirSync(D+'before').map(f=>f.slice(0,-4)).filter(n=>fs.existsSync(D+'after/'+n+'.png')&&(!want.length||want.includes(n)));
(async()=>{const b=await chromium.launch({channel:'chrome'});
  for(const n of names){const p=await b.newPage({viewport:{width:900,height:300}}),w=+n.match(/(\d+)$/)[1],s=w===1440?720:w===768?512:w;
    const col=t=>`<div style="width:${s}px"><p style="margin:0;padding:10px;font:600 18px Arial;color:#fff;background:${t==='before'?'#8a3b12':'#1f6b2c'}">${t==='before'?'Before':'After'} (${w}px)</p><img width="${s}" style="display:block" src="data:image/png;base64,${fs.readFileSync(D+t+'/'+n+'.png').toString('base64')}"></div>`;
    await p.setContent(`<!doctype html><body style="margin:0;display:flex;gap:16px;align-items:flex-start;background:#d5d5d5;width:max-content">${col('before')}${col('after')}`);
    await p.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
    const [W,H]=await p.evaluate(()=>[document.body.offsetWidth,document.body.offsetHeight]);await p.setViewportSize({width:W,height:Math.min(H,1000)});
    await p.screenshot({path:D+'compare/'+n+'.png',fullPage:true});console.log(n,W+'x'+H);await p.close()}
  await b.close()})();

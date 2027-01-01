# Design Studio: intermittent `clearRect` error

Status: **unresolved**. Recorded 1 January 2027 on branch `uv-dtf-advanced-editor` (base `d54a48c`). No fix was made.

## What was seen

`tests/dtf-browser.cjs` failed its last check, "No uncaught theme script errors". The other 53 checks passed, including Design Studio undo, redo and Use Design. No customer-visible effect was seen.

```
FAIL No uncaught theme script errors Uncaught (in promise) TypeError: Cannot read properties of null (reading 'clearRect')
    at clearContext (https://cdnjs.cloudflare.com/ajax/libs/fabric.js/5.3.0/fabric.min.js:1:86115)
    at renderCanvas (https://cdnjs.cloudflare.com/ajax/libs/fabric.js/5.3.0/fabric.min.js:1:87404)
```

This excerpt is what remains. Later runs overwrote the full log of both failing runs.

## Runs

Product `/products/dtf-transfers`, desktop Chrome, local preview. Times are local, 1 January 2027.

| Time | Code state | Result |
|---|---|---|
| before 20:43 | Before the final polish | 54 of 54 |
| before 21:51 | Polish, editor sent a page-wide `resize` event | 53 of 54, error |
| about 21:53 | Same | 53 of 54, error |
| 21:56 | `resize` replaced by `header:measure` (current code) | 54 of 54 |
| 22:08 | Current code with `resize` put back, in a temporary copy of the test | No error |

## What is known

- The error is raised inside Fabric.js 5.3.0, which `assets/design-studio.js` loads. That file and `assets/design-tools.js` are unchanged by this branch.
- It means something drew on a canvas that no longer had a drawing context. `close()` (line 302) calls `fc.dispose()`, while loads started by `restore()` (line 152) and `document.fonts.load()` (lines 164, 200, 290) can still finish and draw later. This is the likely cause, not a confirmed one.

## What is not known

- **Whether it existed before this branch.** It has not been reproduced on the original code.
- **Whether the temporary `resize` event contributed.** Both failures happened while it was in place. One run with it restored was clean and showed it firing only while the studio was closed. That argues against it, but one run cannot rule out an intermittent cause. The event is no longer in the code.

## Steps in the failing test

1. Open the editor with a design and choose **Design Studio**.
2. Add text and wait for the font.
3. Undo, wait 750 ms, redo, wait 750 ms.
4. Choose **Use Design**, which closes the studio.

Run: `node tests/dtf-browser.cjs` (about 45 seconds; needs `playwright-core` on `NODE_PATH` and the preview on port 9292).

## Attempts to reproduce

All on `/products/uv-dtf-gang-sheet-upload`, which loads no editor files, with `theme.js` from `d54a48c`. None produced the error.

| Attempt | Result |
|---|---|
| Undo, then close the studio at once | No error |
| Close while a font is still loading slowly | No error |
| Image in the design: undo, close at once | No error |
| Image in the design: undo, close after 1.5 seconds | No error |

Script for the image attempts. Pass it the path of a saved copy of the original `theme.js` (`git show d54a48c:assets/theme.js`):

```js
const L=require('C:/Projects/fineyst-transfers/tests/dtf-editor-lib.cjs'),fs=require('fs');(async()=>{const b=await L.chromium.launch({channel:'chrome'});
const ctx=await b.newContext({viewport:{width:1440,height:900}});await ctx.route('**/*',r=>{const q=r.request();if(/assets\/theme\.js/.test(q.url()))return r.fulfill({contentType:'text/javascript',body:fs.readFileSync(process.argv[2],'utf8')});return ['GET','HEAD'].includes(q.method())?r.continue():r.abort()});
const p=await ctx.newPage();p.setDefaultTimeout(9000);const e=[];p.on('pageerror',x=>e.push(x.message+' | '+(x.stack||'').split('\n').slice(1,3).map(s=>s.trim().split(' ')[1]).join(' < ')));p.on('dialog',d=>d.accept());
await p.goto('http://127.0.0.1:9292/products/uv-dtf-gang-sheet-upload?country=US',{waitUntil:'domcontentloaded',timeout:40000});await p.waitForTimeout(3500);
console.log('editor files on page:',await p.evaluate(()=>[...document.scripts].filter(s=>/dtf-editor|dtf-by-size/.test(s.src)).length));
await p.locator('input[type=file]').first().setInputFiles(await L.art(p,'sheet.png',3300,900));await p.waitForTimeout(3500);
for(const [name,wait] of [['image design: undo, close after 1.5 s',1500],['image design: undo, close at once',0]]){e.length=0;
 await p.locator('[data-open-studio]:visible').first().click();await p.locator('.fs-ov #at').waitFor();await p.waitForTimeout(1800);await p.locator('.fs-ov #at').click();await p.waitForTimeout(1500);
 const n=await p.evaluate(w=>{const n=document.querySelectorAll('.fs-ov').length;document.querySelector('.fs-ov #un').click();setTimeout(()=>document.querySelector('.fs-ov #x').click(),w);return n},wait);await p.waitForTimeout(wait+2500);console.log(name,'->',e.length?e:'no error')}
await b.close()})().catch(x=>{console.error(x.message);process.exit(1)})
```

## Next steps

1. Run the failing test repeatedly on `main` and on this branch, and compare how often the error appears.
2. If it is confirmed, ignore drawing in `design-studio.js` after the studio has closed, and add a check for it.

/* assets/design-studio.js
 * Fineyst Design Studio: full-screen editor with Text, Uploads, Elements,
 * Layers, My Designs and Pre-Made Designs. Built on Fabric.js (cdnjs).
 * Open it from any element with  data-open-studio  (or FineystStudio.open()).
 * "Use Design" fires  document 'dtf:artwork-edited' { detail:{ file } }  (trimmed PNG, ~300 DPI)
 * which your existing upload script already turns into an upload.
 * On the gang sheet upload pages it opens on the selected sheet (gangOrder.studio() in gang-upload.js),
 * exports the whole sheet at its real size, and adds detail.studio so the layers can be edited again.
 */
(() => {
if (window.FineystStudio) return;
// Working pixels per inch: 100 (export is x3 = 300 DPI). Long gang sheets use fewer so the canvas stays small enough for phones.
const ppiFor = (w, h) => Math.floor(Math.min(100, Math.sqrt(8e6 / (w * h)), 16000 / Math.max(w, h)));
const SIZES = [[4, 4], [8, 8], [11, 11], [12, 17], [15, 15], [22, 22]];
const FONTS = ['Montserrat', 'Anton', 'Bungee', 'Pacifico', 'Bangers', 'Lobster', 'Oswald', 'Archivo Black', 'Permanent Marker', 'Playfair Display', 'Arial', 'Georgia'];
const SWATCH = ['#0B3D2E', '#B6F000', '#111111', '#ffffff', '#e11d48', '#f97316', '#facc15', '#0ea5e9', '#1b3fa0', '#a855f7', '#ec4899'];
const DK = 'fy-studio-designs';
const $ = (s, r = document) => r.querySelector(s);
const el = h => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const getD = () => { try { return JSON.parse(localStorage.getItem(DK) || '[]') } catch (e) { return [] } };
const putD = a => { try { localStorage.setItem(DK, JSON.stringify(a)); return true } catch (e) { return false } };

// Move a saved design to another working resolution. Its printed size does not change.
const rescale = (json, k) => {
  if (Math.abs(k - 1) < 1e-6) return json;
  const d = JSON.parse(json);
  d.objects.forEach(o => { o.left *= k; o.top *= k; o.scaleX *= k; o.scaleY *= k });
  return JSON.stringify(d);
};
// SVG pictures added to a sheet, by link. They are redrawn sharp at any size, so they have no DPI.
const vectors = new Set();

const css = `
.fs-ov,.fs-ov *{box-sizing:border-box}
.fs-ov{--g:#0B3D2E;--l:#B6F000;--line:#e3e8e5;--soft:#f3f6f4;position:fixed;inset:0;z-index:2147483000;background:rgba(8,20,15,.55);padding:12px;display:flex;font:14px/1.4 Montserrat,system-ui,sans-serif;color:#12201a}
.fs{background:#fff;border-radius:14px;flex:1;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 24px 70px rgba(0,0,0,.35)}
.fs button{font:inherit;cursor:pointer}
.fs-top{display:flex;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid var(--line)}
.fs-top .sp{flex:1}
.fs-btn{border:1px solid var(--line);background:#fff;border-radius:8px;padding:8px 12px;font-weight:600}
.fs-btn:hover{background:var(--soft)}.fs-btn:disabled{opacity:.4;cursor:default}
.fs-go{background:var(--g);border-color:var(--g);color:#fff;font-weight:700;padding:9px 18px}.fs-go:hover{background:#0e4c39}
.fs-title{border:0;text-align:center;font:600 14px Montserrat,system-ui;color:#445;width:220px;background:none;outline:none}
.fs-main{flex:1;display:flex;min-height:0}
.fs-rail{width:84px;border-right:1px solid var(--line);padding:8px 6px;display:flex;flex-direction:column;gap:4px;overflow:auto}
.fs-rail button{border:0;background:none;border-radius:10px;padding:10px 2px;display:flex;flex-direction:column;align-items:center;gap:4px;font-size:11.5px;font-weight:600;color:#4a5a52}
.fs-rail i{font-style:normal;font-size:20px;line-height:1}
.fs-rail .on{background:var(--g);color:var(--l)}
.fs-panel{width:300px;border-right:1px solid var(--line);padding:14px;overflow:auto}
.fs-panel h4{margin:0 0 10px;font-size:15px}
.fs-panel .fs-note{color:#6b7a72;font-size:12.5px;margin:8px 0}
.fs-add{width:100%;background:var(--g);color:#fff;border:0;border-radius:9px;padding:12px;font-weight:700}
.fs-add:hover{background:#0e4c39}
.fs-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px}
.fs-card{border:1px solid var(--line);border-radius:10px;padding:12px 6px;text-align:center;background:#fff;cursor:pointer;overflow:hidden;white-space:nowrap}
.fs-card:hover{border-color:var(--g)}
.fs-card small{display:block;margin-top:8px;font:600 12px Montserrat,system-ui;color:#333}
.fs-card img{width:100%;height:84px;object-fit:contain;display:block}
.fs-sw{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}
.fs-sw button{width:24px;height:24px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px #bbb;padding:0}
.fs-sw .on{box-shadow:0 0 0 2px var(--g)}
.fs-in{width:100%;border:1px solid var(--line);border-radius:8px;padding:9px 10px;font:inherit;margin-bottom:8px}
.fs-ly{display:flex;gap:4px;align-items:center;padding:7px 8px;border:1px solid var(--line);border-radius:8px;margin-bottom:6px;cursor:pointer}
.fs-ly.on{border-color:var(--g);background:#eaf6ef}.fs-ly span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.fs-ly button{border:0;background:none;padding:2px 5px}
.fs-stage{flex:1;display:flex;flex-direction:column;min-width:0;background:#eef1ef;position:relative}
.fs-bar{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;justify-content:space-between;padding:8px 14px;background:#fff;border-bottom:1px solid var(--line);min-height:52px}
.fs-bar>div{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.fs-bar select,.fs-bar input[type=number]{border:1px solid var(--line);border-radius:7px;padding:6px;font:inherit;background:#fff}
.fs-bar input[type=number]{width:62px}.fs-bar input[type=color]{width:30px;height:28px;border:0;padding:0;background:none}
.fs-bar label{display:flex;gap:4px;align-items:center;font-size:12px;color:#556}
.fs-bar button{border:1px solid transparent;background:none;border-radius:7px;padding:6px 9px}
.fs-bar button:hover{background:var(--soft)}.fs-bar .on{background:#eaf6ef;border-color:var(--g)}
.fs-wrap{flex:1;overflow:auto;display:flex;padding:24px}
.fs-hold{margin:auto;line-height:0;box-shadow:0 4px 24px rgba(0,0,0,.18);background:conic-gradient(#ddd 25%,#fff 0 50%,#ddd 0 75%,#fff 0) 0 0/16px 16px}
.fs-zoom{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);background:#fff;border-radius:12px;padding:6px 10px;display:flex;gap:8px;align-items:center;box-shadow:0 2px 14px rgba(0,0,0,.2)}
.fs-zoom button{border:0;background:none;font-size:18px;width:26px}.fs-zoom input[type=number]{width:54px;border:1px solid var(--line);border-radius:6px;padding:4px;text-align:center}
.fs-toast{position:absolute;left:50%;top:64px;transform:translateX(-50%);background:#12201a;color:#fff;border-radius:8px;padding:8px 14px;font-size:13px;display:none;z-index:5;max-width:80%}
.fs-main{position:relative}
.fs-prog{position:absolute;inset:0;z-index:9;background:rgba(8,20,15,.55);display:flex;align-items:center;justify-content:center;padding:16px}
.fs-prog>div{background:#fff;border-radius:14px;padding:22px;width:340px;max-width:100%;text-align:center}
.fs-prog progress{width:100%;height:10px;margin:14px 0 6px;accent-color:var(--g)}.fs-prog p{margin:0 0 14px;font-size:13px;color:#556}
#res{font-size:12px;font-weight:600;color:#0B3D2E;white-space:nowrap}#res.low{color:#b42318}
@media(max-width:820px){
.fs-ov{padding:0;z-index:2147483000}.fs{border-radius:0}
.fs-top{padding:8px 10px;gap:6px}.fs-top .sp{display:none}.fs-title{display:none}.fs-top #use{margin-left:auto}
.fs-btn{padding:8px 11px}.fs-go{padding:9px 14px}
.fs-main{flex-direction:column}
.fs-stage{order:1;flex:1;min-height:0}
.fs-rail{order:2;flex:none;width:100%;height:64px;flex-direction:row;border-right:0;border-top:1px solid var(--line);padding:4px;gap:2px;overflow-x:auto}
.fs-rail button{flex:1 0 62px;padding:6px 2px;font-size:11px}.fs-rail i{font-size:19px}
.fs-ov:not(.sheet) .fs-rail .on{background:none;color:#4a5a52}
.fs-panel{display:none;position:absolute;left:0;right:0;bottom:64px;width:auto;max-height:46%;z-index:6;border:0;border-radius:16px 16px 0 0;box-shadow:0 -6px 24px rgba(0,0,0,.18);padding:14px}
.fs-ov.sheet .fs-panel{display:block}
.fs-bar{flex-direction:column;align-items:stretch;gap:6px;padding:6px 10px;min-height:0}
.fs-bar>div{flex-wrap:nowrap;overflow-x:auto;flex:none}
#sel:not(.has){display:none!important}
.fs-zoom{display:none}.fs-wrap{padding:12px}
.fs-grid{grid-template-columns:repeat(3,1fr)}
}`;
document.head.appendChild(Object.assign(document.createElement('style'), { textContent: css }));

const loadFabric = () => window.fabric ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/fabric.js/5.3.0/fabric.min.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s) });

function open() {
  if ($('.fs-ov')) return;
  if (!$('#fs-fonts')) document.head.appendChild(Object.assign(document.createElement('link'), { id: 'fs-fonts', rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?' + FONTS.slice(0, 10).map(f => 'family=' + f.replace(/ /g, '+')).join('&') + '&display=swap' }));
  loadFabric().then(() => { if (!fabric.__fyBase) { fabric.__fyBase = 1; fabric.Text.prototype._setTextStyles = function (ctx, sd, fm) { ctx.textBaseline = 'alphabetic'; ctx.font = this._getFontDeclaration(sd, fm) } } build() }).catch(() => alert('Could not load the editor. Check your internet connection and try again.'));
}

function build() {
  const sheet = $('.main-product-premium-dtf')?.gangOrder?.studio() || null;
  const RAIL = [['text', 'T', 'Text'], ['uploads', '⬆', 'Uploads'], ['elements', '◆', 'Elements'], ['layers', '☰', 'Layers'], ['designs', '♥', 'My Designs'], ['premade', '▦', 'Pre-Made']];
  const o = el(`<div class="fs-ov"><div class="fs">
    <div class="fs-top"><button class="fs-btn" id="x">← Exit</button><button class="fs-btn" id="un" title="Undo">↶</button><button class="fs-btn" id="re" title="Redo">↷</button>
      <span class="sp"></span><input class="fs-title" id="nm" value="Untitled design" aria-label="Design name"><span class="sp"></span><button class="fs-btn fs-go" id="use">Use Design →</button></div>
    <div class="fs-main">
      <nav class="fs-rail">${RAIL.map(([k, i, t], n) => `<button data-tab="${k}" class="${n ? '' : 'on'}"><i>${i}</i>${t}</button>`).join('')}</nav>
      <aside class="fs-panel" id="pn"></aside>
      <section class="fs-stage">
        <div class="fs-toast" id="ts"></div>
        <div class="fs-bar">
          <div id="sel" style="visibility:hidden">
            <span id="tx" style="display:contents"><select id="ff">${FONTS.map(f => `<option>${f}</option>`).join('')}</select><input type="number" id="fz" min="6" max="1500">
            <button id="bd"><b>B</b></button><button id="it"><i>I</i></button><button id="ul"><u>U</u></button></span>
            <label>Fill <input type="color" id="fill"></label><label>Outline <input type="color" id="str" value="#000000"><input type="number" id="sw" min="0" max="60" value="0"></label>
            <button id="dup">Duplicate</button><button id="del">Delete</button><span id="res" role="status"></span></div>
          <div>Canvas <select id="sz">${sheet ? `<option value="${sheet.w}x${sheet.h}">${sheet.w} × ${sheet.h} in</option>` : SIZES.map(([w, h]) => `<option value="${w}x${h}"${w === 22 ? ' selected' : ''}>${w} × ${h} in</option>`).join('')}</select>${sheet ? `<span id="shl">${esc(sheet.label)}</span>` : ''}<button id="bgb" title="Change preview background">▣</button></div>
        </div>
        <div class="fs-wrap"><div class="fs-hold" id="hold"><canvas id="cv"></canvas></div></div>
        <div class="fs-zoom"><button id="zm">−</button><input type="range" id="zr" min="5" max="200" value="50"><button id="zp">+</button><input type="number" id="zn" min="5" max="200"></div>
      </section></div></div></div>`);
  document.body.appendChild(o); document.body.style.overflow = 'hidden';
  const q = s => $(s, o);
  const mob = () => matchMedia('(max-width:820px)').matches;
  const S = sheet ? { w: sheet.w, h: sheet.h } : { w: 22, h: 22 }; let z = .5, tab = 'text', bgi = 0, busy = false, exporting = false, toastT; const ups = [], U = [], R = [];
  let PPI = ppiFor(S.w, S.h);
  if (sheet) { q('#sz').disabled = true; q('#sz').title = 'Change the sheet size on the product page' }
  const fc = new fabric.Canvas(q('#cv'), { width: S.w * PPI, height: S.h * PPI, preserveObjectStacking: true, enableRetinaScaling: !sheet });
  const CW = () => S.w * PPI, CH = () => S.h * PPI, M = () => Math.min(CW(), CH());
  const ctr = () => ({ left: CW() / 2, top: CH() / 2, originX: 'center', originY: 'center' });
  const say = (m, ms = 3200) => { const t = q('#ts'); t.textContent = m; t.style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(() => t.style.display = 'none', ms) };
  const ctl = ob => ob.set({ transparentCorners: false, cornerColor: '#fff', cornerStrokeColor: '#0B3D2E', borderColor: '#0B3D2E', cornerSize: Math.round(12 / z), borderScaleFactor: 2 / z, padding: Math.round(4 / z) });
  const zoom = v => { z = Math.max(.05, Math.min(2, v)); fc.setDimensions({ width: CW() * z + 'px', height: CH() * z + 'px' }, { cssOnly: true }); fc.getObjects().forEach(ctl); q('#zr').value = q('#zn').value = Math.round(z * 100); fc.requestRenderAll() };
  const fit = () => { const A = q('.fs-wrap'); zoom(Math.min((A.clientWidth - 48) / CW(), (A.clientHeight - 48) / CH(), 1)) };

  /* ---- history ---- */
  const snap = () => JSON.stringify(fc.toJSON()); let cur = snap();
  const sync = () => { q('#un').disabled = !U.length; q('#re').disabled = !R.length };
  const commit = () => { if (busy) return; U.push(cur); if (U.length > 40) U.shift(); cur = snap(); R.length = 0; sync(); if (tab === 'layers') panel() };
  const restore = (j, then) => { busy = true; fc.loadFromJSON(j, () => { fc.getObjects().forEach(ctl); fc.renderAll(); busy = false; cur = j; sync(); selUI(); if (tab === 'layers') panel(); then?.() }) };
  q('#un').onclick = () => { if (U.length) { R.push(cur); restore(U.pop()) } };
  q('#re').onclick = () => { if (R.length) { U.push(cur); restore(R.pop()) } };
  const batch = fn => { if (mob()) o.classList.remove('sheet'); busy = true; fn(); busy = false; fc.getObjects().forEach(ctl); commit(); fc.requestRenderAll() };
  fc.on({ 'object:added': e => { ctl(e.target); commit() }, 'object:removed': commit, 'object:modified': commit, 'text:editing:exited': commit, 'selection:created': selUI, 'selection:updated': selUI, 'selection:cleared': selUI });
  sync();

  /* ---- adding things ---- */
  const place = ob => { if (mob()) o.classList.remove('sheet'); fc.add(ob); fc.setActiveObject(ob); fc.requestRenderAll() };
  function addText(txt, props) {
    fabric.util.clearFabricFontCache();
    const t = new fabric.IText(txt, Object.assign(ctr(), { fontSize: Math.round(M() / 8), fill: '#0B3D2E', textAlign: 'center' }, props));
    document.fonts.load(`40px "${t.fontFamily}"`).finally(() => place(t));
  }
  function addImg(src, after) {
    fabric.Image.fromURL(src, img => {
      if (!img || !img.width) return say('That image could not be loaded.');
      // On a gang sheet a picture starts at its true print size: 300 pixels, or 96 SVG units, to the inch.
      const k = Math.min(sheet ? PPI / (vectors.has(src) ? 96 : 300) : 1, M() * .7 / Math.max(img.width, img.height)); img.set(Object.assign(ctr(), { scaleX: k, scaleY: k })); (after || place)(img);
    }, { crossOrigin: 'anonymous' });
  }
  const star = (r) => { const p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? r * .45 : r; p.push({ x: Math.cos(a) * d, y: Math.sin(a) * d }) } return p };
  const HEART = 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z';
  let fill = '#0B3D2E';
  const SHAPES = [['Square', m => new fabric.Rect({ width: m * .3, height: m * .3 })], ['Rounded', m => new fabric.Rect({ width: m * .4, height: m * .25, rx: m * .05, ry: m * .05 })],
    ['Circle', m => new fabric.Circle({ radius: m * .15 })], ['Triangle', m => new fabric.Triangle({ width: m * .3, height: m * .27 })],
    ['Star', m => new fabric.Polygon(star(m * .17))], ['Heart', m => new fabric.Path(HEART, { scaleX: m * .3 / 24, scaleY: m * .3 / 24 })], ['Line', m => new fabric.Rect({ width: m * .45, height: m * .012 })]];

  /* ---- selection toolbar ---- */
  const act = () => fc.getActiveObject();
  const isTxt = a => a && a.type === 'i-text';
  const col = v => /^#[0-9a-f]{6}$/i.test(v || '') ? v : '#000000';
  function selUI() {
    const a = act(), sl = q('#sel'); sl.classList.toggle('has', !!a); sl.style.visibility = a ? 'visible' : 'hidden'; if (!a) return; showDpi();
    q('#tx').style.display = isTxt(a) ? 'contents' : 'none';
    q('#fill').value = col(a.fill); q('#str').value = col(a.stroke); q('#sw').value = a.strokeWidth || 0;
    if (isTxt(a)) { q('#ff').value = FONTS.includes(a.fontFamily) ? a.fontFamily : FONTS[0]; q('#fz').value = Math.round(a.fontSize * a.scaleY); q('#bd').classList.toggle('on', a.fontWeight === 'bold' || +a.fontWeight >= 700); q('#it').classList.toggle('on', a.fontStyle === 'italic'); q('#ul').classList.toggle('on', !!a.underline) }
    if (tab === 'layers') panel();
  }
  // Tell the customer the real resolution of the selected picture while they resize it.
  function showDpi() {
    const a = act(), d = sheet && a ? picDpi(a) : Infinity, r = q('#res');
    r.textContent = d < Infinity ? 'Image: ' + Math.round(d) + ' DPI' + (d < 150 ? ', will print soft' : '') : ''; r.classList.toggle('low', d < 150);
  }
  fc.on({ 'object:scaling': showDpi, 'object:modified': showDpi });
  const setP = p => { const a = act(); if (!a) return; a.set(p); a.setCoords(); fc.requestRenderAll(); fc.fire('object:modified', { target: a }) };
  const live = p => { const a = act(); if (a) { a.set(p); fc.requestRenderAll() } };
  const done = () => { const a = act(); if (a) fc.fire('object:modified', { target: a }) };
  q('#ff').onchange = e => { const f = e.target.value; document.fonts.load(`40px "${f}"`).finally(() => { fabric.util.clearFabricFontCache(); setP({ fontFamily: f }) }) };
  q('#fz').onchange = e => setP({ fontSize: Math.max(6, +e.target.value || 6), scaleX: 1, scaleY: 1 });
  q('#bd').onclick = () => { const a = act(); a && setP({ fontWeight: (a.fontWeight === 'bold' || +a.fontWeight >= 700) ? 'normal' : 'bold' }); selUI() };
  q('#it').onclick = () => { const a = act(); a && setP({ fontStyle: a.fontStyle === 'italic' ? 'normal' : 'italic' }); selUI() };
  q('#ul').onclick = () => { const a = act(); a && setP({ underline: !a.underline }); selUI() };
  q('#fill').oninput = e => live({ fill: e.target.value }); q('#fill').onchange = done;
  q('#str').oninput = e => { const a = act(); live({ stroke: e.target.value, strokeWidth: a && a.strokeWidth ? a.strokeWidth : 4, paintFirst: 'stroke' }); q('#sw').value = a ? a.strokeWidth : 0 }; q('#str').onchange = done;
  q('#sw').onchange = e => setP({ strokeWidth: +e.target.value, stroke: q('#str').value, paintFirst: 'stroke' });
  q('#del').onclick = () => { const a = act(); a && fc.remove(a) };
  q('#dup').onclick = () => { const a = act(); if (!a) return; a.clone(c => { c.set({ left: a.left + 30, top: a.top + 30 }); fc.discardActiveObject(); place(c) }) };

  /* ---- canvas size / zoom / preview background ---- */
  q('#sz').onchange = e => { const [w, h] = e.target.value.split('x').map(Number); S.w = w; S.h = h; PPI = ppiFor(w, h); fc.setDimensions({ width: CW(), height: CH() }); fit() };
  const BGS = ['', '#ffffff', '#000000', '#5cff5c', '#e11d48'];
  q('#bgb').onclick = () => { bgi = (bgi + 1) % BGS.length; q('#hold').style.background = BGS[bgi] || '' };
  q('#zr').oninput = e => zoom(+e.target.value / 100); q('#zn').onchange = e => zoom(+e.target.value / 100);
  q('#zm').onclick = () => zoom(z - .05); q('#zp').onclick = () => zoom(z + .05);

  /* ---- panels ---- */
  const sw = (cur, key) => `<div class="fs-sw" data-sw="${key}">${SWATCH.map(c => `<button style="background:${c}" data-c="${c}" class="${c === cur ? 'on' : ''}" aria-label="${c}"></button>`).join('')}</div>`;
  const STY = [['Default', 'Your Text', { fontFamily: 'Montserrat', fontWeight: '800', fill: '#0b1b3a' }, 'font:800 24px Montserrat;color:#0b1b3a'],
    ['Varsity', 'CHAMPS', { fontFamily: 'Anton', fill: '#1b3fa0', stroke: '#f5c400', strokeWidth: 3, paintFirst: 'stroke' }, 'font:26px Anton;color:#1b3fa0;-webkit-text-stroke:1px #f5c400'],
    ['Game Day', 'GAME', { fontFamily: 'Anton', fill: '#111' }, 'font:30px Anton;color:#111'],
    ['Retro Drop', 'RETRO', { fontFamily: 'Bungee', fill: '#f97316', shadow: new fabric.Shadow({ color: '#7c2d12', offsetX: 4, offsetY: 4, blur: 0 }) }, 'font:24px Bungee;color:#f97316;text-shadow:2px 2px #7c2d12'],
    ['Sticker Pop', 'POP!', { fontFamily: 'Bangers', fill: '#ec4899', stroke: '#fff', strokeWidth: 6, paintFirst: 'stroke' }, 'font:30px Bangers;color:#ec4899;text-shadow:0 0 3px #fff'],
    ['Sunset Script', 'Sunset', { fontFamily: 'Pacifico', fill: '#f59e0b' }, 'font:26px Pacifico;color:#f59e0b'],
    ['Hollow', 'HOLLOW', { fontFamily: 'Anton', fill: 'rgba(0,0,0,0)', stroke: '#111', strokeWidth: 2 }, 'font:28px Anton;color:#fff;-webkit-text-stroke:1px #111'],
    ['Echo', 'ECHO', { fontFamily: 'Archivo Black', fill: '#06b6d4', shadow: new fabric.Shadow({ color: 'rgba(6,182,212,.4)', offsetX: 6, offsetY: 6, blur: 0 }) }, 'font:24px Archivo Black;color:#06b6d4;text-shadow:3px 3px #06b6d466']];
  const T = (txt, dy, p) => new fabric.IText(txt, Object.assign({ left: CW() / 2, top: CH() / 2 + dy * M(), originX: 'center', originY: 'center', textAlign: 'center', fill: '#111' }, p, { fontSize: Math.round(M() * (p.k || .2)) }));
  const TPL = [
    ['Game Day', () => [T('GAME', -.12, { fontFamily: 'Anton', k: .3, fill: '#111' }), T('day', .1, { fontFamily: 'Pacifico', k: .2, fill: '#e11d48' })]],
    ['Best Mom Ever', () => [T('best', -.2, { fontFamily: 'Pacifico', k: .18, fill: '#ec4899' }), T('MOM', -.02, { fontFamily: 'Anton', k: .3 }), T('EVER', .17, { fontFamily: 'Oswald', k: .12, fill: '#ec4899' })]],
    ['Est. Badge', () => [new fabric.Circle(Object.assign(ctr(), { radius: M() * .3, fill: 'rgba(0,0,0,0)', stroke: '#0B3D2E', strokeWidth: M() * .015 })), T('EST.', -.1, { fontFamily: 'Oswald', k: .08, fill: '#0B3D2E' }), T(String(new Date().getFullYear()), .03, { fontFamily: 'Anton', k: .17, fill: '#0B3D2E' })]],
    ['Good Vibes', () => [new fabric.Polygon(star(M() * .28), Object.assign(ctr(), { fill: '#facc15', stroke: '#111', strokeWidth: M() * .012, top: CH() / 2 - M() * .08 })), T('GOOD VIBES', .26, { fontFamily: 'Bangers', k: .12, fill: '#0ea5e9' })]],
    ['Team Spirit', () => [new fabric.Rect(Object.assign(ctr(), { width: M() * .8, height: M() * .36, rx: M() * .04, ry: M() * .04, fill: '#1b3fa0' })), T('TEAM', -.06, { fontFamily: 'Anton', k: .2, fill: '#fff' }), T('SPIRIT', .09, { fontFamily: 'Bungee', k: .11, fill: '#f5c400' })]]];

  // Page and sheet images are temporary blob: links, so a saved design needs its own copy of them.
  const keepable = async json => {
    if (!sheet) return json;
    for (const u of new Set(json.match(/blob:[^"]+/g) || [])) {
      const b = await fetch(u).then(r => r.blob());
      json = json.split(u).join(await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b) }));
    }
    return json;
  };
  const overhangs = () => fc.getObjects().some(ob => { const b = ob.getBoundingRect(true); return b.left < -2 || b.top < -2 || b.left + b.width > CW() + 2 || b.top + b.height > CH() + 2 });

  function panel() {
    const p = q('#pn'); qa('.fs-rail button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    if (tab === 'text') {
      p.innerHTML = '<button class="fs-add" id="at">T  Add text</button><p class="fs-note">Premade font styles</p><div class="fs-grid" id="st"></div>';
      q('#at').onclick = () => addText('Your Text', { fontFamily: 'Montserrat', fontWeight: '800' });
      STY.forEach(([n, t, pr, c]) => { const d = el(`<div class="fs-card"><span style="${c}">${esc(t)}</span><small>${n}</small></div>`); d.onclick = () => addText(t, pr); q('#st').appendChild(d) });
    } else if (tab === 'uploads') {
      p.innerHTML = `<button class="fs-add" id="ub">⬆  Upload image</button><input type="file" id="uf" accept=".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml" multiple hidden><p class="fs-note">PNG, JPG, JPEG, WEBP or SVG. For PDF or AI files, use Browse Files on the product page.</p><div class="fs-grid" id="ug"></div>`;
      q('#ub').onclick = () => q('#uf').click();
      q('#uf').onchange = e => { [...e.target.files].forEach(f => { if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(f.type)) return say(f.name + ' cannot be added. Use a PNG, JPG, JPEG, WEBP or SVG.', 6000); if (sheet) { const u = URL.createObjectURL(f); if (f.type === 'image/svg+xml') vectors.add(u); ups.unshift(u); if (ups.length > 12) ups.pop(); addImg(u); return panel() } const r = new FileReader(); r.onload = () => { ups.unshift(r.result); if (ups.length > 12) ups.pop(); addImg(r.result); panel() }; r.readAsDataURL(f) }); e.target.value = '' };
      ups.forEach(s => { const d = el(`<div class="fs-card"><img src="${s}" alt="Uploaded image"></div>`); d.onclick = () => addImg(s); q('#ug').appendChild(d) });
    } else if (tab === 'elements') {
      p.innerHTML = `<h4>Shapes</h4>${sw(fill, 'fill')}<div class="fs-grid" id="eg"></div>`;
      qa('[data-sw] button').forEach(b => b.onclick = () => { fill = b.dataset.c; panel() });
      SHAPES.forEach(([n, mk]) => { const d = el(`<div class="fs-card"><span style="font-size:26px;color:${fill}">${{ Square: '■', Rounded: '▬', Circle: '●', Triangle: '▲', Star: '★', Heart: '♥', Line: '—' }[n]}</span><small>${n}</small></div>`); d.onclick = () => { const s = mk(M()); s.set(Object.assign(ctr(), { fill })); place(s) }; q('#eg').appendChild(d) });
    } else if (tab === 'layers') {
      const os = fc.getObjects();
      p.innerHTML = '<h4>Layers</h4>' + (os.length ? os.map((ob, i) => [ob, i]).reverse().map(([ob, i]) => `<div class="fs-ly ${ob === act() ? 'on' : ''}" data-i="${i}"><span>${esc(ob.text || ob.type)}</span><button data-a="up" title="Bring forward">↑</button><button data-a="dn" title="Send back">↓</button><button data-a="rm" title="Delete">🗑</button></div>`).join('') : '<p class="fs-note">Nothing here yet. Add text, a shape or an image.</p>');
      p.onclick = e => { const r = e.target.closest('.fs-ly'); if (!r) return; const ob = fc.getObjects()[+r.dataset.i], a = e.target.dataset.a; if (!ob) return;
        if (a === 'up') { fc.bringForward(ob); fc.fire('object:modified', { target: ob }) } else if (a === 'dn') { fc.sendBackwards(ob); fc.fire('object:modified', { target: ob }) } else if (a === 'rm') fc.remove(ob); else fc.setActiveObject(ob);
        fc.requestRenderAll(); panel() };
    } else if (tab === 'designs') {
      const list = getD();
      p.innerHTML = `<h4>My Designs</h4><button class="fs-add" id="sv">Save current design</button><p class="fs-note">Saved in this browser only.</p><div class="fs-grid" id="dg"></div>`;
      q('#sv').onclick = async () => {
        if (!fc.getObjects().length) return say('Add something to the canvas first.');
        const mx = Math.max(CW(), CH()), d = { id: Date.now(), name: q('#nm').value || 'Untitled design', w: S.w, h: S.h, ppi: PPI, json: await keepable(snap()), thumb: fc.toDataURL({ format: 'png', multiplier: 160 / mx }) };
        fc.discardActiveObject(); if (putD([d].concat(getD())) ) { say('Saved.'); panel() } else say('Browser storage is full. Delete an older design and try again.');
      };
      list.forEach(d => { const c = el(`<div class="fs-card"><img src="${d.thumb}" alt="${esc(d.name)}"><small>${esc(d.name)}</small><button class="fs-btn" style="margin-top:6px;padding:3px 8px;font-size:12px">Delete</button></div>`);
        c.onclick = e => { if (e.target.tagName === 'BUTTON') { putD(getD().filter(x => x.id !== d.id)); return panel() }
          if (fc.getObjects().length && !confirm('Replace what is on the canvas with this design?')) return;
          const from = d.ppi || 100;
          if (!sheet) {
            S.w = d.w; S.h = d.h; PPI = ppiFor(d.w, d.h); const v = d.w + 'x' + d.h;
            if (![...q('#sz').options].some(x => x.value === v)) q('#sz').add(new Option(`${d.w} × ${d.h} in`, v));
            q('#sz').value = v; fc.setDimensions({ width: CW(), height: CH() });
          }
          const was = cur; q('#nm').value = d.name; restore(rescale(d.json, PPI / from), warn); U.push(was); sync(); fit() };
        q('#dg').appendChild(c) });
      if (!list.length) q('#dg').outerHTML = '<p class="fs-note">No saved designs yet.</p>';
    } else if (tab === 'premade') {
      p.innerHTML = '<h4>Pre-Made Designs</h4><p class="fs-note">Click one to add it, then edit the text.</p><div class="fs-grid" id="pg"></div>';
      TPL.forEach(([n, mk]) => { const d = el(`<div class="fs-card"><span style="font:700 15px Montserrat">${n}</span></div>`); d.onclick = () => { fabric.util.clearFabricFontCache(); Promise.all(FONTS.slice(0, 10).map(f => document.fonts.load(`40px "${f}"`))).finally(() => batch(() => mk().forEach(ob => fc.add(ob)))) }; q('#pg').appendChild(d) });
    }
  }
  const qa = s => [...o.querySelectorAll(s)];
  qa('.fs-rail button').forEach(b => b.onclick = () => { if (mob() && tab === b.dataset.tab && o.classList.contains('sheet')) { o.classList.remove('sheet'); return } tab = b.dataset.tab; o.classList.add('sheet'); panel() });
  q('.fs-wrap').addEventListener('pointerdown', () => o.classList.remove('sheet'));

  const warn = () => { if (sheet && overhangs()) say('Some artwork is outside this ' + S.w + ' × ' + S.h + ' in sheet. Move or resize it, or choose a longer sheet.') };

  /* ---- finish ---- */
  const onKey = e => { if (!exporting && (e.key === 'Delete' || e.key === 'Backspace') && !/INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName) ) { const a = act(); if (a && !a.isEditing) { fc.remove(a); e.preventDefault() } } };
  document.addEventListener('keydown', onKey);
  const close = () => { document.removeEventListener('keydown', onKey); window.removeEventListener('resize', fit); fc.dispose(); o.remove(); document.body.style.overflow = '' };
  q('#x').onclick = () => { if (U.length && !confirm('Close without using this design?')) return; close() };
  q('#use').onclick = () => {
    fc.discardActiveObject(); fc.renderAll();
    const os = fc.getObjects(); if (!os.length) return say('Add some text, a shape or an image first.');
    if (sheet) return useSheet();
    let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
    os.forEach(ob => { const b = ob.getBoundingRect(); x1 = Math.min(x1, b.left); y1 = Math.min(y1, b.top); x2 = Math.max(x2, b.left + b.width); y2 = Math.max(y2, b.top + b.height) });
    const pad = 10; x1 = Math.max(0, x1 - pad); y1 = Math.max(0, y1 - pad); x2 = Math.min(CW(), x2 + pad); y2 = Math.min(CH(), y2 + pad);
    const mult = Math.min(3, Math.sqrt(6e7 / ((x2 - x1) * (y2 - y1))));
    let finish;
    try {
      let output = fc.toCanvasElement(mult, { left: x1, top: y1, width: x2 - x1, height: y2 - y1 });
      const order = document.querySelector('[data-dtf-order]')?.dtfOrder;
      // Contain all layers inside the existing print aspect, without stretching or cropping.
      if (order && pa?.naturalWidth) {
        const ratio = pa.naturalWidth / pa.naturalHeight;
        const width = Math.max(output.width, output.height * ratio);
        const height = width / ratio;
        const scale = Math.min(1, Math.sqrt(6e7 / (width * height)), 8192 / Math.max(width,height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(width * scale);
        canvas.height = Math.ceil(height * scale);
        canvas.getContext('2d').drawImage(output, (canvas.width-output.width*scale)/2,
          (canvas.height-output.height*scale)/2, output.width*scale, output.height*scale);
        output = canvas;
      }
      finish = order?.beginExport();
      q('#use').disabled = true;
      output.toBlob(b => {
        finish?.();
        q('#use').disabled = false;
        if (!b) return say('Could not export this design. Reduce the canvas size and try again.');
        const file = new File([b], 'studio-design-' + Date.now() + '.png', { type: 'image/png' });
        document.dispatchEvent(new CustomEvent('dtf:artwork-edited', { detail: { file } })); close();
      }, 'image/png');
    } catch (e) {
      finish?.();
      q('#use').disabled = false;
      say('Could not export. Check the canvas size and image sources.');
    }
  };

  /* ---- gang sheet export ---- */
  // Real pixels per printed inch of an uploaded picture. SVG pictures stay sharp at any size.
  const picDpi = ob => { const u = ob.type === 'image' && ob.getSrc(); return u && !vectors.has(u) && !u.startsWith('data:image/svg') ? PPI / Math.max(Math.abs(ob.scaleX), Math.abs(ob.scaleY)) : Infinity };

  // Paint one strip of the sheet, k export pixels per canvas pixel, starting at export row y.
  function paintStrip(ctx, k, y, rows, scratch) {
    const vp = fc.viewportTransform, W = Math.round(CW() * k);
    const draw = (ob, c, x0, y0) => {
      // Skip Fabric's object cache: it is capped at about 2 megapixels, which would blur large text and shapes.
      ob.shouldCache = () => ob.ownCaching = false;
      fc.viewportTransform = [k, 0, 0, k, x0, y0];
      c.setTransform(k, 0, 0, k, x0, y0); c.imageSmoothingQuality = 'high';
      try { ob.render(c) } finally { delete ob.shouldCache; ob.dirty = true; fc.viewportTransform = vp }
    };
    fc.getObjects().forEach(ob => {
      const s = ob.shadow;
      if (!s || !ob.needsItsOwnCache()) return draw(ob, ctx, 0, -y);
      // Outlined text with a shadow: the shadow belongs to the finished letters, so draw those first, then place them.
      const sc = ob.getObjectScaling(), dx = s.offsetX * k * sc.scaleX, dy = s.offsetY * k * sc.scaleY, b = ob.getBoundingRect(true);
      if ((b.top + b.height) * k + Math.abs(dy) < y || b.top * k - Math.abs(dy) > y + rows) return;
      const lx = Math.ceil(Math.max(0, dx)), ly = Math.ceil(Math.max(0, dy));
      scratch.width = W + Math.ceil(Math.abs(dx)); scratch.height = rows + Math.ceil(Math.abs(dy));
      ob.shadow = null;
      try { draw(ob, scratch.getContext('2d', { willReadFrequently: true }), lx, ly - y) } finally { ob.shadow = s }
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.shadowColor = s.color; ctx.shadowOffsetX = dx; ctx.shadowOffsetY = dy;
      ctx.drawImage(scratch, -lx, -ly); ctx.restore();
    });
  }

  // A small picture of the sheet for the product page and cart. The print file can be too large for a browser to open.
  async function sheetPreview(dpi) {
    const d = Math.min(dpi, Math.sqrt(6e6 / (S.w * S.h)), 16000 / S.h), c = document.createElement('canvas'), t = document.createElement('canvas');
    c.width = Math.round(S.w * d); c.height = Math.round(S.h * d);
    paintStrip(c.getContext('2d', { willReadFrequently: true }), c.width / CW(), 0, c.height, t);
    const b = await new Promise(ok => c.toBlob(ok, 'image/png')); c.width = c.height = t.width = t.height = 0;
    if (!b) throw Error('preview');
    return new File([b], 'artwork-preview.png', { type: 'image/png' });
  }

  // Export the whole sheet, not just the artwork on it, so positions and the printed size are kept.
  // Always 300 DPI, except: a sheet made only of low-resolution pictures is not enlarged to look like 300 DPI,
  // and the customer may agree to a lower figure when the file would pass the upload limit.
  async function useSheet() {
    if (overhangs() && !confirm('Some artwork extends past the edge of the sheet and will be cut off. Use this design anyway?')) return;
    const pics = fc.getObjects().map(picDpi), artDpi = Math.round(Math.min(...pics)), stop = new AbortController(), t = document.createElement('canvas');
    let dpi = Math.max(1, Math.round(Math.min(300, Math.max(...pics)))), r;
    const box = el('<div class="fs-prog" role="dialog" aria-modal="true" aria-label="Preparing your gang sheet"><div><b></b><progress max="1" value="0"></progress><p>Keep this page open. Long sheets can take a minute or more.</p><button class="fs-btn">Cancel</button></div></div>');
    box.querySelector('button').onclick = () => stop.abort();
    o.appendChild(box); $('.fs', o).inert = true; exporting = true; box.querySelector('button').focus();
    const mb = n => (n / 1048576).toFixed(1).replace(/\.0$/, '') + ' MB';
    try {
      for (;;) {
        const width = Math.round(S.w * dpi), height = Math.round(S.h * dpi), k = width / CW();
        box.querySelector('b').textContent = `Preparing your sheet at ${dpi} DPI…`;
        r = await FineystSheetPng.encode({ width, height, dpi, max: sheet.maxBytes, quit: sheet.maxBytes * Math.max(1, (dpi * .93 / 150) ** 2), signal: stop.signal,
          paint: (ctx, y, rows) => paintStrip(ctx, k, y, rows, t), progress: v => box.querySelector('progress').value = v });
        if (!r.visible) return say('Nothing on this sheet would print. Add visible artwork first.');
        if (r.blob) break;
        const next = Math.floor(Math.min(dpi - 5, dpi * Math.sqrt(sheet.maxBytes / r.bytes) * .93));
        if (next < 150) return say(`This sheet is ${r.partial ? 'more than ' : ''}${mb(r.bytes)} at ${dpi} DPI and the upload limit is ${mb(sheet.maxBytes)}. Making it fit would drop it below 150 DPI. Use a shorter sheet, fewer photos or the Online Builder.`, 12000);
        if (!confirm(`This sheet is ${mb(r.bytes)} at ${dpi} DPI, over the ${mb(sheet.maxBytes)} upload limit.\n\nSave it at about ${next} DPI instead? The print will be less sharp than at ${dpi} DPI.\n\nChoose Cancel to keep editing, for example to move some designs to a second sheet.`)) return;
        dpi = next;
      }
      const file = new File([r.blob], `gang-sheet-${S.w}x${S.h}in-${dpi}dpi-${Date.now()}.png`, { type: 'image/png' });
      const studio = { json: snap(), w: S.w, h: S.h, ppi: PPI, name: q('#nm').value, dpi, artDpi, preview: await sheetPreview(dpi) };
      document.dispatchEvent(new CustomEvent('dtf:artwork-edited', { detail: { file, studio } })); close();
    } catch (e) {
      if (e.cancelled) say('Export cancelled. Your design is still here.');
      else if (e.unsupported) say('This browser cannot prepare print files. Update it, or upload a finished PNG or PDF.', 8000);
      else say('Could not export this sheet. Remove or shrink large images and try again.', 8000);
    } finally { t.width = t.height = 0; exporting = false; box.remove(); if ($('.fs', o)) $('.fs', o).inert = false }
  }

  /* ---- start: bring in the current artwork if the page already has one ---- */
  const pa = $('[data-canvas-art]');
  panel(); fit(); window.addEventListener('resize', fit);
  if (sheet) {
    if (sheet.saved) { q('#nm').value = sheet.saved.name; restore(rescale(sheet.saved.json, PPI / sheet.saved.ppi), warn) }
    else if (sheet.tooLarge) say('Your file is too large to edit here. A design made here will replace it.');
    else if (sheet.src) { if (sheet.svg) vectors.add(sheet.src); addImg(sheet.src, im => {
      // The file is a finished sheet: show it at the full sheet width, from the top, in its own proportions.
      const k = CW() / im.width; im.set({ originX: 'left', originY: 'top', left: 0, top: 0, scaleX: k, scaleY: k });
      busy = true; fc.add(im); busy = false; ctl(im); fc.requestRenderAll(); cur = snap(); warn();
    }) }
  } else if (pa && pa.src && pa.naturalWidth) addImg(pa.src, im => { busy = true; fc.add(im); busy = false; ctl(im); fc.requestRenderAll(); cur = snap() });
}

window.FineystStudio = { open };
document.addEventListener('click', e => { if (e.target.closest('[data-open-studio]')) { e.preventDefault(); open() } });
})();

// DTF Transfers and UV DTF Stickers by Size. The section supplies film, rates and limits. A design owns its file revision and physical print rows.
(() => {
  'use strict';
  const root = document.querySelector('[data-dtf-order]');
  if (!root) return;
  const film = root.dataset.film || 'DTF';
  const noun = root.dataset.noun || 'transfers';
  const $ = selector => root.querySelector(selector);
  const all = selector => Array.from(root.querySelectorAll(selector));
  const zone = $('[data-upload-dropzone]');
  const input = $('[data-upload-input]');
  const editor = $('[data-editor]');
  const rows = $('[data-size-rows]');
  const template = $('[data-size-template]');
  const button = $('[data-checkout-btn]');
  const notes = $('[data-notes]');
  const noteToggle = $('[data-notes-toggle]');
  const preCut = $('.precut-label input');
  const upscale = $('[data-dtf-upscale]');
  const money = cents => '$' + (cents / 100).toFixed(2);
  const max = Math.min(22, Number(editor.dataset.maxWidth) || 22);
  const min = Number(template.content.querySelector('[data-size-w]').min) || 0.25;
  const dpi = Number(editor.dataset.dpi) || 300;
  const tiers = all('[data-tier]').map(el => ({
    min: +el.dataset.min, max: +el.dataset.max, pct: +el.dataset.pct, el
  })).sort((a,b) => a.min - b.min);
  const bands = $('[data-tiers]').dataset.bands.split(',').map(entry => {
    const [range, rate] = entry.split(':');
    const [low, high] = range.split('-').map(Number);
    return {low, high, cents: Math.round(Number(rate) * 100)};
  });
  const validSide = n => Number.isFinite(n) && n >= min && n <= max && +n.toFixed(2) === n;
  const dimensionsError = 'Enter width and height from ' + min + ' to ' + max + ' inches, up to two decimals.';
  const qtyError = 'Quantity must be a whole number of at least 1.';
  function quote(w, h, q) {
    if (!validSide(w) || !validSide(h)) return {error: dimensionsError};
    if (!Number.isSafeInteger(q) || q < 1) return {error: qtyError};
    const area = Math.ceil(Math.round(w * 100) * Math.round(h * 100) / 10000);
    const band = bands.find(b => area >= b.low && area <= b.high);
    const tier = tiers.find(t => q >= t.min && (!t.max || q <= t.max));
    if (!band || !tier || !(band.cents > 0)) return {error:'No price available for this size.'};
    const unit = Math.ceil(band.cents * (100 - tier.pct) / 100);
    if (!(unit > 0) || !Number.isSafeInteger(unit * q)) return {error:qtyError};
    return {base:band.cents, pct:tier.pct, unit, total:unit*q, tier};
  }

  for (const calc of document.querySelectorAll('[data-dtf-calculator]')) {
    const update = () => {
      const price = quote(...Array.from(calc.querySelectorAll('input'), el => el.valueAsNumber));
      calc.querySelector('output').textContent = price.error ||
        money(price.unit) + ' each · ' + price.pct + '% discount · Total ' + money(price.total);
    };
    calc.addEventListener('input', update);
    update();
  }

  const designs = [];
  let active = null;
  let submitting = false;
  let processing = 0;
  let rebuilding = false;
  let showBackground;
  const params = new URLSearchParams(location.search);
  let requested = {w:+params.get('w'), h:+params.get('h'), q:+params.get('qty')};
  if (quote(requested.w,requested.h,requested.q).error) requested = null;
  document.addEventListener('fyc:continue', ({detail}) => {
    requested = {w:detail.width,h:detail.height,q:detail.quantity};
  });

  function fit(w,h,ratio) {
    const width = Math.min(w,h*ratio);
    const height = Math.min(h,w/ratio);
    return {w:Math.min(w,+width.toFixed(2)),h:Math.min(h,+height.toFixed(2))};
  }

  function fitRow(row,w,h,ratio,reason) {
    const size = fit(w,h,ratio);
    Object.assign(row,size);
    row.message = size.w === w && size.h === h ? '' :
      reason + ' Print size fits within ' + w + ' × ' + h + ' in to preserve proportions.';
  }

  function makeRow(d, initial) {
    const row = {id:crypto.randomUUID(), q:initial?.q || 1, message:''};
    if (initial) fitRow(row,initial.w,initial.h,d.ratio,'Artwork proportions differ.');
    else {
      const width = Math.max(min,min*d.ratio,Math.min(d.width/dpi,max,max*d.ratio));
      row.w = +width.toFixed(2);
      row.h = +(width/d.ratio).toFixed(2);
    }
    return row;
  }

  function checkRow(d,row) {
    const p = quote(row.w,row.h,row.q);
    if (p.error) return p;
    // Rounding the dependent edge to hundredths must never stretch the file.
    if (Math.abs(row.w - row.h*d.ratio) > 0.00501*Math.max(1,d.ratio)) {
      return {error:'Enter a size that matches the artwork proportions.'};
    }
    return p;
  }

  function readCurrent() {
    if (!active) return;
    active.notes = notes.value;
    active.useNotes = noteToggle.checked;
    active.preCut = preCut.checked;
    Array.from(rows.children).forEach((el,i) => {
      const row = active.rows[i];
      for (const key of ['w','h','q']) row[key] = field(el,key).valueAsNumber;
    });
  }
  const field = (el,key) => el.querySelector('[data-size-'+(key==='q'?'qty':key)+']');
  function showRows() {
    // Removing a focused input dispatches focusout synchronously. Its old index
    // must not write into the next design or a row that was just removed.
    rebuilding = true;
    rows.replaceChildren();
    rebuilding = false;
    if (!active) return;
    for (const row of active.rows) {
      const el = template.content.firstElementChild.cloneNode(true);
      for (const key of ['w','h','q']) {
        const control = field(el,key);
        control.value = Number.isFinite(row[key]) ? row[key] : '';
        control.setAttribute('aria-label', {w:'Print width in inches',h:'Print height in inches',q:'Quantity'}[key]);
      }
      rows.append(el);
    }
    rows.toggleAttribute('data-single', rows.children.length < 2);
  }
  function renderPrices() {
    if (!active || !active.rows.length) return;
    const row = active.rows[active.index];
    const price = checkRow(active,row);
    const value = n => Number.isFinite(n) ? n+'″' : '—';
    $('[data-dim-w]').textContent = value(row.w);
    $('[data-dim-h]').textContent = value(row.h);
    const message = $('[data-size-message]');
    message.textContent = price.error || row.message;
    message.hidden = !message.textContent;
    Array.from(rows.children).forEach((el,i) => {
      el.toggleAttribute('data-current', i===active.index);
      const r = active.rows[i], p = checkRow(active,r);
      const write = (key,text) => { el.querySelector('[data-size-'+key+']').textContent=text; };
      write('price',p.error?'—':money(p.unit));
      write('total',p.error?'—':money(p.total));
      write('was',p.pct?money(p.base):'');
      write('total-was',p.pct?money(p.base*r.q):'');
      write('off',p.pct?p.pct+'% off':'');
      for (const k of ['w','h','q']) {
        field(el,k).setAttribute('aria-invalid', String(k==='q' ? p.error===qtyError : !validSide(r[k])));
      }
    });
    const selected = tiers.indexOf(price.tier);
    tiers.forEach(({el,min},i) => {
      const cost = quote(row.w,row.h,min);
      el.querySelector('[data-tier-price]').textContent = cost.error ? '—' : money(cost.unit);
      el.classList.toggle('is-active',i===selected);
      el.classList.toggle('is-below',i<selected);
      const hint = el.querySelector('[data-tier-hint]');
      if (!hint) return;
      const next = tiers[i+1];
      hint.hidden = i!==selected || !next;
      if (!hint.hidden) hint.textContent = 'Add '+(next.min-row.q)+' more to this line to reach '+next.pct+'% off.';
    });
    $('[data-tier-viewall]').hidden = selected<=0;
  }
  function selectedVariant() {
    const id=Number(button?.dataset.variantId?.split('/').pop());
    return Number.isSafeInteger(id) && id>0 ? id : null;
  }
  function summary() {
    let total = 0, problem = '', pending = false;
    for (const [index,d] of designs.entries()) {
      if (d.error) problem ||= 'Design '+(index+1)+': '+d.error+' Remove or replace this file.';
      if (!d.url || d.pending || !d.rows.length) pending = true;
      for (const row of d.rows) {
        const price = checkRow(d,row);
        if (price.error) problem ||= 'Design '+(index+1)+': '+price.error;
        else total += price.total;
      }
    }
    if (!Number.isSafeInteger(total)) problem = qtyError;
    const error = problem || (submitting ? 'Adding designs to your cart…' :
      processing ? 'Processing artwork…' : pending ? 'Please wait for all artwork uploads to finish.' :
      !total ? 'Upload your artwork to add '+noun+' to your cart.' :
      button?.dataset.available!=='true' || !selectedVariant() ? 'Product unavailable.' : '');
    return {total, error};
  }

  function refresh() {
    renderPrices();
    if (button) renderTotal();
    root.dispatchEvent(new CustomEvent('dtf:state'));
  }

  function renderTotal() {
    const {total,error} = summary();
    button.disabled = !!error;
    $('[data-order-status]').textContent = error;
    const label = $('[data-order-total]');
    label.hidden = !total || designs.some(d=>!d.rows.length || d.rows.some(row=>checkRow(d,row).error));
    label.textContent = 'Subtotal '+money(total);
  }

  function lines() {
    readCurrent();
    refresh();
    const {error} = summary();
    if (error) throw Error(error);
    return buildLines(designs,selectedVariant());
  }

  function buildLines(artwork,variantId) {
    return artwork.flatMap(d => d.rows.map(row => {
      const p = checkRow(d,row);
      if (p.error || !d.url) throw Error(p.error || "Missing artwork");
      return {
        variantId, quantity:row.q, customPrice:true, unitPrice:p.unit/100, baseUnitPrice:p.base/100,
        tierSchedule:tiers.map(t=>[t.min,t.pct]), film, imageCount:1,
        size:row.w.toFixed(2)+'" x '+row.h.toFixed(2)+'"', productTitle:button.dataset.productTitle,
        artworkUrls:[d.url], previewUrl:d.previewUrl || d.url,
        preCut:d.preCut?preCut.value:'', notes:d.useNotes?d.notes.trim():'', printId:row.id
      };
    }));
  }

  function renderFiles() {
    const nav = $('[data-designs]'), list = $('[data-upload-file-list]');
    const held=document.activeElement;
    const focus=list.contains(held) && {name:held.dataset.fileAction,at:Array.from(list.children).indexOf(held.closest('li'))};
    nav.replaceChildren();
    list.replaceChildren();
    nav.hidden = designs.length<2;
    designs.forEach((d,i) => {
      const action=(name,text,label,run)=>{
        const el=document.createElement('button');
        el.type='button';
        el.className='upload-file-action';
        el.dataset.fileAction=name;
        el.textContent=text;
        if (label) el.setAttribute('aria-label',label+' '+d.name);
        el.onclick=run;
        return el;
      };
      const select = document.createElement('button');
      select.type='button';
      select.textContent = (i+1)+'. '+d.name;
      select.title=d.name;
      select.setAttribute('aria-pressed',String(d===active));
      select.disabled=!d.preview && !!active?.preview;
      select.onclick=()=>activate(d);
      nav.append(select);
      const li = document.createElement('li');
      li.className = 'upload-file-item'+(d.error?' is-error':'')+(d===active?' is-current':'');
      const thumb=document.createElement('span');
      thumb.className='upload-file-thumb';
      if (d.preview) {
        const img=new Image(40,40);
        img.alt='';
        img.src=d.preview;
        thumb.append(img);
      }
      const name = select.cloneNode(true);
      name.className='upload-file-name';
      name.dataset.fileAction='select';
      name.onclick=select.onclick;
      const state = document.createElement('span');
      state.className=d.error?'upload-file-err':d.pending?'upload-file-progress-msg':'upload-file-ok';
      state.textContent=d.error || (d.pending?'Processing…':'Uploaded');
      li.append(thumb,name,state);
      if (d.error && d.retry) li.append(action('retry','Retry','Retry',()=>{
        if (!submitting && !processing) load(d,d.file,true);
      }));
      const remove=action('remove','×','Remove',()=>removeDesign(d));
      remove.classList.add('upload-file-remove');
      li.append(action('replace','Replace','Replace',()=>{
        const picker=document.createElement('input');
        picker.type='file';
        picker.accept=input.accept;
        picker.onchange=()=>{
          const file=picker.files[0];
          if (!file || submitting || processing || !designs.includes(d)) return;
          d.name=file.name;
          replace(file,d);
        };
        picker.click();
      }),remove);
      list.append(li);
    });
    // Rows are rebuilt, so hand keyboard focus to the same control, or to the nearest row after a removal.
    if (focus) {
      const li=list.children[Math.min(focus.at,designs.length-1)];
      li?.classList.add('is-held'); // stays visible in a shortened list while it has focus
      (li?.querySelector('[data-file-action="'+focus.name+'"]') || li?.querySelector('[data-file-action="replace"]') ||
        $('[data-upload-browse]')).focus({preventScroll:true});
    }
    refresh();
  }

  function activate(d) {
    if (submitting || processing) return;
    // A file without a preview cannot be edited, so keep the open design on screen.
    if (d && !d.preview && active?.preview) return;
    readCurrent();
    active=d;
    root.classList.toggle('is-editing',!!d?.preview);
    showRows();
    notes.value=d?.notes || '';
    noteToggle.checked=!!d?.useNotes;
    notes.hidden=!noteToggle.checked;
    preCut.checked=!!d?.preCut;
    upscale.setAttribute('aria-pressed',String(!!d?.original));
    showBackground?.();
    $('[data-canvas]').classList.remove('is-zoomed');
    for (const img of all('[data-canvas-art],[data-mockup-art]')) {
      if (d?.preview) img.src=d.preview;
      else img.removeAttribute('src');
    }
    if (d?.preview) {
      all('[data-mockup]').forEach(tile=>{
        const w=+tile.dataset.widthIn;
        tile.querySelector('[data-mockup-size]').textContent=w+'″ × '+ +(w/d.ratio).toFixed(2)+'″';
      });
      $('[data-size-tab="custom"]').click();
    }
    renderFiles();
  }

  function removeDesign(d) {
    if (!d || processing || submitting) return;
    d.abort?.abort();
    if (d.preview) URL.revokeObjectURL(d.preview);
    designs.splice(designs.indexOf(d),1);
    if (active===d) activate(designs.find(x=>x.preview) || null);
    else renderFiles();
  }


  const maxBytes = 20*1024*1024;
  const png = canvas => new Promise((resolve,reject)=>canvas.toBlob(blob=>{
    if (blob) resolve(new File([blob],'artwork-preview.png',{type:'image/png'}));
    else reject(Error('Could not export this image.'));
  },'image/png'));

  async function pdfPreview(file) {
    // Render locally. Keep the original single-page PDF as the print file.
    const pdfjs = await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';
    const pdf = await pdfjs.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise;
    try {
      if (pdf.numPages!==1) throw Error('Upload each PDF page separately.');
      const page=await pdf.getPage(1);
      const size=page.getViewport({scale:1});
      const viewport=page.getViewport({scale:Math.min(dpi/72,4096/Math.max(size.width,size.height))});
      const canvas=document.createElement('canvas');
      canvas.width=Math.round(viewport.width);
      canvas.height=Math.round(viewport.height);
      await page.render({canvasContext:canvas.getContext('2d'), viewport, background:'rgba(0,0,0,0)'}).promise;
      return {preview:await png(canvas),width:size.width*dpi/72};
    } finally { await pdf.destroy(); }
  }

  async function decode(file) {
    if (!file.size || file.size>maxBytes) throw Error('Choose a non-empty file up to 20 MB.');
    const ext=file.name.split('.').pop().toLowerCase();
    let preview=file, width;
    if (!/^(png|jpe?g|webp|svg|pdf|ai)$/.test(ext)) {
      throw Error((/^(eps|psd|tiff?)$/.test(ext) ? ext.toUpperCase()+' files are not accepted right now.' : 'This file type is not supported.')+
        ' Use a PNG, JPG, JPEG, WEBP, SVG, single-page PDF or PDF-compatible AI.');
    }
    if (ext==='pdf' || ext==='ai') {
      if (!(await file.slice(0,8).text()).startsWith('%PDF-')) throw Error('Export as a single-page PDF or PNG.');
      ({preview,width}=await pdfPreview(file));
    } else if (ext==='svg') {
      const svg = new DOMParser().parseFromString(await file.text(),'image/svg+xml');
      if (svg.documentElement.localName!=='svg' || svg.querySelector('script,foreignObject,parsererror') ||
          Array.from(svg.querySelectorAll('*')).some(n=>Array.from(n.attributes).some(a=>
            /^on/i.test(a.name) || a.localName==='href'&&!/^(#|data:image\/(png|jpeg|webp);base64,)/i.test(a.value)))) {
        throw Error('Use a self-contained SVG without scripts or external links.');
      }
      preview = new Blob([file],{type:'image/svg+xml'});
    } else if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
      throw Error('This image could not be read. Export it as a PNG or JPG.');
    }
    const url=URL.createObjectURL(preview);
    const img=new Image();
    img.src=url;
    try {
      await img.decode();
      if (!img.naturalWidth || !img.naturalHeight) throw Error();
      // Scan alpha in tiles instead of allocating a second full-resolution canvas.
      const tile=document.createElement('canvas');
      tile.width=tile.height=512;
      const ctx=tile.getContext('2d',{willReadFrequently:true});
      let visible=false;
      for(let y=0;!visible && y<img.naturalHeight;y+=512) {
        for(let x=0;!visible && x<img.naturalWidth;x+=512) {
          ctx.clearRect(0,0,512,512);
          ctx.drawImage(img,-x,-y);
          const pixels=ctx.getImageData(0,0,512,512).data;
          for(let i=3;i<pixels.length;i+=4) {
            if (pixels[i]) { visible=true; break; }
          }
        }
      }
      if (!visible) throw Error('empty');
      return {url, preview, width:width||img.naturalWidth, ratio:img.naturalWidth/img.naturalHeight};
    } catch (error) {
      URL.revokeObjectURL(url);
      if (error.message==='empty') throw Error('The artwork is completely transparent.');
      throw Error('This image could not be read. Export it as a PNG or JPG.');
    }
  }

  async function upload(file,signal) {
    if (!file.size || file.size>maxBytes) throw Error('Choose a non-empty file up to 20 MB.');
    const body=new FormData();
    body.append('file',file,file.name);
    const response=await fetch('/apps/gang-sheet-builder/upload',{method:'POST',body,signal});
    const data=await response.json().catch(()=>null);
    if (!response.ok || data?.ok===false || data?.error || typeof data?.url!=='string' ||
        !/^https:\/\//i.test(data.url) || new URL(data.url).protocol!=='https:') {
      throw Error('Upload failed. Check the file and try again.');
    }
    return data.url;
  }

  async function load(d,file,edit=false) {
    d.abort?.abort();
    const controller=d.abort=new AbortController();
    const {signal}=controller;
    d.url=d.previewUrl=d.error='';
    d.retry=false;
    d.pending=true;
    renderFiles();
    let timer, readable=false;
    try {
      const image=await decode(file);
      readable=true;
      if (signal.aborted) { URL.revokeObjectURL(image.url); return; }
      if (active===d) readCurrent();
      if (d.preview) URL.revokeObjectURL(d.preview);
      d.preview=image.url;
      d.file=file;
      d.width=image.width;
      d.ratio=image.ratio;
      if (!d.rows.length) d.rows.push(makeRow(d,d.initial));
      else for (const row of d.rows) {
        if (validSide(row.w)&&validSide(row.h)&&Math.abs(row.w-row.h*d.ratio)>0.00501*Math.max(1,d.ratio)) {
          fitRow(row,row.w,row.h,d.ratio,'Artwork proportions changed.');
        }
      }
      const opens=d===active || !active || (!active.preview && active.error) || d.openFrom===active;
      d.openFrom=undefined;
      if (opens) {
        if (d===active) active=null; // Already captured the old fields before changing geometry.
        activate(d);
        if (!edit) editor.scrollIntoView({block:'nearest'});
      }
      timer=setTimeout(()=>controller.abort(),90000);
      const artwork=await upload(file,signal);
      if (signal.aborted) return;
      if (image.preview instanceof File && image.preview!==file) {
        const preview=await upload(image.preview,signal);
        if (signal.aborted) return;
        d.previewUrl=preview;
      }
      d.url=artwork;
    } catch (e) {
      if (d.abort===controller) {
        d.error=signal.aborted?'Upload timed out.':
          e instanceof TypeError?'Upload failed. Check your connection.':e.message;
        d.retry=readable; // the file itself is fine, so sending it again can work
      }
    } finally {
      clearTimeout(timer);
      if (d.abort===controller && designs.includes(d)) {
        d.pending=false;
        renderFiles();
      }
    }
  }
  function addFiles(files) {
    if (submitting || processing) return;
    const limit=Number(root.dataset.maxFiles)||5;
    if (designs.length+files.length>limit) {
      window.alert('Select up to '+limit+' files in total.');
      return;
    }
    readCurrent();
    let first;
    for (const file of files) {
      const d={name:file.name, rows:[], index:0, initial:requested};
      requested=null;
      designs.push(d);
      if (!first) { first=d; d.openFrom=active || undefined; } // opens once readable, unless the customer moves on
      load(d,file);
    }
    if (first) activate(first);
  }
  $('[data-upload-browse]').onclick=()=>input.click();
  input.onchange=()=>{addFiles(Array.from(input.files));input.value='';};
  for (const type of ['dragenter','dragover','dragleave','drop']) {
    zone.addEventListener(type,event=>{
      event.preventDefault();
      zone.classList.toggle('is-dragging',type==='dragenter'||type==='dragover');
      if (type==='drop') addFiles(Array.from(event.dataTransfer.files));
    });
  }
  zone.addEventListener('dtf:artwork-ready',e=>{if(e.detail?.file)addFiles([e.detail.file]);});
  $('[data-canvas-delete]').onclick=()=>removeDesign(active);
  function replace(file,d) {
    if (!d) return addFiles([file]);
    if (!designs.includes(d)) return;
    d.original=null;
    d.background=null;
    load(d,file,true);
  }
  for (const type of ['dtf:artwork-edited','dtf:artwork-replace']) {
    document.addEventListener(type,e=>{
      if (e.detail?.file && !submitting) replace(e.detail.file,active);
    });
  }

  // Lock the current design through asynchronous canvas export.
  function beginExport() {
    processing++;
    refresh();
    return () => {processing--; refresh();};
  }
  function connectBackground(remove, setOptions, clear, loading, message) {
    const toggle=$('[data-controls="bg-options"]');
    const choices=all('[data-rail-option]');
    showBackground=()=>{
      const bg=active?.background;
      clear();
      if (bg) setOptions(bg.files);
      toggle.setAttribute('aria-pressed',String(!!bg));
      $('[data-bg-options]').hidden=!bg;
      toggle.closest('[data-rail-tool]').classList.toggle('rail-tool--open',!!bg);
      choices.forEach((el,i)=>el.classList.toggle('is-active',i===bg?.index));
      message('');
    };
    showBackground();
    toggle.addEventListener('click',async()=>{
      const d=active;
      if (!d?.file || processing || submitting) return showBackground();
      if (d.background) return replace(d.background.file,d);
      const finish=beginExport();
      loading(true);
      try {
        const files=await remove(d.file);
        d.background={files,file:d.file,index:0};
      } catch {
        showBackground();
        message('Background removal failed. Your original design is unchanged.',true);
      } finally {loading(false);finish();}
      if (d.background) load(d,d.background.files[0],true);
    });
    choices.forEach((el,i)=>el.addEventListener('click',()=>{
      if (!active?.background || processing || submitting) return;
      active.background.index=i;
      load(active,active.background.files[i],true);
    }));
  }
  upscale.onclick=async()=>{
    const d=active;
    if (!d?.preview || processing || submitting) return;
    if (d.original) return replace(d.original,d);
    const done=beginExport();
    let file;
    try {
      const image=$('[data-canvas-art]');
      await image.decode();
      if (image.naturalWidth*image.naturalHeight>10000000) throw Error('This image is already too large to double locally.');
      const canvas=document.createElement('canvas');
      canvas.width=image.naturalWidth*2;
      canvas.height=image.naturalHeight*2;
      const ctx=canvas.getContext('2d');
      ctx.imageSmoothingQuality='high';
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      file=await png(canvas);
      if (file.size>maxBytes) throw Error('Upscaled image exceeds 20 MB.');
    } catch (e) { window.alert(e.message); file=null; }
    finally { done(); }
    if (file) { d.original=d.file; d.background=null; load(d,file,true); }
  };

  function selectTab(name) {
    all('[data-size-panel]').forEach(el=>{el.hidden=el.dataset.sizePanel!==name;});
    all('.size-tab').forEach(el=>el.classList.toggle('is-active',el.dataset.sizeTab===name));
  }
  all('[data-size-tab]').forEach(el=>el.onclick=()=>selectTab(el.dataset.sizeTab));
  const menu=$('[data-popular-select]');
  menu.onchange=()=>{
    const option=menu.selectedOptions[0];
    const dims=option?.textContent.match(/([\d.]+)\s*["″]?\s*[×x]\s*([\d.]+)/i);
    menu.value='';
    if (!active || !dims) return;
    readCurrent();
    setSize(+dims[1],+dims[2]);
  };
  function setSize(w,h) {
    const row=active.rows[active.index];
    const el=rows.children[active.index];
    fitRow(row,w,h,active.ratio,'Artwork proportions differ.');
    selectTab('custom');
    field(el,'w').value=row.w;
    field(el,'h').value=row.h;
    refresh();
  }

  // Editor add-ons (size guide, quantity step) read and change the order only through these.
  function previewSize(w,h) {
    if (!active?.ratio || !active.rows.length) return {error:'Upload your artwork first.'};
    const size=fit(w,h,active.ratio);
    const q=active.rows[active.index].q;
    return {...size,...checkRow(active,{...size,q:Number.isSafeInteger(q)&&q>0?q:1})};
  }
  function applySize(w,h) {
    if (submitting || processing) return {error:'Please wait for the current step to finish.'};
    readCurrent();
    const size=previewSize(w,h);
    if (size.error) return size;
    const same=active.rows.findIndex((row,i)=>i!==active.index && row.w===size.w && row.h===size.h);
    if (same>=0) {
      active.index=same;
      active.rows[same].message='This size is already in this design, so it is now selected. Your other sizes are unchanged.';
      selectTab('custom');
      refresh();
      return {...size,duplicate:true};
    }
    setSize(w,h);
    return size;
  }
  function setQuantity(q) {
    if (!active?.rows.length || submitting || processing) return;
    field(rows.children[active.index],'q').value=Number.isFinite(q)?q:'';
    readCurrent();
    refresh();
  }
  function state() {
    const row=active?.rows[active.index];
    const {total,error}=summary();
    return {
      designs:designs.map(d=>({name:d.name,preview:d.preview,active:d===active,pending:!!d.pending,failed:!!d.error})),
      limit:Number(root.dataset.maxFiles)||5,
      ratio:active?.ratio, row:row && {...row}, price:row && checkRow(active,row),
      tiers:tiers.map(({min,pct})=>({min,pct})),
      quantity:designs.flatMap(d=>d.rows).reduce((n,r)=>n+(Number.isSafeInteger(r.q)&&r.q>0?r.q:0),0),
      total, error
    };
  }
  $('[data-size-add]').onclick=()=>{
    readCurrent();
    const row=active.rows[active.index];
    if (checkRow(active,row).error) return refresh();
    active.rows.push({...row,q:1,id:crypto.randomUUID()});
    active.index=active.rows.length-1;
    showRows();
    refresh();
    field(rows.lastElementChild,'w').focus();
  };
  function chooseRow(event) {
    const el=event.target.closest('[data-size-row]');
    if (!el || !active) return;
    active.index=Array.from(rows.children).indexOf(el);
    return el;
  }
  rows.addEventListener('focusin',e=>{if(chooseRow(e))refresh();});
  rows.addEventListener('click',e=>{
    const el=chooseRow(e);
    if (!el) return;
    if (e.target.closest('[data-size-remove]') && active.rows.length>1) {
      readCurrent();
      active.rows.splice(active.index,1);
      active.index=Math.min(active.index,active.rows.length-1);
      showRows();
    }
    refresh();
  });
  function change(event) {
    const el=chooseRow(event);
    if (!el) return;
    const w=field(el,'w'), h=field(el,'h');
    if (event.target===w || event.target===h) {
      const other=event.target===w?h:w;
      const n=event.target.valueAsNumber;
      active.rows[active.index].message='';
      if (validSide(n)) {
        const next=event.target===w?n/active.ratio:n*active.ratio;
        other.value=next.toFixed(2);
      }
    }
    readCurrent();
    refresh();
  }
  rows.addEventListener('input',change);
  rows.addEventListener('change',change);
  rows.addEventListener('focusout',()=>{if (!rebuilding) {readCurrent();refresh();}});
  noteToggle.onchange=()=>{notes.hidden=!noteToggle.checked;if(noteToggle.checked)notes.focus();};
  const viewAll=$('[data-tier-viewall]');
  viewAll.onclick=()=>{
    const open=viewAll.getAttribute('aria-expanded')!=='true';
    viewAll.setAttribute('aria-expanded',String(open));
    viewAll.lastChild.textContent=open?' Show Less':' View All';
    $('[data-tier-rows]').classList.toggle('is-open',open);
  };
  root.dtfOrder={quote,lines,state,previewSize,applySize,setQuantity,beginExport,connectBackground,setBusy(value){submitting=value;root.inert=value;refresh();}};
  refresh();
})();

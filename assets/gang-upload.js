/* Artwork for the gang sheet upload pages (sections/main-product-premium-dtf.liquid).
   Checks one completed gang sheet file, uploads it, previews it and tells the Add to Cart code in theme.js
   whether the order may go in the cart. theme.js never adds a sheet unless order.problem() is empty. */
(() => {
  'use strict';
  const root = document.querySelector('.main-product-premium-dtf');
  const form = root && root.querySelector('[data-gang-form]');
  if (!form) return;
  const $ = selector => root.querySelector(selector);
  const card = $('[data-gang-upload]'), zone = $('[data-upload-dropzone]'), input = $('[data-upload-input]');
  const browse = $('[data-upload-browse]'), preview = $('[data-gang-preview]'), stage = $('[data-gang-preview-stage]');
  const img = $('[data-gang-preview-img]'), view = $('[data-gang-preview-view]');
  const errorEl = $('[data-gang-file-error]'), warningEl = $('[data-gang-file-warning]');
  const stateEl = $('[data-gang-file-state]'), retry = $('[data-gang-file-retry]'), statusEl = $('[data-gang-status]');
  const sheetWidth = parseFloat(root.dataset.sheetWidth) || 22;
  const maxBytes = 20 * 1024 * 1024;
  // Decoding needs 4 bytes a pixel. Larger sheets are checked by structure and ordered without a preview.
  const maxPreviewPixels = 120e6;
  const minDpi = 150;
  const formats = 'PNG, JPG, JPEG, WEBP, SVG, single-page PDF or PDF-compatible AI';
  const uploadError = 'Your artwork did not upload. Check your connection and try again.';
  const none = () => ({ status: 'none', file: null, url: '', previewUrl: '', src: '', w: 0, h: 0, vector: false, studio: null });
  let art = none(), job = null, busy = false, blobs = [];

  /* ---- file checks ---- */
  const ascii = (bytes, from, to) => String.fromCharCode(...bytes.subarray(from, to));
  const fail = message => { const e = new Error(message); e.shown = true; return e; };
  const damaged = () => fail('This file looks damaged or incomplete. Export it again and re-upload.');

  function sniff(b) {
    if (b[0] === 0x89 && ascii(b, 1, 8) === 'PNG\r\n\x1a\n') return 'png';
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
    if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WEBP') return 'webp';
    if (ascii(b, 0, 1024).includes('%PDF-')) return 'pdf';
    return '';
  }

  // Pixel size from the header, plus a check that the file was not cut short.
  function raster(b, type) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), n = b.length;
    if (type === 'png') {
      if (n < 57 || !ascii(b, Math.max(0, n - 1024), n).includes('IEND')) throw damaged();
      return { w: v.getUint32(16), h: v.getUint32(20) };
    }
    if (type === 'webp') {
      if (n < 30 || v.getUint32(4, true) + 8 > n) throw damaged();
      const kind = ascii(b, 12, 16);
      if (kind === 'VP8X') return { w: 1 + (v.getUint32(24, true) & 0xffffff), h: 1 + (v.getUint32(26, true) >>> 8) };
      if (kind === 'VP8L') { const x = v.getUint32(21, true); return { w: 1 + (x & 0x3fff), h: 1 + ((x >>> 14) & 0x3fff) }; }
      return { w: v.getUint16(26, true) & 0x3fff, h: v.getUint16(28, true) & 0x3fff };
    }
    let end = false;
    for (let i = n - 2; i > Math.max(2, n - 65536) && !end; i--) end = b[i] === 0xff && b[i + 1] === 0xd9;
    if (!end) throw damaged();
    for (let i = 2; i < n - 9;) {
      if (b[i] !== 0xff) throw damaged();
      const m = b[i + 1];
      if (m === 0xff) { i++; continue; }
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { w: v.getUint16(i + 7), h: v.getUint16(i + 5) };
      i += 2 + v.getUint16(i + 2);
    }
    throw damaged();
  }

  async function pdfPage(file) {
    // Rendered in the browser. The original single-page PDF stays the print file.
    const cdn = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/';
    let pdfjs;
    try { pdfjs = await import(cdn + 'pdf.min.mjs'); } catch (e) { throw fail('The PDF checker could not load. Check your connection, or upload a PNG.'); }
    pdfjs.GlobalWorkerOptions.workerSrc = cdn + 'pdf.worker.min.mjs';
    let pdf;
    try { pdf = await pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise; }
    catch (e) { throw e.name === 'PasswordException' ? fail('This PDF is password protected. Export it without a password.') : damaged(); }
    try {
      if (pdf.numPages !== 1) throw fail('This PDF has ' + pdf.numPages + ' pages. Upload one page: your completed gang sheet.');
      const page = await pdf.getPage(1), size = page.getViewport({ scale: 1 });
      const scale = Math.min(150 / 72, Math.sqrt(12e6 / (size.width * size.height)), 16000 / Math.max(size.width, size.height));
      const viewport = page.getViewport({ scale }), canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      await page.render({ canvasContext: canvas.getContext('2d'), viewport, background: 'rgba(0,0,0,0)' }).promise;
      const blob = await new Promise(done => canvas.toBlob(done, 'image/png'));
      if (!blob) throw damaged();
      return new File([blob], 'artwork-preview.png', { type: 'image/png' });
    } finally { await pdf.destroy(); }
  }

  function checkSvg(text) {
    const svg = new DOMParser().parseFromString(text, 'image/svg+xml');
    if (svg.documentElement.localName !== 'svg' || svg.querySelector('parsererror')) throw damaged();
    const unsafe = svg.querySelector('script,foreignObject') || Array.from(svg.querySelectorAll('*')).some(node =>
      Array.from(node.attributes).some(a => /^on/i.test(a.name) ||
        (a.localName === 'href' && !/^(#|data:image\/(png|jpeg|webp);base64,)/i.test(a.value))));
    if (unsafe) throw fail('Use a self-contained SVG with no scripts or linked files, or export a PNG.');
  }

  // Scan in tiles so a long sheet never needs a second full-size canvas.
  function isBlank(image) {
    const tile = document.createElement('canvas'), size = tile.width = tile.height = 512;
    const ctx = tile.getContext('2d', { willReadFrequently: true });
    for (let y = 0; y < image.naturalHeight; y += size) for (let x = 0; x < image.naturalWidth; x += size) {
      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(image, -x, -y);
      const pixels = ctx.getImageData(0, 0, size, size).data;
      for (let i = 3; i < pixels.length; i += 4) if (pixels[i]) return false;
    }
    return true;
  }

  async function inspect(file, studio) {
    const ext = (file.name.match(/\.([^.]+)$/) || [])[1]?.toLowerCase() || '';
    if (!/^(png|jpe?g|webp|svg|pdf|ai)$/.test(ext)) {
      throw fail(/^(eps|psd|tiff?)$/.test(ext) ? ext.toUpperCase() + ' files are not accepted right now. Export your sheet as a PNG or single-page PDF.' :
        'This file type is not supported. Use ' + formats + '.');
    }
    if (!file.size) throw fail('This file is empty. Export it again and re-upload.');
    if (file.size > maxBytes) throw fail('This file is ' + (file.size / 1048576).toFixed(1) + ' MB. Files must be 20 MB or smaller.');
    const bytes = new Uint8Array(await file.arrayBuffer()), type = sniff(bytes);
    const result = { vector: ext === 'svg' || ext === 'pdf' || ext === 'ai', src: '', previewFile: null, w: 0, h: 0 };
    let source = file;
    if (ext === 'svg') {
      checkSvg(await file.text());
      source = new Blob([file], { type: 'image/svg+xml' });
    } else if (ext === 'pdf' || ext === 'ai') {
      if (type !== 'pdf') throw fail(ext === 'ai' ? 'Save this AI file with "Create PDF Compatible File" on, or export a PDF or PNG.' : damaged().message);
      source = result.previewFile = await pdfPage(file);
    } else {
      if (!type) throw damaged();
      if (type !== (ext === 'jpeg' ? 'jpg' : ext)) throw fail('This file is not really a ' + ext.toUpperCase() + '. Export it again in a supported format.');
      Object.assign(result, raster(bytes, type));
      if (!result.w || !result.h) throw damaged();
      // Design Studio sheets come with their own small preview and are already checked for visible artwork.
      if (studio && studio.preview) return Object.assign(result, { src: URL.createObjectURL(studio.preview), previewFile: studio.preview });
      if (result.w * result.h > maxPreviewPixels) return result;
    }
    const src = URL.createObjectURL(source), image = new Image();
    image.src = src;
    try {
      await image.decode();
      if (!image.naturalWidth || !image.naturalHeight) throw damaged();
      if (isBlank(image)) throw fail('This artwork is completely transparent. Choose a file with visible designs.');
    } catch (e) {
      URL.revokeObjectURL(src);
      throw e.shown ? e : damaged();
    }
    return Object.assign(result, { src, w: image.naturalWidth, h: image.naturalHeight });
  }

  async function send(file, signal) {
    const body = new FormData();
    body.append('file', file, file.name);
    const response = await fetch('/apps/gang-sheet-builder/upload', { method: 'POST', body, signal });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data || data.ok === false || data.error || typeof data.url !== 'string' || !/^https:\/\/[^/]/i.test(data.url)) throw fail(uploadError);
    return data.url;
  }

  /* ---- order state ---- */
  const inches = n => parseFloat(n.toFixed(2)) + '"';
  const option = () => { const s = form.querySelector('[data-gang-size-select]'); return s && s.options[s.selectedIndex]; };
  const feet = o => parseFloat(o && o.dataset.ft) || 0;

  function warnings() {
    if (!art.w || !option()) return [];
    const list = [], length = sheetWidth * art.h / art.w, sheet = feet(option()) * 12;
    if (length > sheet * 1.01) {
      const fits = Array.from(option().parentElement.options).find(o => feet(o) * 12 * 1.01 >= length);
      list.push('At ' + sheetWidth + ' inches wide this artwork is ' + inches(length) + ' long, but the sheet you selected is ' + inches(sheet) + ' long. ' +
        (fits ? 'Select ' + fits.textContent.trim() + ' or upload a shorter layout.' : 'It is longer than our longest sheet, so split it into separate files.'));
    }
    const dpi = Math.round(art.w / sheetWidth), picture = art.studio && art.studio.artDpi;
    if (picture && picture < minDpi) list.push('Low resolution: an image in this design has only about ' + picture + ' DPI at its printed size, so it may look soft. Make it smaller in the Design Studio or use a larger image.');
    else if (!art.vector && dpi < minDpi) list.push('Low resolution: about ' + dpi + ' DPI at ' + sheetWidth + ' inches wide, so the print may look soft. Use 300 DPI (' + sheetWidth * 300 + ' pixels wide) for best results.');
    return list;
  }

  function render() {
    const on = art.status !== 'none';
    zone.hidden = on;
    preview.hidden = !on;
    card.classList.toggle('is-ready', art.status === 'ready');
    if (on) {
      $('[data-gang-file-name]').textContent = art.file.name;
      stateEl.textContent = { checking: 'Checking…', uploading: 'Uploading…', ready: 'Uploaded', failed: 'Not uploaded' }[art.status];
      stateEl.dataset.state = art.status;
      retry.hidden = art.status !== 'failed';
      stage.hidden = !art.src;
      $('[data-gang-preview-enlarge]').hidden = !art.src;
      $('[data-gang-preview-caption]').textContent = art.studio && art.studio.dpi && art.w ? 'Small preview. Your print file is ' + art.w.toLocaleString('en-US') + ' × ' + art.h.toLocaleString('en-US') + ' pixels (' + art.studio.dpi + ' DPI).' :
        art.src ? 'Preview: shown at ' + sheetWidth + ' inches wide.' :
        art.w ? 'This file is too large to preview here. It will be ordered as uploaded.' : '';
      if (art.src && img.getAttribute('src') !== art.src) { img.src = art.src; view.scrollTop = 0; }
      if (art.w) {
        $('[data-gang-preview-w]').textContent = inches(sheetWidth);
        $('[data-gang-preview-h]').textContent = inches(sheetWidth * art.h / art.w);
      }
    } else img.removeAttribute('src');
    warningEl.replaceChildren(...warnings().map(text => Object.assign(document.createElement('li'), { textContent: text })));
    warningEl.hidden = !warningEl.children.length;
  }

  function showFileError(message) { errorEl.textContent = message; errorEl.hidden = !message; }
  function status(message, isError) {
    statusEl.textContent = message;
    statusEl.hidden = !message;
    statusEl.classList.toggle('is-error', !!isError);
    zone.classList.toggle('is-required', !!isError && art.status === 'none');
  }

  function problem() {
    const qty = form.gangQty ? form.gangQty() : { error: 'Refresh the page and try again.' };
    if (art.status === 'none') return 'Upload your completed gang sheet before adding it to your cart.';
    if (art.status === 'checking' || art.status === 'uploading') return 'Please wait for your artwork to finish uploading.';
    if (art.status !== 'ready' || !art.url) return 'Your artwork is not uploaded yet. Try the upload again or choose another file.';
    return qty.error || '';
  }

  async function upload() {
    if (job) job.abort();
    const own = job = new AbortController(), current = art;
    Object.assign(current, { status: 'uploading', url: '', previewUrl: '' });
    showFileError('');
    render();
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; own.abort(); }, 90000);
    try {
      const url = await send(current.file, own.signal);
      const previewUrl = current.previewFile ? await send(current.previewFile, own.signal) : '';
      if (job === own) Object.assign(current, { status: 'ready', url, previewUrl });
    } catch (e) {
      if (job === own) { current.status = 'failed'; showFileError(timedOut ? 'The upload timed out. Try again.' : e.shown ? e.message : uploadError); }
    } finally {
      clearTimeout(timer);
      if (job === own) { job = null; render(); if (art.status === 'ready') status(''); }
    }
  }

  async function load(files, studio) {
    if (busy || !files.length) return;
    if (files.length > 1) return showFileError('Upload one completed gang sheet at a time. Add each extra sheet to your cart separately.');
    const file = files[0], before = art.status === 'checking' ? art.before : art, own = {};
    status('');
    showFileError('');
    load.current = own;
    if (job) { job.abort(); job = null; }
    art = Object.assign(none(), { status: 'checking', file, before });
    render();
    let checked;
    try { checked = await inspect(file, studio); }
    catch (e) {
      if (load.current !== own) return;
      // A rejected replacement leaves the earlier file in place. One that was still uploading starts again.
      art = before;
      showFileError(file.name + ': ' + (e.shown ? e.message : 'This file could not be read. Export it as a PNG and try again.'));
      render();
      if (before.status === 'uploading') { const message = errorEl.textContent; upload(); showFileError(message); }
      return;
    }
    if (load.current !== own) { if (checked.src) URL.revokeObjectURL(checked.src); return; }
    // Layers of a Design Studio sheet may still use the earlier file, so keep it until other artwork replaces it.
    if (!studio) { blobs.forEach(src => URL.revokeObjectURL(src)); blobs = []; }
    if (checked.src) blobs.push(checked.src);
    Object.assign(art, checked, { studio: studio || null, before: null });
    upload();
  }

  function clear() {
    if (busy) return;
    load.current = null;
    if (job) { job.abort(); job = null; }
    blobs.forEach(src => URL.revokeObjectURL(src));
    blobs = [];
    art = none();
    showFileError('');
    status('');
    render();
    browse.focus();
  }

  root.gangOrder = {
    problem,
    report: message => status(message, true),
    say: message => status(message, false),
    artwork: () => ({ urls: art.url ? [art.url] : [], previewUrl: art.previewUrl || art.url }),
    setBusy(value) { busy = value; card.classList.toggle('is-busy', value); },
    isBusy: () => busy,
    // Design Studio opens on this sheet and starts from the current artwork.
    studio() {
      const o = option(), film = form.querySelector('[data-gang-film].is-active .gang-film-name'), qty = form.gangQty ? form.gangQty() : {};
      if (!feet(o)) return null;
      return { w: sheetWidth, h: feet(o) * 12, src: art.src, svg: !!art.file && /\.svg$/i.test(art.file.name), saved: art.studio, tooLarge: !!art.w && !art.src, maxBytes,
        label: [o.textContent.trim(), film && film.textContent.trim(), qty.value && 'Qty ' + qty.value].filter(Boolean).join(' · ') };
    }
  };

  /* ---- events ---- */
  const pick = () => { if (!busy) input.click(); };
  browse.addEventListener('click', pick);
  $('[data-gang-file-replace]').addEventListener('click', pick);
  zone.addEventListener('click', e => { if (e.target === zone || e.target.closest('.upload-dz-art, .upload-title, .upload-sub')) pick(); });
  input.addEventListener('change', () => { const files = Array.from(input.files); input.value = ''; load(files); });
  let depth = 0;
  card.addEventListener('dragenter', e => { e.preventDefault(); depth++; card.classList.add('is-dragover'); zone.classList.add('is-dragover'); });
  card.addEventListener('dragover', e => e.preventDefault());
  const leave = () => { card.classList.remove('is-dragover'); zone.classList.remove('is-dragover'); };
  card.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) leave(); });
  card.addEventListener('drop', e => { e.preventDefault(); depth = 0; leave(); load(Array.from(e.dataTransfer ? e.dataTransfer.files : [])); });
  retry.addEventListener('click', () => { if (!busy && art.status === 'failed') { status(''); upload(); } });
  $('[data-gang-preview-delete]').addEventListener('click', clear);
  $('[data-gang-preview-enlarge]').addEventListener('click', () => { if (art.src) window.open(art.src, '_blank'); });
  document.addEventListener('dtf:artwork-edited', e => { if (e.detail && e.detail.file) load([e.detail.file], e.detail.studio); });
  form.addEventListener('gang:change', () => { render(); if (!statusEl.hidden) { const p = problem(); status(p, !!p); } });

  /* ---- swipe the gallery on touch screens ---- */
  const gallery = $('[data-gallery-main]');
  let start = null;
  if (gallery) {
    gallery.addEventListener('touchstart', e => { start = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
    gallery.addEventListener('touchend', e => {
      if (!start) return;
      const dx = e.changedTouches[0].clientX - start[0], dy = e.changedTouches[0].clientY - start[1];
      start = null;
      if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      const arrow = $(dx < 0 ? '.gallery-arrow--next' : '.gallery-arrow--prev');
      if (arrow) arrow.click();
    }, { passive: true });
  }
  render();
})();

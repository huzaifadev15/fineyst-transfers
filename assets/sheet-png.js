/* Full-resolution PNG export for long gang sheets (used by design-studio.js).
   A 22 x 480 in sheet at 300 DPI is 6,600 x 144,000 pixels: about 3.8 GB in one canvas, more than browsers allow.
   Here the sheet is painted in short strips. A worker filters and compresses each strip into one normal PNG,
   so memory use depends on the strip and the finished file, never on the sheet length. */
(() => {
  'use strict';

  // Runs inside the worker, from its source text: it must not use anything outside this function.
  function encoder() {
    const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
    let width, max, quit, stride, last, writer, reading, visible = false, bytes = 0, parts = [], waiting = [], held = 0;

    function chunk(type, data) {
      const out = new Uint8Array(data.length + 12), view = new DataView(out.buffer);
      view.setUint32(0, data.length);
      for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
      out.set(data, 8);
      let crc = 0xffffffff;
      for (let i = 4; i < data.length + 8; i++) crc = table[(crc ^ out[i]) & 255] ^ (crc >>> 8);
      view.setUint32(data.length + 8, (crc ^ 0xffffffff) >>> 0);
      return out;
    }
    function add(part) {
      bytes += part.length;
      // Past the limit only the size is still needed, so nothing more is kept.
      if (bytes > max) parts = []; else parts.push(part);
    }
    function flush() {
      if (!held) return;
      const data = new Uint8Array(held);
      let at = 0;
      for (const piece of waiting) { data.set(piece, at); at += piece.length; }
      waiting = []; held = 0;
      add(chunk('IDAT', data));
    }
    async function collect(reader) {
      for (let r; !(r = await reader.read()).done;) {
        waiting.push(r.value); held += r.value.length;
        if (held >= 262144) flush();
      }
      flush();
    }

    // PNG row filters. Each row uses the one that should compress best, judged on every fourth pixel.
    const paeth = (a, b, c) => { const p = a + b - c, x = Math.abs(p - a), y = Math.abs(p - b), z = Math.abs(p - c); return x <= y && x <= z ? a : y <= z ? b : c; };
    const cost = v => { v &= 255; return v < 128 ? v : 256 - v; };
    function filter(buffer) {
      const src = new Uint8Array(buffer), px = new Uint32Array(buffer), rows = src.length / stride, out = new Uint8Array(rows * (stride + 1));
      for (let y = 0; y < rows; y++) {
        const cur = src.subarray(y * stride, (y + 1) * stride), up = y ? src.subarray((y - 1) * stride, y * stride) : last, o = y * (stride + 1);
        let i = y * width, end = i + width;
        while (i < end && !px[i]) i++;
        if (i === end) continue; // empty row: already zeros
        visible = true;
        i = 0;
        while (i < stride && cur[i] === up[i]) i++;
        if (i === stride) { out[o] = 2; continue; } // same as the row above
        let none = 0, sub = 0, above = 0, pae = 0;
        for (let x = 4; x < stride; x += 16) for (let n = x; n < x + 4; n++) {
          const v = cur[n], a = cur[n - 4], b = up[n];
          none += cost(v); sub += cost(v - a); above += cost(v - b); pae += cost(v - paeth(a, b, up[n - 4]));
        }
        const best = Math.min(none, sub, above, pae), type = best === none ? 0 : best === sub ? 1 : best === above ? 2 : 4;
        out[o] = type;
        const to = o + 1;
        if (type === 0) out.set(cur, to);
        else if (type === 1) for (let n = 0; n < stride; n++) out[to + n] = cur[n] - (n < 4 ? 0 : cur[n - 4]);
        else if (type === 2) for (let n = 0; n < stride; n++) out[to + n] = cur[n] - up[n];
        else for (let n = 0; n < stride; n++) out[to + n] = cur[n] - (n < 4 ? up[n] : paeth(cur[n - 4], up[n], up[n - 4]));
      }
      last = src.slice((rows - 1) * stride);
      return out;
    }

    async function handle(m) {
      if (m.start) {
        width = m.start.width; max = m.start.max; quit = m.start.quit; stride = width * 4; last = new Uint8Array(stride);
        const head = new Uint8Array(13), phys = new Uint8Array(9), h = new DataView(head.buffer), p = new DataView(phys.buffer), ppm = Math.round(m.start.dpi / 0.0254);
        h.setUint32(0, width); h.setUint32(4, m.start.height); head[8] = 8; head[9] = 6;
        // Print resolution, so the file opens at the sheet's real size in design software.
        p.setUint32(0, ppm); p.setUint32(4, ppm); phys[8] = 1;
        add(new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])); add(chunk('IHDR', head)); add(chunk('pHYs', phys));
        const stream = new CompressionStream('deflate');
        writer = stream.writable.getWriter();
        reading = collect(stream.readable.getReader());
      } else if (m.strip) {
        await writer.write(filter(m.strip));
        postMessage(bytes > quit ? { done: { blob: null, bytes, visible, partial: true } } : { next: true });
      } else {
        await writer.close();
        await reading;
        add(chunk('IEND', new Uint8Array(0)));
        postMessage({ done: { blob: bytes > max ? null : new Blob(parts, { type: 'image/png' }), bytes, visible } });
      }
    }
    let queue = Promise.resolve();
    onmessage = e => { queue = queue.then(() => handle(e.data)).catch(error => postMessage({ error: String(error && error.message || error) })); };
  }

  /* paint(ctx, y, rows) draws the part of the sheet that starts at pixel row y.
     Resolves to { blob, bytes, visible }. blob is null when the file would be larger than max bytes;
     bytes is then the size it would have been. Work stops early once the file passes quit bytes (partial: true). */
  async function encode({ width, height, dpi, max, quit = Infinity, paint, progress, signal }) {
    if (!window.CompressionStream || !window.Worker) throw Object.assign(new Error('unsupported'), { unsupported: true });
    const src = URL.createObjectURL(new Blob(['(' + encoder + ')()'], { type: 'text/javascript' })), worker = new Worker(src);
    const canvas = document.createElement('canvas'), rows = Math.max(16, Math.min(512, Math.floor(4e6 / width)));
    let wake, failed, result, flying = 0;
    const stop = error => { failed = failed || error; wake && wake(); };
    const cancel = () => stop(Object.assign(new Error('cancelled'), { cancelled: true }));
    const wait = async ok => { while (!failed && !ok()) await new Promise(done => { wake = done; }); if (failed) throw failed; };
    worker.onmessage = e => { if (e.data.error) return stop(new Error(e.data.error)); if (e.data.next) flying--; else result = e.data.done; wake && wake(); };
    worker.onerror = e => stop(new Error(e.message || 'worker'));
    if (signal) { if (signal.aborted) cancel(); signal.addEventListener('abort', cancel); }
    try {
      canvas.width = width; canvas.height = rows;
      // Painted in main memory: no graphics card size limits, and the pixels are read back anyway.
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      worker.postMessage({ start: { width, height, dpi, max, quit } });
      for (let y = 0; y < height; y += rows) {
        await wait(() => result || flying < 2);
        if (result) return result;
        const n = Math.min(rows, height - y);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, width, rows);
        paint(ctx, y, n);
        const strip = ctx.getImageData(0, 0, width, n).data.buffer;
        flying++;
        worker.postMessage({ strip }, [strip]);
        if (progress) progress(Math.min(1, (y + n) / height));
      }
      worker.postMessage({ end: true });
      await wait(() => result);
      return result;
    } finally {
      worker.terminate();
      URL.revokeObjectURL(src);
      canvas.width = canvas.height = 0;
      if (signal) signal.removeEventListener('abort', cancel);
    }
  }

  window.FineystSheetPng = { encode };
})();

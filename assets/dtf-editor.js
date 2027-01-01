// Editor for DTF and UV DTF by Size: size guide, size list, compact uploader, preview controls, quantity step, sticky panels and phone order bar.
// Prices and sizes always come from dtf-by-size.js (root.dtfOrder). Nothing here changes the artwork or the print file.
(() => {
  'use strict';
  const root = document.querySelector('[data-dtf-editor]');
  const order = root?.dtfOrder;
  if (!order) return;
  const $ = (selector, from = root) => from.querySelector(selector);
  const all = (selector, from = root) => Array.from(from.querySelectorAll(selector));
  const money = cents => '$' + (cents / 100).toFixed(2);
  const inches = (w, h) => w + '″ × ' + h + '″';
  const small = matchMedia('(max-width: 1099px)');
  const canvas = $('[data-canvas]');
  const artwork = $('[data-canvas-art]');
  const wrap = canvas.parentElement;
  const live = $('[data-ed-live]');
  const dialogs = {sizes: $('[data-sizes-dialog]'), preview: $('[data-preview-dialog]')};
  const qty = $('[data-ed-qty]');
  const chips = $('[data-ed-chips]');
  let editing = false;
  let shown = '';

  /* ---------- Sizes ---------- */
  const box = el => [Number(el.dataset.widthIn), Number(el.dataset.heightIn)];
  // The placement the customer picked for each size row. Display only; the order stores just the size.
  const chosen = new Map();
  const placement = el => el === dialogs.preview ? 'tile ' + el.dataset.name : 'list ' + all('[data-preset]').indexOf(el);
  function isChosen(el, row) {
    const pick = chosen.get(row?.id);
    return !!pick && pick.key === placement(el) && pick.w === row.w && pick.h === row.h;
  }
  // Writes the real print size, price and button state for one guide entry.
  function describe(el, w, h, row) {
    const size = order.previewSize(w, h);
    const button = $('[data-use-size]', el);
    $('[data-preset-size]', el).textContent = size.error ? 'Not available for this artwork shape' : inches(size.w, size.h);
    $('[data-preset-price]', el).textContent = size.error ? '' : money(size.unit) + ' each';
    button.disabled = !!size.error;
    const current = !size.error && isChosen(el, row);
    el.classList.toggle('is-current', current);
    button.textContent = current ? 'Selected Size' : 'Use This Size';
  }

  function renderDialogs(state) {
    if (dialogs.sizes.open) for (const el of all('[data-preset]')) describe(el, ...box(el), state.row);
    if (dialogs.preview.open) describe(dialogs.preview, ...box(dialogs.preview), state.row);
  }

  // The size list borrows the recolored photos from the guide, so each garment is loaded and tinted once.
  const sources = all('.mockup-product[data-garment]');
  function mirrorGarments() {
    if (!dialogs.sizes.open) return;
    for (const img of all('[data-garment-mirror]')) {
      const source = sources.find(el => el.dataset.garment === img.dataset.garmentMirror);
      if (source && img.src !== source.src) img.src = source.src;
    }
  }
  const watcher = new MutationObserver(mirrorGarments);
  for (const img of sources) watcher.observe(img, {attributes: true, attributeFilter: ['src']});

  let opener = null;
  const page = document.documentElement;
  function show(dialog, from) {
    opener = from;
    const bar = innerWidth - page.clientWidth;
    page.style.overflow = 'hidden';
    if (bar > 0) document.body.style.paddingRight = bar + 'px';
    dialog.showModal();
    mirrorGarments();
    renderDialogs(order.state());
  }
  for (const dialog of Object.values(dialogs)) {
    dialog.addEventListener('close', () => {
      if (Object.values(dialogs).some(d => d.open)) return;
      page.style.overflow = '';
      document.body.style.paddingRight = '';
      opener?.focus({preventScroll: !opener.matches('[data-size-row]')});
    });
    dialog.addEventListener('click', event => {
      if (event.target === dialog || event.target.closest('[data-ed-close]')) dialog.close();
    });
  }

  root.addEventListener('click', event => {
    const open = event.target.closest('[data-sizes-open]');
    if (open) {
      const from = dialogs.preview.contains(open) ? opener : open;
      show(dialogs.sizes, from);
      if (dialogs.preview.open) dialogs.preview.close();
      return;
    }
    const tile = event.target.closest('[data-guide-open]');
    if (tile) {
      const mockup = tile.closest('[data-mockup]');
      const {widthIn, heightIn, name} = mockup.dataset;
      Object.assign(dialogs.preview.dataset, {widthIn, heightIn, name});
      $('[data-preview-name]').textContent = name;
      const copies = all('img', tile).map(img => {
        const copy = img.cloneNode();
        for (const key of ['garment', 'mockupArt', 'mockupCached']) delete copy.dataset[key];
        copy.classList.remove('mockup-product');
        copy.loading = 'eager';
        return copy;
      });
      $('[data-preview-tile]').replaceChildren(...copies);
      show(dialogs.preview, tile);
      return;
    }
    const use = event.target.closest('[data-use-size]');
    if (!use) return;
    const entry = use.closest('[data-width-in]');
    const result = order.applySize(...box(entry));
    if (result.error) {
      $('[data-preset-size]', entry).textContent = result.error;
      return;
    }
    const {row} = order.state();
    chosen.set(row.id, {key: placement(entry), w: row.w, h: row.h});
    live.textContent = result.duplicate
      ? inches(result.w, result.h) + ' is already in this design, so that size is now selected.'
      : 'Print size set to ' + inches(result.w, result.h) + ' for ' + entry.dataset.name + '.';
    if (result.duplicate) {
      // Show the row that already has this size, without opening a phone keyboard.
      opener = $('[data-size-row][data-current]');
      opener.tabIndex = -1;
    }
    use.closest('dialog').close();
  });

  function tabs(list, select) {
    const items = all('[role=tab]', list);
    const pick = item => {
      for (const el of items) {
        el.setAttribute('aria-selected', String(el === item));
        el.tabIndex = el === item ? 0 : -1;
      }
      select(item);
    };
    list.addEventListener('click', event => {
      const item = event.target.closest('[role=tab]');
      if (item) pick(item);
    });
    list.addEventListener('keydown', event => {
      const at = items.indexOf(document.activeElement);
      const next = {ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: items.length - 1}[event.key];
      if (at < 0 || next === undefined) return;
      event.preventDefault();
      const item = items[(next + items.length) % items.length];
      pick(item);
      item.focus();
    });
  }
  const presets = $('[data-ed-presets]');
  tabs($('[data-ed-cats]'), item => {
    for (const el of all('[data-preset]')) el.hidden = el.dataset.preset !== item.dataset.edCat;
    presets.setAttribute('aria-labelledby', item.id);
    presets.scrollTop = 0;
    item.scrollIntoView({block: 'nearest', inline: 'nearest'});
  });
  tabs($('.ed-tabs'), item => {
    root.dataset.edTab = item.dataset.edTabBtn;
    placeArt();
  });

  /* ---------- Artwork preview ---------- */
  const view = {zoom: 1, x: 0, y: 0};
  function setZoom(zoom, x = view.x, y = view.y) {
    view.zoom = Math.min(4, Math.max(1, zoom));
    const limit = size => Math.max(0, size * (view.zoom - 1) / 2);
    const clamp = (n, size) => Math.min(limit(size), Math.max(-limit(size), n));
    view.x = clamp(x, artwork.offsetWidth);
    view.y = clamp(y, artwork.offsetHeight);
    const zoomed = view.zoom > 1;
    canvas.classList.toggle('is-zoomed', zoomed);
    artwork.style.setProperty('--ed-zoom', view.zoom);
    artwork.style.setProperty('--ed-x', view.x + 'px');
    artwork.style.setProperty('--ed-y', view.y + 'px');
    $('[data-ed-zoom-value]').textContent = Math.round(view.zoom * 100) + '%';
    $('[data-ed-zoom="-1"]').disabled = !zoomed;
    $('[data-ed-zoom="1"]').disabled = view.zoom >= 4;
    $('[data-ed-zoom="fit"]').disabled = !zoomed;
    $('[data-ed-zoom-tip]').hidden = !zoomed;
    // The ruler lines measure the whole artwork, which is only on screen when it fits.
    for (const line of all('.canvas-dim')) line.style.visibility = zoomed ? 'hidden' : '';
  }
  // Largest box that shows the whole design, with the ruler lines matched to its edges.
  function placeArt() {
    const {ratio} = order.state();
    if (!ratio || !canvas.clientWidth) return;
    const room = canvas.clientWidth < 260 ? .6 : canvas.clientWidth < 480 ? .74 : .84; // clear of the corner buttons on phones
    const width = Math.min(canvas.clientWidth * room, canvas.clientHeight * room * ratio);
    artwork.style.setProperty('--ed-ratio', ratio);
    artwork.style.setProperty('--ed-art-w', width + 'px');
    const left = (canvas.clientWidth - width) / 2, top = (canvas.clientHeight - width / ratio) / 2;
    for (const [name, value] of Object.entries({al: left, aw: width, at: top, ah: width / ratio})) {
      wrap.style.setProperty('--ed-' + name, value + 'px');
    }
    setZoom(view.zoom);
  }
  $('.ed-zoom').addEventListener('click', event => {
    const step = event.target.closest('[data-ed-zoom]')?.dataset.edZoom;
    if (step) step === 'fit' ? setZoom(1) : setZoom(view.zoom + Number(step) * .5);
  });
  // theme.js toggles is-zoomed from this button; give that state a real zoom level.
  $('[data-canvas-zoom]').addEventListener('click', () => setTimeout(() =>
    setZoom(canvas.classList.contains('is-zoomed') ? 2 : 1)));
  let drag = null;
  artwork.draggable = false;
  canvas.addEventListener('pointerdown', event => {
    if (view.zoom === 1 || event.target.closest('button')) return;
    drag = {x: event.clientX - view.x, y: event.clientY - view.y};
    canvas.setPointerCapture(event.pointerId);
    canvas.classList.add('is-panning');
  });
  canvas.addEventListener('pointermove', event => {
    if (drag) setZoom(view.zoom, event.clientX - drag.x, event.clientY - drag.y);
  });
  for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => {
    drag = null;
    canvas.classList.remove('is-panning');
  });
  new ResizeObserver(placeArt).observe(canvas);

  const custom = $('[data-ed-bg-custom]');
  function setBackground(color, pressed) {
    canvas.toggleAttribute('data-bg', !!color);
    canvas.style.setProperty('--ed-canvas-bg', color || 'none');
    for (const el of all('[data-ed-bg]')) el.setAttribute('aria-pressed', String(el === pressed));
    custom.parentElement.classList.toggle('is-active', !pressed);
  }
  for (const el of all('[data-ed-bg]')) el.onclick = () => setBackground(el.dataset.edBg, el);
  custom.addEventListener('input', () => setBackground(custom.value));

  const swatches = $('[data-swatches]');
  new MutationObserver(() => {
    for (const el of all('.swatch[aria-pressed]')) {
      const active = String(el.classList.contains('is-active'));
      if (el.getAttribute('aria-pressed') !== active) el.setAttribute('aria-pressed', active);
    }
  }).observe(swatches, {subtree: true, attributes: true, attributeFilter: ['class']});

  /* ---------- Quantity ---------- */
  const typed = () => qty.valueAsNumber;
  qty.addEventListener('input', () => order.setQuantity(typed()));
  for (const el of all('[data-ed-step]')) el.onclick = () => {
    const now = Number.isSafeInteger(typed()) && typed() > 0 ? typed() : 1;
    order.setQuantity(Math.max(1, now + Number(el.dataset.edStep)));
  };
  for (const tier of order.state().tiers) {
    const chip = document.createElement('button');
    const note = document.createElement('small');
    chip.type = 'button';
    chip.dataset.qty = tier.min;
    note.textContent = tier.pct ? tier.pct + '% off' : 'No minimum';
    chip.append(String(tier.min), note);
    chip.onclick = () => order.setQuantity(tier.min);
    chips.append(chip);
  }

  /* ---------- Compact uploader ---------- */
  const input = $('[data-upload-input]');
  const add = $('[data-ed-add]');
  const details = $('[data-ed-details]');
  const files = $('[data-upload-file-list]');
  const toggle = $('[data-ed-list-toggle]');
  add.onclick = () => input.click();
  details.onclick = () => {
    const open = details.getAttribute('aria-expanded') !== 'true';
    details.setAttribute('aria-expanded', String(open));
    $('#ed-file-details').hidden = !open;
  };
  toggle.onclick = () => {
    toggle.setAttribute('aria-expanded', String(toggle.getAttribute('aria-expanded') !== 'true'));
    renderFiles(order.state());
  };
  function write(el, text) {
    if (el.textContent !== text) el.textContent = text;
  }
  function renderFiles({designs, limit}) {
    const full = designs.length >= limit;
    const count = key => designs.filter(d => d[key]).length;
    const pending = count('pending'), failed = count('failed');
    write($('[data-ed-file-count]'), String(designs.length));
    write($('[data-ed-add-hint]'), full ? 'Limit reached. Remove a design to add another.' : 'or drop files here');
    root.classList.toggle('is-full', full);
    add.disabled = input.disabled = full;
    // Long lists show the open design and any failed upload; the rest is one tap away.
    const long = designs.length > 3;
    const open = toggle.getAttribute('aria-expanded') === 'true';
    toggle.hidden = !long;
    files.classList.toggle('is-collapsed', long && !open);
    write(toggle, (open ? 'Show fewer designs' : 'View all designs (' + designs.length + ')') + (pending ? ' · ' + pending + ' processing' : ''));
    write($('[data-ed-upload-status]'), !designs.length ? '' : pending ? 'Processing ' + pending + ' of ' + designs.length + ' designs.' :
      failed ? failed + ' of ' + designs.length + ' designs failed. Retry, replace or remove.' :
      designs.length === 1 ? 'Design uploaded.' : 'All ' + designs.length + ' designs uploaded.');
  }

  /* ---------- Order changes ---------- */
  // Pinned panels may travel to the end of their grid container, so while editing the
  // products and payment blocks sit after that container instead of inside it.
  const below = all('.pdp-upsell, .pdp-bnpl').map(block => {
    const home = document.createComment('');
    block.before(home);
    return {block, home};
  });
  below.end = document.createComment('');
  $('.pdp-info').after(below.end);

  function render() {
    const state = order.state();
    const {row, price} = state;
    const now = root.classList.contains('is-editing');
    renderFiles(state);
    if (now) {
      const active = state.designs.find(d => d.active)?.preview;
      if (active !== shown) {
        shown = active;
        setZoom(1, 0, 0);
        live.textContent = '';
      }
      placeArt();
      for (const el of all('[data-mockup]')) {
        const size = order.previewSize(...box(el));
        $('[data-mockup-size]', el).textContent = size.error ? '—' : inches(size.w, size.h);
      }
      all('[data-designs] button').forEach((button, i) => {
        if (button.querySelector('span')) return;
        const label = document.createElement('span');
        label.textContent = button.textContent;
        button.replaceChildren(label);
        if (!state.designs[i]?.preview) return;
        const thumb = new Image(36, 36);
        thumb.alt = '';
        thumb.src = state.designs[i].preview;
        button.prepend(thumb);
      });
      const nav = $('[data-designs]'), tab = $('[data-designs] [aria-pressed=true]');
      if (tab && (tab.offsetLeft < nav.scrollLeft || tab.offsetLeft + tab.offsetWidth > nav.scrollLeft + nav.clientWidth)) nav.scrollLeft = tab.offsetLeft - 8;
    }
    if (row) {
      // Typing another size, or replacing the artwork, ends the picked placement.
      const pick = chosen.get(row.id);
      if (pick && (pick.w !== row.w || pick.h !== row.h)) chosen.delete(row.id);
      const valid = price && !price.error;
      if (document.activeElement !== qty || typed() !== row.q) qty.value = Number.isFinite(row.q) ? row.q : '';
      qty.setAttribute('aria-invalid', String(!(Number.isSafeInteger(row.q) && row.q > 0)));
      const size = Number.isFinite(row.w) && Number.isFinite(row.h) ? inches(row.w, row.h) : 'Enter a size in Step 2';
      $('[data-ed-row-size]').textContent = 'For ' + size + (root.querySelectorAll('[data-size-row]').length > 1 ? ' (selected size)' : '');
      const tier = state.tiers.filter(t => row.q >= t.min).pop();
      for (const chip of chips.children) chip.setAttribute('aria-pressed', String(Number(chip.dataset.qty) === tier?.min));
      $('[data-ed-line]').hidden = !valid;
      if (valid) {
        $('[data-ed-line-size]').textContent = size + ', qty ' + row.q;
        $('[data-ed-line-unit]').textContent = money(price.unit);
        $('[data-ed-line-off]').textContent = price.pct ? price.pct + '% off' : 'None yet';
      }
      // On phones the table is always collapsed, so the toggle is needed from the first tier too.
      if (small.matches) $('[data-tier-viewall]').hidden = false;
    }
    const button = $('[data-checkout-btn]');
    const total = $('[data-order-total]');
    if (button) {
      const count = $('[data-ed-total-qty]');
      count.hidden = !now || !state.quantity;
      count.textContent = 'Total quantity: ' + state.quantity;
      $('[data-ed-bar-qty]').textContent = 'Qty ' + state.quantity + ' · Subtotal';
      $('[data-ed-bar-total]').textContent = total.hidden ? '—' : money(state.total);
      $('[data-ed-bar-add]').disabled = button.disabled;
      const failed = state.designs.flatMap((d, i) => d.failed ? [i + 1] : []);
      $('[data-ed-bar-alert]').hidden = !failed.length;
      write($('[data-ed-bar-alert-text]'), !failed.length ? '' : failed.length === 1
        ? 'Design ' + failed[0] + ' did not upload.' : failed.length + ' designs did not upload.');
    }
    renderDialogs(state);
    if (now !== editing) {
      editing = now;
      page.classList.toggle('ed-editing', now); // compact header on phones held sideways
      dispatchEvent(new Event('header:measure')); // theme.js
      if (now) for (const img of sources) img.loading = 'eager';
      for (const {block, home} of below) now ? below.end.before(block) : home.after(block);
      // The page above the editor changes height, so bring the top of the section back into view.
      scrollTo({top: root.getBoundingClientRect().top + scrollY - headerHeight(), behavior: 'instant'});
      measure();
    }
    updateBar();
  }
  root.addEventListener('dtf:state', render);
  small.addEventListener('change', render);

  /* ---------- Sticky panels ---------- */
  const header = document.querySelector('.site-header');
  const capsule = document.querySelector('.site-header .capsule-tabs-wrap');
  // Measured from the header's own top edge because it slides away on phones.
  function headerHeight() {
    if (!header) return 0;
    if (getComputedStyle(header).position === 'absolute') return 0; // scrolls away with the page
    const box = header.getBoundingClientRect();
    return Math.max(box.bottom, capsule?.getBoundingClientRect().bottom || 0) - box.top;
  }
  const panels = all('.size-guide, .ed-order');
  function measure() {
    const top = headerHeight() + 12;
    for (const panel of panels) {
      const value = Math.min(top, innerHeight - panel.offsetHeight - 16) + 'px';
      if (panel.style.getPropertyValue('--ed-stick') !== value) panel.style.setProperty('--ed-stick', value);
    }
  }
  const sizes = new ResizeObserver(measure);
  for (const el of [header, capsule, ...panels]) if (el) sizes.observe(el);
  addEventListener('resize', measure);

  /* ---------- Phone order bar ---------- */
  const bar = $('[data-ed-bar]');
  const form = $('.pdp-form');
  const inView = new Map();
  function updateBar() {
    if (!form) return;
    const field = document.activeElement;
    const typing = root.contains(field) && field.matches('input:not([type=checkbox],[type=range],[type=color],[type=file]),textarea') ||
      window.visualViewport && visualViewport.height < innerHeight * .75 && visualViewport.scale === 1;
    bar.hidden = !(editing && small.matches && inView.get(root) && !inView.get(form) && !typing);
    // Only one Add to Cart can be reached at a time.
    $('.pdp-buy', form).inert = !bar.hidden;
  }
  const visible = new IntersectionObserver(entries => {
    for (const entry of entries) inView.set(entry.target, entry.isIntersecting);
    updateBar();
  });
  visible.observe(root);
  if (form) visible.observe(form);
  for (const type of ['focusin', 'focusout']) root.addEventListener(type, () => setTimeout(updateBar));
  window.visualViewport?.addEventListener('resize', updateBar);
  $('[data-ed-bar-fix]').onclick = () => {
    const file = $('.upload-file-item.is-error');
    if (!file) return;
    file.scrollIntoView({block: 'center'});
    (file.querySelector('[data-file-action="retry"]') || file.querySelector('[data-file-action="replace"]')).focus({preventScroll: true});
  };
  $('[data-ed-bar-add]').onclick = () => $('[data-checkout-btn]')?.click();

  setZoom(1);
  render();
})();

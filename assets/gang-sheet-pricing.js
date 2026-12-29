(function () {
  var pendingLengths = {
    'build-your-own-gang-sheet': [600]
  };
  var ratesUrl = document.currentScript.dataset.gangRatesUrl;
  var requests = Object.create(null);
  var books = Object.create(null);

  function load(url) {
    if (!url) return Promise.reject(new Error('Gang sheet rates are not configured.'));
    if (!requests[url]) {
      requests[url] = fetch(url, {
        credentials: 'same-origin',
        headers: { Accept: 'application/json' }
      }).then(function (response) {
        if (!response.ok) throw new Error('Could not load gang sheet rates (' + response.status + ').');
        return response.json();
      }).then(function (book) {
        if (!book || book.currency !== 'USD' || Number(book.widthIn) !== 22 || !book.pricesCents) {
          throw new Error('Gang sheet rates are not a valid USD rate table.');
        }
        books[url] = book;
        return book;
      }).catch(function (error) {
        delete requests[url];
        throw error;
      });
    }
    return requests[url];
  }

  function getLoaded(url) {
    return books[url] || null;
  }

  function normalizeFilm(book, handle, value) {
    var rates = book && book.pricesCents && book.pricesCents[handle];
    if (!rates) throw new Error('No gang sheet rates exist for ' + handle + '.');
    var key = String(value || '').trim().toLowerCase();
    // Older cart rows stored the visible film label instead of its ID.
    if (key === 'uv dtf') key = 'uv-dtf';
    if (key === 'glow in the dark' || key === 'glow in dark') key = 'glow-in-dark';
    if (key === 'gold foil' || key === 'silver foil') key = key.replace(' ', '-');
    var isUv = handle.indexOf('uv-dtf-') === 0;
    if (isUv) {
      if (!key || key === 'standard' || key === 'uv-dtf') return 'standard';
      throw new Error('UV DTF gang sheets only support the standard film.');
    }
    if (!key || key === 'rgb + cmyk' || key === 'vivid-af' || key === 'fineyst ultra' || key === 'dtf') {
      key = 'standard';
    }
    if (!Object.prototype.hasOwnProperty.call(rates, key)) {
      throw new Error('Unsupported DTF gang sheet finish: ' + value + '.');
    }
    return key;
  }

  function lengths(book, handle, film) {
    var key = normalizeFilm(book, handle, film);
    var pending = pendingLengths[handle] || [];
    return Object.keys(book.pricesCents[handle][key]).map(Number)
      .filter(function (lengthIn) { return pending.indexOf(lengthIn) === -1; })
      .sort(function (a, b) { return a - b; });
  }

  function gated(book, handle, film) {
    var key = normalizeFilm(book, handle, film);
    var candidates = pendingLengths[handle] || [];
    return candidates.filter(function (lengthIn) {
      return Object.prototype.hasOwnProperty.call(book.pricesCents[handle][key], String(lengthIn));
    }).sort(function (a, b) { return a - b; });
  }

  function isEnabled(book, handle, lengthIn, film) {
    return lengths(book, handle, film).indexOf(Number(lengthIn)) !== -1;
  }

  function quote(book, handle, lengthIn, quantity, film) {
    var rateFilm = normalizeFilm(book, handle, film);
    var qty = quantity === undefined ? 1 : quantity;
    if (book.currency !== 'USD' || Number(book.widthIn) !== 22 ||
        !Number.isSafeInteger(lengthIn) || lengthIn < 1 ||
        !Number.isSafeInteger(qty) || qty < 1) {
      throw new Error('Invalid gang sheet size or quantity.');
    }
    var unitCents = book.pricesCents[handle][rateFilm][String(lengthIn)];
    var totalCents = unitCents * qty;
    if (!Number.isSafeInteger(unitCents) || unitCents <= 0 || !Number.isSafeInteger(totalCents)) {
      throw new Error('Unsupported gang sheet length or quantity.');
    }
    return {
      widthIn: Number(book.widthIn),
      lengthIn: lengthIn,
      sheetFt: lengthIn / 12,
      film: rateFilm,
      unitCents: unitCents,
      totalCents: totalCents
    };
  }

  function selectionUrl(base, origin, details) {
    var url = new URL(base, origin);
    var quoteResult = details.quote;
    url.searchParams.set('product', details.handle);
    url.searchParams.set('widthIn', String(quoteResult.widthIn));
    url.searchParams.set('lengthIn', String(quoteResult.lengthIn));
    url.searchParams.set('ft', String(quoteResult.sheetFt));
    url.searchParams.set('rateFilm', quoteResult.film);
    url.searchParams.set('film', details.appFilm || quoteResult.film);
    url.searchParams.set('price', (quoteResult.unitCents / 100).toFixed(2));
    url.searchParams.set('variant', String(details.variantId || ''));
    url.searchParams.set('qty', String(details.quantity || 1));
    return url.toString();
  }

  window.FineystGangPricing = {
    ratesUrl: ratesUrl,
    load: load,
    getLoaded: getLoaded,
    normalizeFilm: normalizeFilm,
    lengths: lengths,
    gated: gated,
    isEnabled: isEnabled,
    quote: quote,
    selectionUrl: selectionUrl
  };
})();

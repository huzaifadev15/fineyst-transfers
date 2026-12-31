(function () {
  var drawer = document.querySelector('[data-fineyst-cart-drawer]');
  if (!drawer) return;

  var panel = drawer.querySelector('.fineyst-cart-drawer__panel');
  var list = drawer.querySelector('[data-cart-drawer-items]');
  var empty = drawer.querySelector('[data-cart-drawer-empty]');
  var footer = drawer.querySelector('[data-cart-drawer-footer]');
  var status = drawer.querySelector('[data-cart-drawer-status]');
  var subtotal = drawer.querySelector('[data-cart-drawer-subtotal]');
  var checkoutButton = drawer.querySelector('[data-cart-drawer-checkout]');
  var cart = null;
  var busy = false;
  var previousFocus = null;

  function money(cents) {
    return '$' + (Number(cents || 0) / 100).toFixed(2);
  }

  function properties(item) {
    return item.properties || {};
  }

  var bySizeProductIds = {
    '8107666636899': true,
    '8123821391971': true
  };
  var bySizeProductHandles = {
    'dtf-transfers': true,
    'uv-dtf-perma-stickers': true
  };
  var bySizeTierSchedule = [[15, 20], [50, 30], [100, 40], [250, 50]];

  function isBySizeProduct(item) {
    return !!(bySizeProductIds[String(item.product_id || item.productId || '')] ||
      bySizeProductHandles[String(item.handle || item.product_handle || '')]);
  }

  function baseUnitCents(item) {
    var base = Number(properties(item)['_Fineyst base unit price']);
    if (!isFinite(base) || base <= 0) return null;
    var cents = Math.round(base * 100);
    return Number.isSafeInteger(cents) && cents > 0 ? cents : null;
  }

  function isEligibleBySizeLine(item) {
    var quantity = Number(item.quantity);
    return isBySizeProduct(item) &&
      !!String(properties(item).Size || '').trim() &&
      baseUnitCents(item) !== null &&
      Number.isSafeInteger(quantity) && quantity > 0;
  }

  function bySizeDiscountPercent(quantity) {
    var discount = 0;
    bySizeTierSchedule.forEach(function (tier) {
      if (quantity >= tier[0]) discount = tier[1];
    });
    return discount;
  }

  function discountedUnitCents(baseCents, percent) {
    return Math.floor((baseCents * (100 - percent) + 99) / 100);
  }

  function safeArtworkUrl(value) {
    var url = String(value || '');
    return /^https?:\/\//i.test(url) ? url : '';
  }

  function artworkPropertyKeys(itemProperties) {
    return Object.keys(itemProperties).filter(function (key) {
      return key === '_Artwork' ||
        /^_Artwork \d+$/.test(key) ||
        key === '_Fineyst artwork URL' ||
        /^_Fineyst artwork URL \d+$/.test(key) ||
        key === 'Artwork' ||
        /^Artwork \d+$/.test(key);
    });
  }

  function previewPropertyKeys(itemProperties) {
    return Object.keys(itemProperties).filter(function (key) {
      return key === '_Preview' || /^_Preview \d+$/.test(key) ||
        key === 'Preview' || /^Preview \d+$/.test(key);
    });
  }

  function propertyUrls(itemProperties, keys, orderPattern) {
    keys.sort(function (a, b) {
      function order(key) {
        var match = key.match(orderPattern);
        return match ? Number(match[1]) : 1;
      }
      return order(a) - order(b);
    });
    return keys.map(function (key) { return safeArtworkUrl(itemProperties[key]); }).filter(Boolean);
  }

  function artworkUrlsFor(itemProperties) {
    var keys = artworkPropertyKeys(itemProperties);
    if (!keys.length) keys = previewPropertyKeys(itemProperties);
    return propertyUrls(itemProperties, keys, /(?:_Artwork |_Fineyst artwork URL |Artwork |_Preview |Preview )(\d+)$/);
  }

  function previewUrlsFor(itemProperties, artworkUrls) {
    var keys = previewPropertyKeys(itemProperties);
    return keys.length
      ? propertyUrls(itemProperties, keys, /(?:_Preview |Preview )(\d+)$/)
      : artworkUrls;
  }

  function scheduleFor(item) {
    var raw = properties(item)['_Fineyst tier schedule'];
    if (!raw) return [];
    var schedule;
    try {
      schedule = JSON.parse(raw);
    } catch (error) {
      throw new Error('This cart item has invalid discount data. Remove it and add it again.');
    }
    if (!Array.isArray(schedule) || schedule.some(function (tier) {
      return !Array.isArray(tier) || tier.length < 2 || !isFinite(Number(tier[0])) || !isFinite(Number(tier[1]));
    })) {
      throw new Error('This cart item has invalid discount data. Remove it and add it again.');
    }
    return schedule;
  }

  function customUnitCents(item) {
    var p = properties(item);
    var baseCents = baseUnitCents(item);
    if (isBySizeProduct(item)) {
      if (isEligibleBySizeLine(item)) {
        return discountedUnitCents(baseCents, bySizeDiscountPercent(Number(item.quantity)));
      }
      var bySizeFixed = parseFloat(p['_Fineyst unit price']);
      return isFinite(bySizeFixed) && bySizeFixed > 0 ? Math.round(bySizeFixed * 100) : null;
    }

    var base = parseFloat(p['_Fineyst base unit price']);
    if (isFinite(base) && base > 0) {
      var quantity = Number(item.quantity) || 0;
      var discount = 0;
      scheduleFor(item).forEach(function (tier) {
        if (quantity >= Number(tier[0])) discount = Number(tier[1]);
      });
      return Math.ceil(Number((base * (1 - discount / 100) * 100).toFixed(6)));
    }

    var fixed = parseFloat(p['_Fineyst unit price']);
    return isFinite(fixed) && fixed > 0 ? Math.round(fixed * 100) : null;
  }

  function lineTotalCents(item) {
    var custom = customUnitCents(item);
    return (custom === null ? Number(item.final_line_price || 0) : custom * Number(item.quantity || 0));
  }

  function totalCents(currentCart) {
    var total = Number(currentCart.total_price || 0);
    currentCart.items.forEach(function (item) {
      var custom = customUnitCents(item);
      if (custom !== null) total += custom * Number(item.quantity || 0) - Number(item.final_line_price || 0);
    });
    return total;
  }

  function updateHeaderCount(count) {
    document.querySelectorAll('.cart-icon-link').forEach(function (link) {
      var badge = link.querySelector('.cart-count-badge');
      if (count > 0) {
        if (!badge) {
          badge = document.createElement('span');
          badge.className = 'cart-count-badge';
          link.appendChild(badge);
        }
        badge.textContent = count > 99 ? '99+' : String(count);
        badge.setAttribute('aria-label', count + ' items in cart');
      } else if (badge) {
        badge.remove();
      }
    });
  }

  function showStatus(message, isError) {
    status.textContent = message || '';
    status.hidden = !message;
    status.classList.toggle('is-error', !!isError);
  }

  function appendProperty(container, label, value) {
    if (!value) return;
    var p = document.createElement('p');
    p.className = 'fineyst-cart-drawer__property';
    p.textContent = label + ': ' + value;
    container.appendChild(p);
  }

  function createItem(item) {
    var p = properties(item);
    var artworkUrls = artworkUrlsFor(p);
    var previews = p['_Fineyst print id'] ? previewUrlsFor(p, artworkUrls) : artworkUrls;
    var custom = customUnitCents(item);
    var unit = custom === null ? Number(item.final_price || item.price || 0) : custom;
    var lineTotal = lineTotalCents(item);
    var base = parseFloat(p['_Fineyst base unit price']);
    var original = isFinite(base) && base > 0 ? Math.round(base * 100) : Number(item.original_price || 0);

    var article = document.createElement('article');
    article.className = 'fineyst-cart-drawer__item';
    article.setAttribute('data-cart-drawer-key', item.key);

    var image = document.createElement('img');
    image.className = 'fineyst-cart-drawer__image';
    image.alt = artworkUrls.length ? 'Uploaded artwork preview' : '';
    image.loading = 'lazy';
    var imageUrl = safeArtworkUrl(item.image) || previews[0] || '';
    if (imageUrl) image.src = imageUrl;
    article.appendChild(image);

    var details = document.createElement('div');
    var title = document.createElement(item.url ? 'a' : 'p');
    title.className = 'fineyst-cart-drawer__item-title';
    title.textContent = item.product_title || 'Product';
    if (item.url) title.href = item.url;
    details.appendChild(title);

    if (item.variant_title && item.variant_title !== 'Default Title') {
      var variant = document.createElement('p');
      variant.className = 'fineyst-cart-drawer__variant';
      variant.textContent = item.variant_title;
      details.appendChild(variant);
    }

    ['Size', 'Film', 'Sheet Length', 'Width', 'Height', 'Custom dimensions', 'Pre-cut Transfers'].forEach(function (key) {
      if (key === 'Sheet Length' && isBySizeProduct(item)) return;
      appendProperty(details, key, p[key]);
    });
    appendProperty(details, 'Images', p.Images || p['_Fineyst image count']);
    artworkUrls.forEach(function (url, index) {
      var preview = document.createElement('a');
      preview.className = 'fineyst-cart-drawer__artwork-link';
      preview.href = url;
      preview.target = '_blank';
      preview.rel = 'noopener';
      preview.setAttribute('aria-label', 'Open uploaded artwork preview ' + (index + 1));
      var previewImage = document.createElement('img');
      previewImage.className = 'fineyst-cart-drawer__artwork-preview';
      previewImage.src = previews[index] || url;
      previewImage.alt = 'Uploaded artwork preview';
      previewImage.loading = 'lazy';
      preview.appendChild(previewImage);
      details.appendChild(preview);
    });

    var unitLabel = document.createElement('p');
    unitLabel.className = 'fineyst-cart-drawer__unit';
    unitLabel.textContent = money(unit) + ' each';
    details.appendChild(unitLabel);

    var quantity = document.createElement('div');
    quantity.className = 'fineyst-cart-drawer__quantity';
    var minus = document.createElement('button');
    minus.type = 'button';
    minus.textContent = '\u2212';
    minus.setAttribute('data-cart-drawer-action', 'decrease');
    minus.setAttribute('aria-label', 'Decrease quantity');
    var count = document.createElement('span');
    count.textContent = String(item.quantity);
    var plus = document.createElement('button');
    plus.type = 'button';
    plus.textContent = '+';
    plus.setAttribute('data-cart-drawer-action', 'increase');
    plus.setAttribute('aria-label', 'Increase quantity');
    quantity.appendChild(minus);
    quantity.appendChild(count);
    quantity.appendChild(plus);
    details.appendChild(quantity);

    var remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'fineyst-cart-drawer__remove';
    remove.textContent = 'Remove';
    remove.setAttribute('data-cart-drawer-action', 'remove');
    details.appendChild(remove);
    article.appendChild(details);

    var price = document.createElement('div');
    price.className = 'fineyst-cart-drawer__price';
    if (original > unit) {
      var was = document.createElement('s');
      was.textContent = money(original * Number(item.quantity || 0));
      price.appendChild(was);
    }
    price.appendChild(document.createTextNode(money(lineTotal)));
    article.appendChild(price);
    return article;
  }

  function render(currentCart) {
    cart = currentCart;
    list.replaceChildren();
    currentCart.items.forEach(function (item) {
      list.appendChild(createItem(item));
    });
    empty.hidden = currentCart.items.length > 0;
    footer.hidden = currentCart.items.length === 0;
    subtotal.textContent = money(totalCents(currentCart));
    updateHeaderCount(Number(currentCart.item_count || 0));
  }

  function readJsonResponse(response, fallback) {
    return response.json().catch(function () { return {}; }).then(function (data) {
      if (!response.ok) {
        throw new Error(data.description || data.message || fallback);
      }
      return data;
    });
  }

  function fetchCart() {
    return fetch(cartUrl('cart.js'), { headers: { Accept: 'application/json' }, cache: 'no-store' })
      .then(function (response) { return readJsonResponse(response, 'Could not load your cart.'); });
  }

  function cartUrl(path) {
    var root = window.Shopify && window.Shopify.routes && window.Shopify.routes.root;
    if (typeof root !== 'string' || !root) root = '/';
    if (root.charAt(root.length - 1) !== '/') root += '/';
    return root + String(path || '').replace(/^\/+/, '');
  }

  function isPublicArtworkProperty(key) {
    return /^(Artwork|Preview)( \d+)?$/.test(key);
  }

  function needsArtworkPropertyNormalization(itemProperties) {
    return Object.keys(itemProperties).some(isPublicArtworkProperty);
  }

  function makeArtworkPropertiesPrivate(itemProperties) {
    var next = Object.assign({}, itemProperties);
    var changed = false;

    Object.keys(itemProperties).forEach(function (key) {
      var match = key.match(/^(Artwork|Preview)( \d+)?$/);
      if (!match) return;

      var privateKey = '_' + match[1] + (match[2] || '');
      if (Object.prototype.hasOwnProperty.call(next, privateKey)) {
        if (next[privateKey] === itemProperties[key]) {
          delete next[key];
          changed = true;
          return;
        }
        var suffix = 2;
        var baseKey = '_' + match[1];
        while (Object.prototype.hasOwnProperty.call(next, baseKey + ' ' + suffix)) suffix += 1;
        privateKey = baseKey + ' ' + suffix;
      }

      next[privateKey] = itemProperties[key];
      delete next[key];
      changed = true;
    });

    return { properties: next, changed: changed };
  }

  function sameProperties(left, right) {
    var leftKeys = Object.keys(left).sort();
    var rightKeys = Object.keys(right).sort();
    return leftKeys.length === rightKeys.length && leftKeys.every(function (key, index) {
      return key === rightKeys[index] && left[key] === right[key];
    });
  }

  function sellingPlanId(item) {
    var allocation = item.selling_plan_allocation;
    var plan = allocation && allocation.selling_plan;
    return plan && plan.id != null ? String(plan.id) : String(item.selling_plan_id || '');
  }

  function sameVariantAndPlan(left, right) {
    var leftVariant = left.variant_id || left.id || left.variantId;
    var rightVariant = right.variant_id || right.id || right.variantId;
    return String(leftVariant || '') === String(rightVariant || '') &&
      sellingPlanId(left) === sellingPlanId(right);
  }

  function migrationMarkerKey(itemProperties, currentCart) {
    var base = '_Fineyst artwork migration id';
    var key = base;
    var suffix = 2;
    function keyIsUsed(candidate) {
      return Object.prototype.hasOwnProperty.call(itemProperties, candidate) ||
        currentCart.items.some(function (item) {
          return Object.prototype.hasOwnProperty.call(properties(item), candidate);
        });
    }
    while (keyIsUsed(key)) {
      key = base + ' ' + suffix;
      suffix += 1;
    }
    return key;
  }

  function legacyArtworkLineCount(items) {
    return items.filter(function (item) {
      return needsArtworkPropertyNormalization(properties(item));
    }).length;
  }

  function cartQuantity(items) {
    return items.reduce(function (total, item) {
      return total + (Number(item.quantity) || 0);
    }, 0);
  }

  function sameCartLineData(left, right) {
    return sameVariantAndPlan(left, right) &&
      Number(left.quantity) === Number(right.quantity) &&
      ['price', 'original_price', 'final_price', 'line_price', 'original_line_price', 'final_line_price']
        .every(function (key) { return left[key] === right[key]; });
  }

  function sameCartTotals(left, right) {
    return ['total_price', 'original_total_price', 'items_subtotal_price', 'total_discount']
      .every(function (key) { return left[key] === right[key]; });
  }

  function updateCartLineProperties(item, itemProperties) {
    if (!item.key) {
      return Promise.reject(new Error('Could not safely identify a cart item to update. Refresh the cart and try again.'));
    }

    var payload = {
      id: item.key,
      quantity: Number(item.quantity),
      properties: itemProperties
    };
    var planId = sellingPlanId(item);
    if (planId) payload.selling_plan = planId;

    return fetch(cartUrl('cart/change.js'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (response) {
      return readJsonResponse(response, 'Could not safely update artwork properties in your cart.');
    });
  }

  function normalizeCartArtworkProperties() {
    return fetchCart().then(function (currentCart) {
      var expectedLineCount = currentCart.items.length;
      var expectedQuantity = cartQuantity(currentCart.items);

      function updateNextLine() {
        var target = currentCart.items.find(function (item) {
          return needsArtworkPropertyNormalization(properties(item));
        });
        if (!target) return Promise.resolve(currentCart);

        var targetProperties = properties(target);
        var normalized = makeArtworkPropertiesPrivate(targetProperties);
        if (!normalized.changed) return Promise.resolve(currentCart);
        var updatedProperties = normalized.properties;
        var willMerge = currentCart.items.some(function (item) {
          return item.key !== target.key &&
            sameVariantAndPlan(target, item) &&
            sameProperties(updatedProperties, properties(item));
        });

        if (willMerge) {
          updatedProperties[migrationMarkerKey(updatedProperties, currentCart)] =
            Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
        }

        var remainingBefore = legacyArtworkLineCount(currentCart.items);
        return updateCartLineProperties(target, updatedProperties)
          .then(fetchCart)
          .then(function (freshCart) {
            if (freshCart.items.length !== expectedLineCount ||
                cartQuantity(freshCart.items) !== expectedQuantity ||
                !sameCartTotals(currentCart, freshCart)) {
              throw new Error('Your cart changed while artwork links were being secured. Refresh the cart before checking out.');
            }

            var remainingAfter = legacyArtworkLineCount(freshCart.items);
            if (remainingAfter >= remainingBefore) {
              throw new Error('Shopify did not update the artwork properties. Your checkout was stopped to protect the cart.');
            }

            var updatedLineExists = freshCart.items.some(function (item) {
              return sameCartLineData(target, item) &&
                sameProperties(properties(item), updatedProperties);
            });
            var otherLinesPreserved = currentCart.items.every(function (item) {
              if (item.key === target.key) return true;
              return freshCart.items.some(function (freshItem) {
                return freshItem.key === item.key &&
                  sameCartLineData(item, freshItem) &&
                  sameProperties(properties(item), properties(freshItem));
              });
            });
            if (!updatedLineExists || !otherLinesPreserved) {
              throw new Error('Could not verify the updated artwork properties. Your checkout was stopped to protect the cart.');
            }

            currentCart = freshCart;
            cart = freshCart;
            if (drawer.classList.contains('is-open')) render(freshCart);
            return updateNextLine();
          });
      }

      return updateNextLine().catch(function (error) {
        return fetchCart().then(function (freshCart) {
          currentCart = freshCart;
          cart = freshCart;
          if (drawer.classList.contains('is-open')) render(freshCart);
          throw error;
        }, function (refreshError) {
          throw new Error(error.message + ' Cart refresh also failed: ' + refreshError.message);
        });
      });
    });
  }

  function checkoutCart() {
    return normalizeCartArtworkProperties().then(function (currentCart) {
      if (!currentCart.items.length) throw new Error('Your cart is empty.');
      return requestCheckout({ lineItems: prepareCheckout(currentCart.items) });
    });
  }

  function requestCheckout(payload) {
    if (typeof AbortController === 'undefined') {
      return Promise.reject(new Error('Checkout is not supported by this browser. Please update your browser and try again.'));
    }

    var controller = new AbortController();
    var timeout = window.setTimeout(function () { controller.abort(); }, 45000);
    return fetch('/apps/gang-sheet-builder/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal
    })
      .then(function (response) { return readJsonResponse(response, 'Could not start checkout.'); })
      .then(function (data) {
        if (data.ok === false || !data.invoiceUrl) {
          throw new Error(data.message || 'Could not start checkout.');
        }
        return data.invoiceUrl;
      })
      .catch(function (error) {
        if (error.name === 'AbortError') {
          throw new Error('Checkout timed out. If a checkout was already created, do not submit again; refresh and check your cart.');
        }
        throw error;
      })
      .finally(function () { window.clearTimeout(timeout); });
  }

  function openDrawer(currentCart) {
    if (!drawer.classList.contains('is-open')) previousFocus = document.activeElement;
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    document.body.classList.add('fineyst-cart-open');
    if (currentCart) render(currentCart);
    panel.focus();
    if (!currentCart) {
      fetchCart().then(render).catch(function (error) {
        showStatus(error.message, true);
      });
    }
  }

  function closeDrawer() {
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('fineyst-cart-open');
    if (previousFocus && document.contains(previousFocus)) previousFocus.focus();
  }

  // Sheets from the gang sheet upload pages carry this pricing key. Sheets from the builder app do not.
  function gangUploadProblem(p, quantity) {
    if (!/\|gang-sheet$/.test(p['_Fineyst pricing key'] || '')) return '';
    var hasArtwork = artworkPropertyKeys(p).some(function (key) {
      try { return new URL(p[key]).protocol === 'https:'; }
      catch (error) { return false; }
    });
    return hasArtwork && Number.isSafeInteger(quantity) && quantity > 0 && Number(p['_Fineyst unit price']) > 0
      ? '' : 'A gang sheet is missing its artwork or has an invalid quantity. Remove it and upload your sheet again.';
  }

  function itemProperties(item) {
    var p = properties(item);
    var custom = customUnitCents(item);
    var qty = Number(item.quantity || 0);
    var dtfTransfer = p['_Fineyst print id'] || isBySizeProduct(item);
    var gangProblem = gangUploadProblem(p, qty);
    if (gangProblem) throw new Error(gangProblem);
    if (dtfTransfer) {
      var dims = String(p.Size || '').match(/^([\d.]+)"?\s*[x×]\s*([\d.]+)"?$/i);
      if (!dims || !dims.slice(1).every(function (v) {
        var n = Number(v);
        return n >= 0.25 && n <= 22 && +n.toFixed(2) === n;
      }) || !Number.isSafeInteger(qty) || qty < 1 || !baseUnitCents(item) ||
          !(custom > 0) || !Number.isSafeInteger(custom * qty) ||
          !artworkPropertyKeys(p).some(function (key) {
            try { return new URL(p[key]).protocol === 'https:'; }
            catch (error) { return false; }
          })) {
        throw new Error((/uv/i.test(p.Film || item.handle || item.product_title || '') ? 'A UV DTF sticker' : 'A DTF transfer') + ' is missing artwork or valid pricing. Remove it and upload your design again.');
      }
    }
    var artworkUrls = artworkUrlsFor(p);
    var variantTitle = item.variant_title && item.variant_title !== 'Default Title' ? ' - ' + item.variant_title : '';
    var productTitle = p['_Fineyst product title'] || item.productTitle ||
      ((item.product_title || 'Product') + variantTitle);
    var line = {
      quantity: qty,
      productTitle: productTitle,
      unitPrice: custom === null
        ? Number(item.final_price || item.price || 0) / 100
        : custom / 100
    };

    if (custom === null) {
      var variantId = String(item.variantId || item.variant_id || '');
      line.variantId = variantId.indexOf('gid://') === 0
        ? variantId
        : 'gid://shopify/ProductVariant/' + variantId;
    }

    if (p.Size) line.size = p.Size;
    if (p['Pre-cut Transfers']) line.preCut = p['Pre-cut Transfers'];
    if (p['_Fineyst design notes']) line.designNotes = p['_Fineyst design notes'];
    if (p['_Fineyst print id']) line.printId = p['_Fineyst print id'];
    if (!dtfTransfer && (p['Sheet Length'] || p['_Fineyst sheet ft'])) {
      line.sheetFt = p['_Fineyst sheet ft'] || p['Sheet Length'];
    }
    if (p.Film || p['_Fineyst film']) line.film = p['_Fineyst film'] || p.Film;
    if (p['_Fineyst image count']) line.imageCount = Number(p['_Fineyst image count']) || artworkUrls.length;
    if (artworkUrls.length) {
      line.artworkUrl = artworkUrls[0];
      line.artworkUrls = artworkUrls;
    }
    var previewUrls = previewUrlsFor(p, artworkUrls);
    if (previewUrls.length) {
      line.previewUrl = previewUrls[0];
      line.previewUrls = previewUrls;
    }
    return line;
  }

  function prepareCheckout(payload) {
    var items = Array.isArray(payload) ? payload : payload && payload.lineItems;
    if (!Array.isArray(items)) throw new Error('Could not read the cart items.');
    return items.map(itemProperties);
  }

  function addItems(items) {
    if (!items.length) return Promise.reject(new Error('Please select at least one item.'));
    var problem = '';
    items.forEach(function (item) {
      if (!Number.isSafeInteger(item.quantity) || item.quantity < 1) problem = 'Enter a whole number of 1 or more for the quantity.';
      problem = problem || gangUploadProblem(item.properties || {}, item.quantity);
    });
    if (problem) return Promise.reject(new Error(problem));
    return fetch(cartUrl('cart/add.js'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ items: items })
    })
      .then(function (response) { return readJsonResponse(response, 'Could not add these items to your cart.'); })
      .then(fetchCart)
      .then(function (currentCart) {
        showStatus('Added to your cart.', false);
        openDrawer(currentCart);
        return currentCart;
      });
  }

  function changeItem(key, quantity) {
    if (busy) return;
    busy = true;
    drawer.classList.add('is-busy');
    drawer.querySelectorAll('button').forEach(function (button) { button.disabled = true; });
    fetch(cartUrl('cart/change.js'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ id: key, quantity: quantity })
    })
      .then(function (response) { return readJsonResponse(response, 'Could not update your cart.'); })
      .then(function (currentCart) {
        showStatus('', false);
        render(currentCart);
      })
      .catch(function (error) { showStatus(error.message, true); })
      .finally(function () {
        busy = false;
        drawer.classList.remove('is-busy');
        drawer.querySelectorAll('button').forEach(function (button) { button.disabled = false; });
      });
  }

  function checkout() {
    if (busy) return;
    busy = true;
    checkoutButton.disabled = true;
    checkoutButton.textContent = 'Preparing checkout\u2026';
    showStatus('', false);
    checkoutCart()
      .then(function (invoiceUrl) {
        window.location.href = invoiceUrl;
      })
      .catch(function (error) { showStatus(error.message, true); })
      .finally(function () {
        busy = false;
        checkoutButton.disabled = false;
        checkoutButton.textContent = 'Checkout';
      });
  }

  function refreshCartPagePricing() {
    if (!document.querySelector('[data-cart-root]')) return Promise.resolve();
    return fetchCart().then(function (currentCart) {
      var adjustedTotal = Number(currentCart.total_price || 0);
      currentCart.items.forEach(function (item) {
        var custom = customUnitCents(item);
        var row = Array.prototype.find.call(
          document.querySelectorAll('[data-cart-item][data-key]'),
          function (candidate) { return candidate.dataset.key === item.key; }
        );
        if (custom === null) return;
        var lineTotal = custom * Number(item.quantity || 0);
        adjustedTotal += lineTotal - Number(item.final_line_price || 0);
        if (!row) return;
        var unit = row.querySelector('[data-cart-item-unit]');
        var price = row.querySelector('[data-cart-item-price]');
        var was = row.querySelector('[data-cart-item-was]');
        if (unit) unit.textContent = money(custom) + ' each';
        if (price) price.textContent = money(lineTotal);
        if (was) {
          var base = parseFloat(properties(item)['_Fineyst base unit price']);
          was.textContent = base > custom / 100 ? money(Math.round(base * 100) * Number(item.quantity || 0)) : '';
          was.hidden = !was.textContent;
        }
      });
      var subtotalEl = document.querySelector('[data-cart-subtotal]');
      var checkoutPrice = document.querySelector('[data-cart-checkout-price]');
      if (subtotalEl) subtotalEl.textContent = money(adjustedTotal);
      if (checkoutPrice) checkoutPrice.textContent = money(adjustedTotal);
      updateHeaderCount(Number(currentCart.item_count || 0));
    }).catch(function (error) {
      var alert = document.querySelector('[data-cart-alert]');
      if (alert) {
        alert.textContent = error.message;
        alert.hidden = false;
      }
    });
  }

  drawer.addEventListener('click', function (event) {
    var closeButton = event.target.closest('[data-cart-drawer-close]');
    if (closeButton) {
      closeDrawer();
      return;
    }
    var action = event.target.closest('[data-cart-drawer-action]');
    if (action) {
      var row = action.closest('[data-cart-drawer-key]');
      if (!row || !cart) return;
      var item = cart.items.find(function (candidate) { return candidate.key === row.dataset.cartDrawerKey; });
      if (!item) return;
      var quantity = Number(item.quantity) || 0;
      var kind = action.dataset.cartDrawerAction;
      changeItem(item.key, kind === 'remove' ? 0 : Math.max(1, quantity + (kind === 'increase' ? 1 : -1)));
      return;
    }
    if (event.target.closest('[data-cart-drawer-checkout]')) {
      checkout();
    }
  });

  document.addEventListener('click', function (event) {
    var link = event.target.closest && event.target.closest('.cart-icon-link');
    if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    showStatus('', false);
    openDrawer();
  });

  document.addEventListener('keydown', function (event) {
    if (!drawer.classList.contains('is-open')) return;
    if (event.key === 'Escape') {
      closeDrawer();
      return;
    }
    if (event.key !== 'Tab') return;
    var focusable = panel.querySelectorAll('a[href], button:not([disabled]), [tabindex="0"]');
    if (!focusable.length) {
      event.preventDefault();
      panel.focus();
      return;
    }
    var first = focusable[0];
    var last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  document.addEventListener('cart:updated', function () {
    fetchCart().then(function (currentCart) {
      if (drawer.classList.contains('is-open')) render(currentCart);
      else updateHeaderCount(Number(currentCart.item_count || 0));
    }).catch(function (error) {
      if (drawer.classList.contains('is-open')) showStatus(error.message, true);
      else console.error('Could not refresh the cart count.', error);
    });
  });

  if (document.querySelector('[data-cart-root]')) refreshCartPagePricing();

  window.FineystCartDrawer = {
    addItems: addItems,
    open: openDrawer,
    showError: function (message) {
      showStatus(message, true);
      openDrawer();
    },
    cartUrl: cartUrl,
    prepareCheckout: prepareCheckout,
    normalizeCartArtworkProperties: normalizeCartArtworkProperties,
    checkoutCart: checkoutCart,
    requestCheckout: requestCheckout,
    refreshCartPagePricing: refreshCartPagePricing
  };
})();

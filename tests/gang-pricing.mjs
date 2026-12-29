// Run from the theme root with node tests/gang-pricing.mjs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = path => readFileSync(path, 'utf8');
const book = JSON.parse(read('assets/gang-rates.json'));
const document = {
  currentScript: { dataset: { gangRatesUrl: '/rates' } },
  querySelector: () => document
};
const context = vm.createContext({
  document, window: {}, URL,
  fetch: async () => ({ ok: true, json: async () => book })
});
vm.runInContext(read('assets/gang-sheet-pricing.js'), context);
const api = context.window.FineystGangPricing;
await api.load('/rates');

// Exercise the actual drawer and checkout functions without opening a browser or posting orders.
const drawer = read('assets/cart-drawer.js');
vm.runInContext(drawer.slice(0, drawer.indexOf("  drawer.addEventListener('click'")) +
  'window.cartTest = {customUnitCents, totalCents, prepareCheckout};})();', context);
const { customUnitCents, totalCents, prepareCheckout } = context.window.cartTest;
const sheet = (handle, length, film, quantity) => ({
  handle, quantity, variant_id: 123,
  properties: {
    '_Fineyst length in': String(length), '_Fineyst film': film,
    '_Fineyst unit price': '0.01', '_Fineyst base unit price': '0.01',
    '_Fineyst tier schedule': '[[1,90]]', _Artwork: 'https://example.com/art.png'
  }
});

let configurations = 0, gated = 0;
for (const [handle, films] of Object.entries(book.pricesCents)) {
  for (const [film, prices] of Object.entries(films)) {
    for (const [key, cents] of Object.entries(prices)) {
      const length = Number(key);
      configurations++;
      const pending = length === 600;
      assert.equal(api.isEnabled(book, handle, length, film), !pending);
      if (pending) gated++;
      for (const qty of [1, 2, 15, 50, 250]) {
        const quote = api.quote(book, handle, length, qty, film);
        assert.equal(quote.totalCents, cents * qty);
        assert.equal(quote.sheetFt, length / 12);
        const row = sheet(handle, length, film, qty);
        if (pending) {
          assert.throws(() => prepareCheckout([row]));
          continue;
        }
        assert.equal(totalCents({ items: [row] }), cents * qty);
        const [line] = prepareCheckout([row]);
        assert.equal(line.gangHandle, handle);
        assert.equal(line.gangVariantId, '123');
        assert.equal(line.unitPrice, cents / 100);
        assert.equal(line.sheetFt, length / 12);
        assert.equal(line.film, film);
        assert.equal(line.artworkUrl, row.properties._Artwork);
      }
    }
  }
}
assert.equal(configurations, 113);
assert.equal(gated, 5);
assert.deepEqual(book.pricesCents['uv-dtf-gang-sheet-builder'], book.pricesCents['uv-dtf-gang-sheet-upload']);
for (const handle of ['uv-dtf-gang-sheet-builder', 'uv-dtf-gang-sheet-upload']) {
  const quote = api.quote(book, handle, 6);
  const params = new URL(api.selectionUrl('/builder', 'https://example.com', {handle, quote})).searchParams;
  assert.equal(params.get('ft'), '0.5');
  assert.equal(params.get('lengthIn'), '6');
  assert.equal(params.get('price'), '10.99');
  const [line] = prepareCheckout([sheet(handle, 6, 'standard', 2)]);
  assert.equal(line.sheetFt, 0.5);
  assert.equal(line.lengthIn, 6);
  assert.equal(line.unitPrice, 10.99);
}
const uv = 'uv-dtf-gang-sheet-upload';
const dtf = 'premium-dtf-gang-sheets';
assert.equal(api.quote(book, dtf, 12, 1, 'RGB + CMYK').unitCents, 1699);
assert.equal(api.quote(book, uv, 12, 2).totalCents, 3798);
assert.throws(() => api.quote(book, uv, 84));
assert.throws(() => api.quote(book, uv, 12, 1, 'glitter'));
assert.throws(() => api.quote(book, dtf, 600));
for (const q of [0, -1, 1.5, Number.MAX_SAFE_INTEGER]) assert.throws(() => api.quote(book, dtf, 12, q));

const items = [sheet(uv, 12, 'standard', 2), sheet(dtf, 12, 'glitter', 15)];
for (const handle of ['dtf-transfers', 'uv-dtf-perma-stickers']) {
  for (const [quantity, expected] of [[8, 109], [7, 109], [15, 88], [50, 77], [100, 66], [250, 55]]) {
    const row = { handle, quantity, properties: {
      Size: '3 x 4', '_Fineyst base unit price': '1.09', '_Fineyst sheet ft': '1'
    }};
    items.push(row);
    assert.equal(customUnitCents(row), expected);
  }
}
const lines = prepareCheckout(items);
assert.equal(lines.length, items.length);
assert.equal(lines[2].sheetFt, '1');
assert.equal(lines[2].unitPrice, 1.09);
assert.equal(lines[3].unitPrice, 1.09);
const before = totalCents({ items });
items.shift();
assert.equal(totalCents({ items }), before - 3798);
assert.equal(customUnitCents({ handle: 'blank-shirt', quantity: 250 }), null);
console.log('PASS: 113 configurations × 5 quantities, 5 gated, mixed cart, artwork and checkout payload');

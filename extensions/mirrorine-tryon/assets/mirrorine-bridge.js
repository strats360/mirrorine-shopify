/* Mirrorine bridge for Shopify themes. No dependencies; loaded by snippets/mirrorine-loader.liquid.
 * 1. Keeps the widget's colour and size in step with the theme's variant picker
 *    (form changes, common theme variant events, ?variant= in the URL) via Mirrorine.setVariant.
 * 2. On mirrorine:add-to-cart, adds the variant that matches the colour and size to the cart with
 *    /cart/add.js and refreshes the theme's cart (Dawn cart drawer or notification, Horizon cart events),
 *    else goes to the cart page. Any failure is quiet: the store page stays as it is. */
(function () {
  if (window.__mirrorineBridge) return;
  window.__mirrorineBridge = true;

  var el = document.querySelector('script[data-mirrorine-product]');
  if (!el) return;
  var data;
  try { data = JSON.parse(el.textContent); } catch (e) { return; }
  var pid = String(data.id);
  var variants = data.variants || [];
  var ci = data.colorIndex, si = data.sizeIndex;
  var current = String(data.variant || '');
  var root = (window.Shopify && Shopify.routes && Shopify.routes.root) || '/';

  function norm(v) { return v == null ? '' : String(v).trim().toLowerCase(); }
  function byId(id) {
    for (var i = 0; i < variants.length; i++) if (String(variants[i].id) === String(id)) return variants[i];
    return null;
  }
  function optionsOf(v) {
    var o = {};
    if (ci >= 0) o.color = v.options[ci];
    if (si >= 0) o.size = v.options[si];
    return o;
  }

  /* ---------- Theme -> widget ---------- */

  function push(id) {
    var v = byId(id);
    if (!v) return;
    current = String(v.id);
    var m = window.Mirrorine;
    if (m && m.setVariant) { try { m.setVariant(optionsOf(v)); } catch (e) { /* ignore */ } }
  }
  function formVariant() {
    var inputs = document.querySelectorAll('form[action*="/cart/add"] [name="id"]');
    for (var i = 0; i < inputs.length; i++) if (byId(inputs[i].value)) return inputs[i].value;
    return null;
  }
  function urlVariant() {
    try { return new URL(location.href).searchParams.get('variant'); } catch (e) { return null; }
  }
  function check(id) {
    id = id || formVariant() || urlVariant();
    if (id && String(id) !== current) push(id);
  }
  // Themes often update the hidden variant input after the change event (some after fetching HTML).
  function checkSoon() { [0, 250, 800].forEach(function (ms) { setTimeout(function () { check(); }, ms); }); }

  document.addEventListener('change', checkSoon, true);

  var EVENTS = ['variant:change', 'variant:changed', 'variant:update', 'variantChange', 'on:variant:change', 'theme:variant:change', 'product:variant-change'];
  EVENTS.forEach(function (name) {
    document.addEventListener(name, function (e) {
      var d = (e && e.detail) || {};
      var v = d.variant || d.resource || d.currentVariant || d;
      var id = v && (v.id || d.variantId);
      if (id && byId(id)) check(String(id)); else checkSoon();
    }, true);
  });

  ['pushState', 'replaceState'].forEach(function (fn) {
    var orig = history[fn];
    if (typeof orig !== 'function') return;
    history[fn] = function () {
      var r = orig.apply(this, arguments);
      try { var id = urlVariant(); if (id && byId(id)) check(id); } catch (e) { /* ignore */ }
      return r;
    };
  });
  window.addEventListener('popstate', function () { check(urlVariant()); });

  // The loader may start after the theme changed the variant: send the current one when it is ready.
  document.addEventListener('mirrorine:ready', function () { var id = formVariant() || urlVariant() || current; current = ''; push(id); });

  /* ---------- Widget -> cart ---------- */

  function match(color, size) {
    var cur = byId(current);
    var best = null, bestScore = -1;
    for (var i = 0; i < variants.length; i++) {
      var v = variants[i];
      if (ci >= 0 && color && norm(v.options[ci]) !== norm(color)) continue;
      if (si >= 0 && size && norm(v.options[si]) !== norm(size)) continue;
      var score = v.available ? 4 : 0;
      if (cur) {
        if (String(v.id) === String(cur.id)) score += 2;
        var same = true;
        for (var k = 0; k < v.options.length; k++) if (k !== ci && k !== si && v.options[k] !== cur.options[k]) same = false;
        if (same) score += 1;
      }
      if (score > bestScore) { best = v; bestScore = score; }
    }
    return best;
  }

  function goToCart() { location.href = root + 'cart'; }

  function addToCart(id) {
    var toCart = data.afterAdd === 'cart';
    var ui = document.querySelector('cart-drawer') || document.querySelector('cart-notification');
    var dawn = !toCart && ui && typeof ui.renderContents === 'function' && typeof ui.getSectionsToRender === 'function';
    var horizon = !toCart && !dawn && window.customElements &&
      !!(customElements.get('cart-items-component') || customElements.get('cart-drawer-component') || customElements.get('cart-icon'));

    var body = new FormData();
    body.append('id', id);
    body.append('quantity', '1');
    if (dawn) {
      try {
        body.append('sections', ui.getSectionsToRender().map(function (s) { return s.id; }).join(','));
        body.append('sections_url', location.pathname);
      } catch (e) { dawn = false; }
    }
    return fetch(root + 'cart/add.js', {
      method: 'POST', body: body, credentials: 'same-origin',
      headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' }
    }).then(function (res) {
      if (!res.ok) throw new Error('cart/add ' + res.status);
      return res.json();
    }).then(function (item) {
      if (toCart) return goToCart();
      var handled = false;
      if (dawn) {
        try {
          ui.classList.remove('is-empty');
          ui.renderContents(item);
          handled = true;
        } catch (e) { /* fall through */ }
      }
      /* global publish, PUB_SUB_EVENTS */
      try { if (typeof publish === 'function' && typeof PUB_SUB_EVENTS !== 'undefined' && PUB_SUB_EVENTS.cartUpdate) publish(PUB_SUB_EVENTS.cartUpdate, { source: 'mirrorine', productVariantId: id, cartData: item }); } catch (e) { /* ignore */ }

      return fetch(root + 'cart.js', { credentials: 'same-origin', headers: { Accept: 'application/json' } })
        .then(function (r) { return r.ok ? r.json() : null; })
        .catch(function () { return null; })
        .then(function (cart) {
          var detail = { resource: cart, sourceId: 'mirrorine', data: { source: 'mirrorine', itemCount: cart ? cart.item_count : undefined, productId: pid, variantId: id } };
          // Horizon listens for cart:update; other themes for one of these names. Unknown events do nothing.
          ['cart:update', 'cart:updated', 'cart:refresh', 'cart:change'].forEach(function (name) {
            try { document.dispatchEvent(new CustomEvent(name, { bubbles: true, detail: name === 'cart:update' ? detail : { cart: cart, item: item, source: 'mirrorine' } })); } catch (e) { /* ignore */ }
          });
          if (horizon) handled = true;
          if (!handled) goToCart();
        });
    });
  }

  document.addEventListener('mirrorine:add-to-cart', function (e) {
    var d = (e && e.detail) || {};
    // Another item picked inside the widget: this page only knows its own product's variants.
    if (d.product != null && String(d.product) !== pid) return;
    var v = match(d.color, d.size);
    if (!v) return;
    addToCart(String(v.id)).catch(function (err) { if (window.console) console.warn('Mirrorine:', err && err.message); });
  });
})();

/*
 * Live count of lifetime (Founding Member) memberships still available.
 *
 * Reads promo_config.lifetime_slots_remaining from Supabase, the counter the
 * RevenueCat webhook decrements on each lifetime purchase. Used by index.html
 * and lifetime.html.
 *
 *   data-lifetime-count        receives the number (starts hidden)
 *   data-lifetime-label        reworded to follow the number
 *   data-lifetime="available"  hidden once sold out
 *   data-lifetime="soldout"    shown once sold out (starts hidden)
 *
 * If the count can't be loaded the page keeps its number-free wording: no
 * number is better than a wrong one.
 */
(function () {
  'use strict';
  var script = document.currentScript;
  var base = script && script.getAttribute('data-supabase-url');
  var key = script && script.getAttribute('data-supabase-key');
  if (!base || !key || !window.fetch) return;

  function each(selector, fn) {
    Array.prototype.forEach.call(document.querySelectorAll(selector), fn);
  }

  function show(left) {
    each('[data-lifetime="available"]', function (el) { el.hidden = left === 0; });
    each('[data-lifetime="soldout"]', function (el) { el.hidden = left !== 0; });
    each('[data-lifetime-count]', function (el) { el.textContent = left; el.hidden = false; });
    each('[data-lifetime-label]', function (el) {
      el.textContent = left === 1 ? 'lifetime membership available' : 'lifetime memberships available';
    });
  }

  fetch(base + '/rest/v1/promo_config?key=eq.lifetime_slots_remaining&select=value', {
    headers: { apikey: key },
    cache: 'no-store',
  })
    .then(function (res) { return res.ok ? res.json() : Promise.reject(res.status); })
    .then(function (rows) {
      var left = rows[0] ? rows[0].value : null;
      if (Number.isInteger(left) && left >= 0) show(left);
    })
    .catch(function () {});
})();

// ─────────────────────────────────────────────────────────────────────────────
// STORE CLICK ATTRIBUTION
//
// Carries campaign tags from a landing URL through to the store, so an install
// can be traced back to the click that caused it.
//
// Shared by index.html (tags its download buttons in place) and get.html (tags,
// then redirects). The logic lives here rather than inline in each page because
// the two stores encode attribution differently and getting either subtly wrong
// fails silently — the install simply reports as untracked, with nothing to say
// why. One copy, one place to fix.
//
// Mark a link with data-store="ios" or data-store="android" and it is tagged on
// load. Existing query parameters are preserved: the homepage buttons carry a
// `ppid` (a custom App Store product page) and `pcampaignid`, which are
// deliberate and must survive.
// ─────────────────────────────────────────────────────────────────────────────
(function (global) {
  'use strict';

  var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];

  function incoming() {
    var p = new URLSearchParams(global.location.search);

    var onThisUrl = false;
    for (var i = 0; i < UTM_KEYS.length; i++) {
      if (p.get(UTM_KEYS[i])) { onThisUrl = true; break; }
    }
    if (onThisUrl) return p;

    // Nothing on this URL: fall back to what ryzr-web.js stashed for the
    // session on first landing. A visitor who arrives on /?utm_source=… and
    // clicks a store button two pages later should still reach the store
    // tagged, the same way their store_click is still attributed.
    try {
      if (global.RyzrWeb && typeof global.RyzrWeb.attribution === 'function') {
        var saved = global.RyzrWeb.attribution() || {};
        for (var j = 0; j < UTM_KEYS.length; j++) {
          if (saved[UTM_KEYS[j]]) p.set(UTM_KEYS[j], saved[UTM_KEYS[j]]);
        }
      }
    } catch (e) {
      // No RyzrWeb on this page, or storage unavailable — tag from the URL alone.
    }
    return p;
  }

  // Play carries attribution through the install in one `referrer` parameter.
  // The UTMs must be nested inside it and the whole string URL-encoded —
  // top-level utm_* on a Play URL is dropped without warning.
  function tagAndroid(url, p) {
    var ref = UTM_KEYS
      .filter(function (k) { return p.get(k); })
      .map(function (k) { return k + '=' + encodeURIComponent(p.get(k)); })
      .join('&');
    if (!ref) return url;
    var u = new URL(url);
    // set() encodes the value, which is the nesting Play expects.
    u.searchParams.set('referrer', ref);
    return u.href;
  }

  // The App Store equivalent is a campaign token, reported under App Analytics
  // -> Acquisition -> Campaigns. The provider token agencies use is optional;
  // `ct` alone is attributed. Untagged clicks all collapse into one "Web
  // referrer" bucket. Apple drops a token it dislikes without saying so, so the
  // value is normalised and capped rather than passed through.
  function tagIos(url, p) {
    var ct = (p.get('utm_campaign') || p.get('utm_source') || '')
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '')
      .slice(0, 40);
    if (!ct) return url;
    var u = new URL(url);
    u.searchParams.set('ct', ct);
    return u.href;
  }

  /**
   * Add attribution to one store URL.
   *
   * @param platform "ios" or "android"
   * @param url      the store URL to tag, with its existing parameters
   * @param p        parsed incoming params (defaults to this page's query)
   * @returns the tagged URL, or the original when there is nothing to add
   */
  function tagUrl(platform, url, p) {
    try {
      p = p || incoming();
      return platform === 'android' ? tagAndroid(url, p) : tagIos(url, p);
    } catch (e) {
      // A download link that works untracked beats one that does not work.
      return url;
    }
  }

  /** Tag every a[data-store] on the page. Safe to call more than once. */
  function tagAll(root) {
    var p = incoming();
    var links = (root || global.document).querySelectorAll('a[data-store]');
    for (var i = 0; i < links.length; i++) {
      links[i].href = tagUrl(links[i].getAttribute('data-store'), links[i].href, p);
    }
  }

  global.RyzrStore = { tagUrl: tagUrl, tagAll: tagAll };

  if (global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', function () { tagAll(); });
  } else {
    tagAll();
  }
})(window);

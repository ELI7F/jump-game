/* he-translate engine — injected into xTool Studio renderer(s).
   - Stores the dictionary on window.__heMap and REFRESHES it on every (re)injection
     (so an expanded dictionary applies to already-open windows).
   - Walks the top document AND same-origin iframes (xTool sub-apps live in iframes).
   - Replaces only exact full-string matches (trim + case-insensitive) — never partial.
   The placeholder below is filled by inject.js with the real dictionary. */
(function () {
  var DICT = __DICT__;
  var map = {}, mapN = {};
  for (var k in DICT) {
    if (Object.prototype.hasOwnProperty.call(DICT, k)) {
      var kk = String(k).trim();
      map[kk.toLowerCase()] = DICT[k];
      mapN[kk.replace(/\s+/g, ' ').toLowerCase()] = DICT[k]; // whitespace-normalized (for long tooltips)
    }
  }
  window.__heMap = map; // always refresh to the latest dictionary
  window.__heMapN = mapN;

  var PHRASES = __PHRASES__;
  var phr = [];
  for (var pk in PHRASES) { if (Object.prototype.hasOwnProperty.call(PHRASES, pk)) phr.push([pk, PHRASES[pk]]); }
  phr.sort(function (a, b) { return b[0].length - a[0].length; }); // longest phrase first
  window.__hePhrases = phr;

  function translate(s) {
    if (s == null) return s;
    var str = '' + s, t = str.trim();
    if (!t) return s;
    var m = window.__heMap || {};
    var hit = m[t.toLowerCase()];
    if (hit == null) {
      var mn = window.__heMapN || {};
      hit = mn[t.replace(/\s+/g, ' ').toLowerCase()];
    }
    if (hit != null) return str.replace(t, hit);
    // phrase fallback: swap material terms inside product names / SKUs
    var ph = window.__hePhrases || [];
    var out = t;
    for (var pi = 0; pi < ph.length; pi++) {
      if (out.indexOf(ph[pi][0]) >= 0) out = out.split(ph[pi][0]).join(ph[pi][1]);
    }
    if (out !== t) return str.replace(t, out);
    return s;
  }

  function doText(node) {
    var v = node.nodeValue;
    if (!v) return;
    var nv = translate(v);
    if (nv !== v) node.nodeValue = nv;
  }

  var ATTRS = ['placeholder', 'title', 'aria-label', 'label'];
  function doAttrs(el) {
    if (!el || !el.getAttribute) return;
    for (var i = 0; i < ATTRS.length; i++) {
      var a = ATTRS[i];
      if (el.hasAttribute && el.hasAttribute(a)) {
        var v = el.getAttribute(a), nv = translate(v);
        if (nv !== v) el.setAttribute(a, nv);
      }
    }
  }

  function walkDoc(doc) {
    if (!doc || !doc.body) return;
    try {
      var w = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT, null, false), batch = [], n;
      while ((n = w.nextNode())) batch.push(n);
      for (var i = 0; i < batch.length; i++) doText(batch[i]);
      var els = doc.querySelectorAll('[placeholder],[title],[aria-label],[label]');
      for (var j = 0; j < els.length; j++) doAttrs(els[j]);
      var ifr = doc.querySelectorAll('iframe');
      for (var f = 0; f < ifr.length; f++) {
        try { var cd = ifr[f].contentDocument; if (cd) walkDoc(cd); } catch (e) {}
      }
    } catch (e) {}
  }

  function sweep() { walkDoc(document); }

  sweep(); // apply the latest dictionary immediately on every (re)injection

  if (window.__heTr) return; // observers already running; they read the live map
  window.__heTr = true;

  var pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    setTimeout(function () { pending = false; sweep(); }, 120);
  }

  try {
    var mo = new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        if (muts[i].type === 'characterData') doText(muts[i].target);
      }
      schedule();
    });
    mo.observe(document.documentElement, { subtree: true, childList: true, characterData: true });
  } catch (e) {}

  setInterval(sweep, 2000);
  try { console.log('[he-translate] active'); } catch (e) {}
})();

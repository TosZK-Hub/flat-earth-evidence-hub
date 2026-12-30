/* Kleinspan Android app (Trusted Web Activity) mode.
   Google Play requires Play Billing for in-app digital subscriptions, so inside the Android app
   Kleinspan Plus is not sold: buy buttons, prices and trial offers are hidden and checkout calls are
   blocked. People who already have Plus can sign in and use it. The website is unchanged.
   The app opens /learn/?src=twa; the flag lives in sessionStorage (per app session, never shared with
   the browser's localStorage). */
(function () {
  var KEY = 'ks.twa', twa = false;
  try {
    var q = new URLSearchParams(location.search);
    if (q.get('src') === 'twa' || /^android-app:\/\/com\.allesafrikaans\.kleinspan/.test(document.referrer || '')) sessionStorage.setItem(KEY, '1');
    twa = sessionStorage.getItem(KEY) === '1';
  } catch (e) {}
  window.KS_TWA = twa;
  if (!twa) return;
  var root = document.documentElement; root.classList.add('ks-twa');
  var css = document.createElement('style');
  css.textContent = 'html.ks-twa [data-buy],html.ks-twa .plans,html.ks-twa #buy+.hint,html.ks-twa .trial-note,' +
    'html.ks-twa [data-a="portal"],html.ks-twa .plan .price{display:none!important}';
  document.head.appendChild(css);
  // Backstop: no Stripe checkout or billing portal from inside the app.
  var f = window.fetch;
  if (f) window.fetch = function (input, init) {
    var u = typeof input === 'string' ? input : (input && input.url) || '';
    if (/\/billing\/(checkout|portal)\b/.test(u)) return Promise.reject(Object.assign(new Error('Not available in the Android app.'), { code: 'twa_billing' }));
    return f.apply(this, arguments);
  };
  var NOTE = 'Kleinspan Family Club can’t be bought in the Android app. If you already have Family Club on your account, sign in and it unlocks here too.';
  var RULES = [
    [/\s*Kleinspan Family Club gives you up to \d+ a day with me, plus every Family Club level\.\s*/g, ' '],
    [/\s*(?:First-time|New) members can try it free for \d+ days(?:\.|, then it’s A\$[\d.]+\/month or A\$[\d.]+\/year\.)/g, ''],
    [/\s*It’s A\$[\d.]+\/month or A\$[\d.]+\/year\./g, '']
  ];
  function fixText(node) {
    var w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, null), t;
    while ((t = w.nextNode())) {
      var s = t.data, o = s;
      if (s.indexOf('Family Club') < 0 && s.indexOf('A$') < 0 && s.indexOf('free for') < 0) continue;
      for (var i = 0; i < RULES.length; i++) s = s.replace(RULES[i][0], RULES[i][1]);
      if (s !== o) t.data = s;
    }
  }
  function fixBuy() {
    var b = document.getElementById('buy');
    if (!b || b.querySelector('[data-ks-twa]') || /is active on your account/.test(b.textContent)) return;
    b.innerHTML = '<p class="okbox" role="status" data-ks-twa="1">' + NOTE + '</p>';
  }
  function scan(n) { if (n && n.nodeType === 1) { fixText(n); fixBuy(); } else if (n && n.nodeType === 3 && n.parentNode) fixText(n.parentNode); }
  new MutationObserver(function (ms) { for (var i = 0; i < ms.length; i++) for (var j = 0; j < ms[i].addedNodes.length; j++) scan(ms[i].addedNodes[j]); })
    .observe(root, { childList: true, subtree: true });
  if (document.body) scan(document.body);
})();

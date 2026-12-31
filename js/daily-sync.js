/* Kleinspan Daily/Practice/Dashboard sync (STAGED — held pending privacy.html approval).
   Deterministic merge of ks.daily.progress, ks.daily.days, ks.srs.v1, ks.dash.goal with GET/PUT /me/daily-state.
   Offline-tolerant, 48 KB cap, never overwrites further-ahead progress. */
(function(root){
  'use strict';
  var MAX_BYTES = 48 * 1024;
  function mergeProgress(a, b) {
    var out = Object.assign({}, a || {});
    Object.keys(b || {}).forEach(function(slug) {
      var cur = Object.assign({}, out[slug] || {});
      var inc = b[slug] || {};
      Object.keys(inc).forEach(function(step) {
        var v1 = cur[step], v2 = inc[step];
        if (typeof v2 === 'number' && typeof v1 === 'number') cur[step] = Math.max(v1, v2);
        else if (v2 && !v1) cur[step] = v2;
      });
      out[slug] = cur;
    });
    return out;
  }
  function mergeDays(a, b) {
    var out = Object.assign({}, a || {});
    Object.keys(b || {}).forEach(function(day) {
      var c = Object.assign({}, out[day] || {}), inc = b[day] || {};
      ['steps','words','sec','practice'].forEach(function(k) {
        c[k] = Math.max(Number(c[k] || 0), Number(inc[k] || 0));
      });
      var ls = Array.from(new Set([].concat(c.lessons || [], inc.lessons || [])));
      if (ls.length) c.lessons = ls;
      out[day] = c;
    });
    return out;
  }
  function mergeSrs(a, b) {
    var wa = (a && a.words) || {}, wb = (b && b.words) || {}, out = Object.assign({}, wa);
    Object.keys(wb).forEach(function(k) {
      var c = out[k], inc = wb[k];
      if (!c || (inc && (inc.last || 0) > (c.last || 0)) || (inc && (inc.reps || 0) > (c.reps || 0))) {
        out[k] = inc;
      }
    });
    return { v: 1, words: out };
  }
  function mergeDailyState(local, remote) {
    local = local || {}; remote = remote || {};
    var goal = (remote.u || 0) > (local.u || 0) ? (remote.goal || local.goal || null) : (local.goal || remote.goal || null);
    var merged = {
      v: 1,
      u: Math.max(local.u || 0, remote.u || 0, Date.now()),
      progress: mergeProgress(local.progress, remote.progress),
      days: mergeDays(local.days, remote.days),
      srs: mergeSrs(local.srs, remote.srs),
      goal: goal
    };
    var txt = JSON.stringify(merged);
    if (txt.length > MAX_BYTES) {
      // Trim oldest daily days if over 48 KB cap while keeping all completed lessons and SRS
      var dayKeys = Object.keys(merged.days).sort();
      while (JSON.stringify(merged).length > MAX_BYTES && dayKeys.length > 30) {
        delete merged.days[dayKeys.shift()];
      }
    }
    return merged;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { mergeDailyState: mergeDailyState, MAX_BYTES: MAX_BYTES };
  } else {
    root.KLEINSPAN_DAILY_SYNC = { mergeDailyState: mergeDailyState, MAX_BYTES: MAX_BYTES };
  }
})(typeof window !== 'undefined' ? window : globalThis);

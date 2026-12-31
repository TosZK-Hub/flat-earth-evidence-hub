/* Kleinspan per-child daily/dashboard/Practice Hub cloud sync & account export.
   Signed-out: 100% localStorage only, zero network requests.
   Signed-in: syncs per active child profile (same ks.active as /learn/) with GET/PUT /me/daily-state.
   Safe on shared devices: never mixes children or accounts, asks before merging ambiguous guest progress. */
(function (root) {
  'use strict';

  var API = (root.KLEINSPAN_API || 'https://kleinspan-api.holowise.workers.dev').replace(/\/+$/, '');
  var MAX_BYTES = 48 * 1024;
  var KEYS = ['ks.daily.progress', 'ks.daily.days', 'ks.daily.weak', 'ks.daily.last', 'ks.srs.v1', 'ks.challenge.v1', 'ks.dash.goal'];
  var KEY_SET = {};
  KEYS.forEach(function (k) { KEY_SET[k] = true; });
  var OWNER_K = 'ks.daily.owner';
  var GUEST_BAK_K = 'ks.daily.guest_bak';
  var CACHE_PREFIX = 'ks.daily.cache.';
  var DIRTY_PREFIX = 'ks.daily.dirty.';
  var PROMPT_PREFIX = 'ks.daily.prompted.';

  var applying = false;
  var debounceTimer = null;
  var inFlight = false;
  var listeners = [];

  function rawGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function rawSet(k, v) { try { origSetItem.call(localStorage, k, v); } catch (e) {} }
  function rawDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function jget(k, fb) { try { var v = JSON.parse(rawGet(k) || 'null'); return v == null ? fb : v; } catch (e) { return fb; } }
  function jset(k, v) { rawSet(k, JSON.stringify(v)); }

  var origSetItem = (typeof Storage !== 'undefined' && Storage.prototype && Storage.prototype.setItem)
    ? Storage.prototype.setItem
    : function (k, v) { localStorage.setItem(k, v); };

  function getSession() {
    var s = jget('ks.session', null);
    return (s && typeof s.token === 'string' && s.token) ? s : null;
  }
  function getActiveChildId() {
    var a = jget('ks.active', null);
    if (typeof a === 'string' && a && a !== 'guest') return a;
    var r = rawGet('ks.active');
    if (r && r !== 'guest' && r !== 'null' && r[0] !== '"') return r;
    return null;
  }
  function getOwner() {
    var o = jget(OWNER_K, null);
    return (o && o.accountId && o.childId) ? o : null;
  }
  function setOwner(o) {
    if (o && o.accountId && o.childId) jset(OWNER_K, { accountId: o.accountId, childId: o.childId });
    else rawDel(OWNER_K);
  }

  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function num(x, fb) { var n = Number(x); return Number.isFinite(n) && n >= 0 ? n : (fb || 0); }

  function readActiveState() {
    var srs = jget('ks.srs.v1', null);
    var ch = jget('ks.challenge.v1', null);
    var goal = jget('ks.dash.goal', null);
    return {
      v: 1,
      u: Date.now(),
      progress: isObj(jget('ks.daily.progress', null)) ? jget('ks.daily.progress', {}) : {},
      days: isObj(jget('ks.daily.days', null)) ? jget('ks.daily.days', {}) : {},
      weak: isObj(jget('ks.daily.weak', null)) ? jget('ks.daily.weak', {}) : {},
      last: isObj(jget('ks.daily.last', null)) ? jget('ks.daily.last', null) : null,
      srs: (isObj(srs) && isObj(srs.words)) ? { v: 1, words: srs.words } : { v: 1, words: {} },
      challenge: (isObj(ch) && isObj(ch.days)) ? { days: ch.days } : { days: {} },
      goal: (isObj(goal) && typeof goal.kind === 'string') ? { kind: goal.kind, u: num(goal.u, 0) } : null
    };
  }

  function hasAnyProgress(st) {
    if (!st) return false;
    return Object.keys(st.progress || {}).length > 0 ||
      Object.keys(st.days || {}).length > 0 ||
      Object.keys(st.weak || {}).length > 0 ||
      Object.keys((st.srs && st.srs.words) || {}).length > 0 ||
      Object.keys((st.challenge && st.challenge.days) || {}).length > 0;
  }

  function writeActiveState(st) {
    applying = true;
    try {
      st = st || {};
      if (st.progress && Object.keys(st.progress).length) jset('ks.daily.progress', st.progress); else rawDel('ks.daily.progress');
      if (st.days && Object.keys(st.days).length) jset('ks.daily.days', st.days); else rawDel('ks.daily.days');
      if (st.weak && Object.keys(st.weak).length) jset('ks.daily.weak', st.weak); else rawDel('ks.daily.weak');
      if (st.last) jset('ks.daily.last', st.last); else rawDel('ks.daily.last');
      if (st.srs && st.srs.words && Object.keys(st.srs.words).length) jset('ks.srs.v1', { v: 1, words: st.srs.words }); else rawDel('ks.srs.v1');
      if (st.challenge && st.challenge.days && Object.keys(st.challenge.days).length) jset('ks.challenge.v1', { days: st.challenge.days }); else rawDel('ks.challenge.v1');
      if (st.goal && st.goal.kind) jset('ks.dash.goal', st.goal); else rawDel('ks.dash.goal');
    } finally {
      applying = false;
    }
  }

  function trimToCap(state) {
    var s = JSON.parse(JSON.stringify(state));
    var size = function () { return JSON.stringify(s).length; };
    if (size() <= MAX_BYTES) return s;
    var dayKeys = Object.keys(s.days || {}).sort();
    while (size() > MAX_BYTES && dayKeys.length > 30) delete s.days[dayKeys.shift()];
    var chKeys = Object.keys((s.challenge && s.challenge.days) || {}).sort();
    while (size() > MAX_BYTES && chKeys.length > 30) delete s.challenge.days[chKeys.shift()];
    var weakKeys = Object.keys(s.weak || {}).sort(function (a, b) { return (s.weak[a].t || 0) - (s.weak[b].t || 0); });
    while (size() > MAX_BYTES && weakKeys.length > 20) delete s.weak[weakKeys.shift()];
    var srsKeys = Object.keys((s.srs && s.srs.words) || {}).sort(function (a, b) { return (s.srs.words[a].last || 0) - (s.srs.words[b].last || 0); });
    while (size() > MAX_BYTES && srsKeys.length > 30) delete s.srs.words[srsKeys.shift()];
    return s;
  }

  function mergeDailyState(a, b) {
    a = a || {}; b = b || {};
    var progress = {};
    var slugs = Object.keys(Object.assign({}, a.progress || {}, b.progress || {}));
    slugs.forEach(function (slug) {
      var sa = (a.progress && a.progress[slug]) || {}, sb = (b.progress && b.progress[slug]) || {}, m = {};
      Object.keys(Object.assign({}, sa, sb)).forEach(function (st) {
        m[st] = Math.max(num(sa[st], 0), num(sb[st], 0));
      });
      if (Object.keys(m).length) progress[slug] = m;
    });

    var days = {};
    Object.keys(Object.assign({}, a.days || {}, b.days || {})).forEach(function (dk) {
      var da = (a.days && a.days[dk]) || {}, db = (b.days && b.days[dk]) || {}, m = {};
      ['steps', 'words', 'sec', 'practice'].forEach(function (f) {
        var v = Math.max(num(da[f], 0), num(db[f], 0));
        if (v > 0 || da[f] != null || db[f] != null) m[f] = v;
      });
      var ls = Array.from(new Set([].concat(da.lessons || [], db.lessons || [])));
      if (ls.length) m.lessons = ls;
      days[dk] = m;
    });

    var weak = {};
    Object.keys(Object.assign({}, a.weak || {}, b.weak || {})).forEach(function (wk) {
      var wa = a.weak && a.weak[wk], wb = b.weak && b.weak[wk];
      if (!wa) weak[wk] = wb;
      else if (!wb) weak[wk] = wa;
      else weak[wk] = Object.assign({}, wa, wb, {
        miss: Math.max(num(wa.miss, 0), num(wb.miss, 0)),
        t: Math.max(num(wa.t, 0), num(wb.t, 0)),
        clearedAt: Math.max(num(wa.clearedAt, 0), num(wb.clearedAt, 0))
      });
    });

    var srsWords = {};
    var waAll = (a.srs && a.srs.words) || {}, wbAll = (b.srs && b.srs.words) || {};
    Object.keys(Object.assign({}, waAll, wbAll)).forEach(function (wk) {
      var wa = waAll[wk], wb = wbAll[wk];
      if (!wa) srsWords[wk] = wb;
      else if (!wb) srsWords[wk] = wa;
      else {
        var scA = num(wa.seen, 0) + num(wa.reps, 0);
        var scB = num(wb.seen, 0) + num(wb.reps, 0);
        var pick = scB > scA ? wb : scA > scB ? wa : (num(wb.last, 0) >= num(wa.last, 0) ? wb : wa);
        srsWords[wk] = Object.assign({}, pick, {
          correct: Math.max(num(wa.correct, 0), num(wb.correct, 0)),
          wrong: Math.max(num(wa.wrong, 0), num(wb.wrong, 0)),
          lapses: Math.max(num(wa.lapses, 0), num(wb.lapses, 0)),
          seen: Math.max(num(wa.seen, 0), num(wb.seen, 0)),
          reps: Math.max(num(wa.reps, 0), num(wb.reps, 0))
        });
      }
    });

    var chDays = {};
    var caAll = (a.challenge && a.challenge.days) || {}, cbAll = (b.challenge && b.challenge.days) || {};
    Object.keys(Object.assign({}, caAll, cbAll)).forEach(function (dk) {
      var ca = caAll[dk], cb = cbAll[dk];
      if (!ca) chDays[dk] = cb;
      else if (!cb) chDays[dk] = ca;
      else chDays[dk] = {
        done: Boolean(ca.done || cb.done),
        score: Math.max(num(ca.score, 0), num(cb.score, 0)),
        total: Math.max(num(ca.total, 0), num(cb.total, 0)),
        t: Math.max(num(ca.t, 0), num(cb.t, 0))
      };
    });

    var last = !a.last ? b.last : !b.last ? a.last : (num(b.last.t, 0) >= num(a.last.t, 0) ? b.last : a.last);
    var goal = !a.goal ? b.goal : !b.goal ? a.goal : (num(b.goal.u, 0) >= num(a.goal.u, 0) ? b.goal : a.goal);

    return trimToCap({
      v: 1,
      u: Math.max(num(a.u, 0), num(b.u, 0), Date.now()),
      progress: progress,
      days: days,
      weak: weak,
      last: last,
      srs: { v: 1, words: srsWords },
      challenge: { days: chDays },
      goal: goal
    });
  }

  function apiFetch(path, opts) {
    var s = getSession();
    if (!s) return Promise.reject(new Error('signed_out'));
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 6000) : null;
    var headers = Object.assign({ 'Authorization': 'Bearer ' + s.token }, (opts && opts.headers) || {});
    return fetch(API + path, Object.assign({}, opts || {}, { headers: headers, signal: ctrl ? ctrl.signal : undefined }))
      .then(function (r) {
        if (timer) clearTimeout(timer);
        if (r.status === 401) throw new Error('unauthorized');
        if (!r.ok) throw new Error('http_' + r.status);
        return r.json();
      }, function (e) {
        if (timer) clearTimeout(timer);
        throw e;
      });
  }

  function emit(detail) {
    listeners.forEach(function (fn) { try { fn(detail); } catch (e) {} });
    try {
      if (typeof CustomEvent === 'function' && root.dispatchEvent) {
        root.dispatchEvent(new CustomEvent('ks:daily-synced', { detail: detail }));
      }
    } catch (e) {}
  }

  function showGuestMergePrompt(accountId, children, activeChildId, guestState) {
    if (typeof document === 'undefined' || !document.body) return;
    if (document.getElementById('ks-daily-merge-bar')) return;
    var bar = document.createElement('div');
    bar.id = 'ks-daily-merge-bar';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'Device progress merge');
    bar.style.cssText = 'position:fixed;left:16px;right:16px;bottom:16px;z-index:9999;max-width:560px;margin:0 auto;padding:14px 16px;border-radius:14px;background:var(--surface,#fff);color:var(--ink,#1d1916);border:1px solid var(--line,#d8cfc2);box-shadow:0 10px 30px rgba(0,0,0,.18);font:14px/1.45 system-ui,-apple-system,sans-serif;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;';
    var txt = document.createElement('div');
    txt.style.cssText = 'flex:1 1 240px;';
    txt.innerHTML = '<strong>Keep daily lessons &amp; flashcards from this device?</strong><br><span style="opacity:.8">Choose a profile to add them to, or skip on a shared device.</span>';
    bar.appendChild(txt);

    var controls = document.createElement('div');
    controls.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;';
    var sel = null;
    if (children.length > 1) {
      sel = document.createElement('select');
      sel.setAttribute('aria-label', 'Choose learner profile');
      sel.style.cssText = 'padding:6px 10px;border-radius:8px;border:1px solid var(--line,#ccc);background:var(--bg,#faf6ef);color:inherit;';
      children.forEach(function (ch) {
        var o = document.createElement('option');
        o.value = ch.id;
        o.textContent = ch.name;
        if (ch.id === activeChildId) o.selected = true;
        sel.appendChild(o);
      });
      controls.appendChild(sel);
    }
    var addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.textContent = children.length === 1 ? ('Add to ' + children[0].name) : 'Add to profile';
    addBtn.style.cssText = 'padding:7px 12px;border-radius:8px;border:0;background:#1f6f54;color:#fff;font-weight:600;cursor:pointer;';
    addBtn.onclick = function () {
      var targetId = sel ? sel.value : (children[0] && children[0].id) || activeChildId;
      addBtn.disabled = true;
      rawSet(PROMPT_PREFIX + accountId, 'merged');
      apiFetch('/me/daily-state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ child_id: targetId, data: guestState })
      }).then(function (res) {
        if (res && res.data) {
          jset(CACHE_PREFIX + targetId, res.data);
          if (targetId === (getOwner() && getOwner().childId)) {
            writeActiveState(res.data);
            emit({ childId: targetId, accountId: accountId, state: res.data, signedIn: true });
          }
        }
        bar.remove();
      }).catch(function () { addBtn.disabled = false; });
    };

    var skipBtn = document.createElement('button');
    skipBtn.type = 'button';
    skipBtn.textContent = 'Skip (shared device)';
    skipBtn.style.cssText = 'padding:7px 12px;border-radius:8px;border:1px solid var(--line,#ccc);background:transparent;color:inherit;cursor:pointer;';
    skipBtn.onclick = function () {
      rawSet(PROMPT_PREFIX + accountId, 'skipped');
      bar.remove();
    };

    controls.appendChild(addBtn);
    controls.appendChild(skipBtn);
    bar.appendChild(controls);
    document.body.appendChild(bar);
  }

  function pushChild(accountId, childId, state) {
    return apiFetch('/me/daily-state', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ child_id: childId, data: trimToCap(state) })
    }).then(function (res) {
      rawDel(DIRTY_PREFIX + childId);
      if (res && res.data) {
        jset(CACHE_PREFIX + childId, res.data);
        var cur = getOwner();
        if (cur && cur.childId === childId && cur.accountId === accountId) {
          writeActiveState(res.data);
          emit({ childId: childId, accountId: accountId, state: res.data, signedIn: true });
        }
      }
      return res;
    }).catch(function (e) {
      rawSet(DIRTY_PREFIX + childId, '1');
      return { ok: false, error: e && e.message };
    });
  }

  function syncNow(opts) {
    opts = opts || {};
    var s = getSession();
    if (!s) {
      // If previously signed in on this browser, cleanly restore guest state so shared devices stay safe
      if (getOwner()) onSignOut();
      return Promise.resolve({ ok: true, signedIn: false, state: readActiveState() });
    }
    if (inFlight && !opts.force) return Promise.resolve({ ok: true, signedIn: true, reason: 'in_flight' });
    inFlight = true;

    return apiFetch('/me').then(function (me) {
      var accountId = me && (me.account_id || (me.account && me.account.id) || me.email);
      var children = (me && Array.isArray(me.children)) ? me.children : [];
      if (!accountId || !children.length) {
        inFlight = false;
        return { ok: false, signedIn: true, reason: 'no_children' };
      }
      var desiredChildId = opts.childId || getActiveChildId();
      if (!children.some(function (c) { return c.id === desiredChildId; })) {
        desiredChildId = children[0].id;
      }

      var prevOwner = getOwner();
      var activeBefore = readActiveState();
      var isGuestTransition = !prevOwner;
      var isAccountSwitch = !!(prevOwner && prevOwner.accountId !== accountId);
      var isChildSwitch = !!(prevOwner && prevOwner.accountId === accountId && prevOwner.childId !== desiredChildId);

      // Preserve previous owner's local cache before switching (never cross-upload to another account or child!)
      if (isAccountSwitch || isChildSwitch) {
        jset(CACHE_PREFIX + prevOwner.childId, activeBefore);
      } else if (isGuestTransition && hasAnyProgress(activeBefore)) {
        jset(GUEST_BAK_K, activeBefore);
      }

      return apiFetch('/me/daily-state?child_id=' + encodeURIComponent(desiredChildId)).then(function (remoteRes) {
        var remote = (remoteRes && remoteRes.data) || null;
        var cached = jget(CACHE_PREFIX + desiredChildId, null);

        if (isGuestTransition) {
          var guestHas = hasAnyProgress(activeBefore);
          var serverHas = hasAnyProgress(remote);
          var alreadyPrompted = !!rawGet(PROMPT_PREFIX + accountId);
          setOwner({ accountId: accountId, childId: desiredChildId });

          if (guestHas && !alreadyPrompted && (children.length > 1 || serverHas)) {
            // Ambiguous: load server state cleanly, and ask user before adding guest device progress
            var cleanState = remote || { v: 1, u: Date.now(), progress: {}, days: {}, weak: {}, last: null, srs: { v: 1, words: {} }, challenge: { days: {} }, goal: null };
            jset(CACHE_PREFIX + desiredChildId, cleanState);
            writeActiveState(cleanState);
            emit({ childId: desiredChildId, accountId: accountId, state: cleanState, signedIn: true });
            showGuestMergePrompt(accountId, children, desiredChildId, activeBefore);
            inFlight = false;
            return { ok: true, signedIn: true, childId: desiredChildId, state: cleanState, prompted: true };
          }

          if (guestHas && !alreadyPrompted && children.length === 1 && !serverHas) {
            // Unambiguous single child with empty server state: merge & upload
            rawSet(PROMPT_PREFIX + accountId, 'auto');
            var mergedFirst = mergeDailyState(remote, activeBefore);
            jset(CACHE_PREFIX + desiredChildId, mergedFirst);
            writeActiveState(mergedFirst);
            return pushChild(accountId, desiredChildId, mergedFirst).then(function (r) {
              inFlight = false;
              return { ok: true, signedIn: true, childId: desiredChildId, state: (r && r.data) || mergedFirst };
            });
          }

          // No guest progress (or already prompted): apply remote
          var base = mergeDailyState(cached, remote);
          jset(CACHE_PREFIX + desiredChildId, base);
          writeActiveState(base);
          emit({ childId: desiredChildId, accountId: accountId, state: base, signedIn: true });
          inFlight = false;
          return { ok: true, signedIn: true, childId: desiredChildId, state: base };
        }

        if (isAccountSwitch || isChildSwitch) {
          setOwner({ accountId: accountId, childId: desiredChildId });
          var targetLocal = isChildSwitch ? cached : null;
          var switched = mergeDailyState(targetLocal, remote);
          jset(CACHE_PREFIX + desiredChildId, switched);
          writeActiveState(switched);
          emit({ childId: desiredChildId, accountId: accountId, state: switched, signedIn: true });
          var needsFlush = !!rawGet(DIRTY_PREFIX + desiredChildId);
          if (needsFlush) {
            return pushChild(accountId, desiredChildId, switched).then(function (r) {
              inFlight = false;
              return { ok: true, signedIn: true, childId: desiredChildId, state: (r && r.data) || switched };
            });
          }
          inFlight = false;
          return { ok: true, signedIn: true, childId: desiredChildId, state: switched };
        }

        // Same account & same child: merge local active + remote; push if dirty or local has newer progress
        var merged = mergeDailyState(remote, activeBefore);
        var dirty = !!rawGet(DIRTY_PREFIX + desiredChildId);
        var remoteStr = JSON.stringify(remote || {});
        var mergedStr = JSON.stringify(merged);
        jset(CACHE_PREFIX + desiredChildId, merged);
        writeActiveState(merged);
        emit({ childId: desiredChildId, accountId: accountId, state: merged, signedIn: true });
        if (dirty || (hasAnyProgress(merged) && mergedStr !== remoteStr)) {
          return pushChild(accountId, desiredChildId, merged).then(function (r) {
            inFlight = false;
            return { ok: true, signedIn: true, childId: desiredChildId, state: (r && r.data) || merged };
          });
        }
        inFlight = false;
        return { ok: true, signedIn: true, childId: desiredChildId, state: merged };
      });
    }).catch(function (e) {
      inFlight = false;
      var cur = getOwner();
      if (cur && cur.childId) rawSet(DIRTY_PREFIX + cur.childId, '1');
      return { ok: false, signedIn: !!getSession(), error: e && e.message };
    });
  }

  function switchChild(childId) {
    if (!childId || childId === 'guest') return Promise.resolve({ ok: false, reason: 'bad_child' });
    return syncNow({ childId: childId, force: true });
  }

  function onSignOut() {
    var cur = getOwner();
    if (cur && cur.childId) {
      jset(CACHE_PREFIX + cur.childId, readActiveState());
    }
    setOwner(null);
    var bar = typeof document !== 'undefined' && document.getElementById('ks-daily-merge-bar');
    if (bar) bar.remove();
    var guestBak = jget(GUEST_BAK_K, null);
    writeActiveState(guestBak || {});
    emit({ childId: null, accountId: null, state: readActiveState(), signedIn: false });
  }

  function schedulePush() {
    var s = getSession();
    var cur = getOwner();
    if (!s || !cur || !cur.childId) return;
    rawSet(DIRTY_PREFIX + cur.childId, '1');
    jset(CACHE_PREFIX + cur.childId, readActiveState());
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(function () {
      debounceTimer = null;
      var ownerNow = getOwner();
      if (!getSession() || !ownerNow) return;
      pushChild(ownerNow.accountId, ownerNow.childId, readActiveState());
    }, 800);
  }

  function downloadExport() {
    var s = getSession();
    if (!s) return Promise.resolve(false);
    return fetch(API + '/me/export', { headers: { 'Authorization': 'Bearer ' + s.token } })
      .then(function (r) {
        if (!r.ok) throw new Error('export_' + r.status);
        return r.blob();
      })
      .then(function (blob) {
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'kleinspan-account-export.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
        return true;
      });
  }

  // Scoped localStorage hook so /les/*, /practice/, /tools/, /dashboard/ sync automatically
  if (typeof Storage !== 'undefined' && Storage.prototype && !Storage.prototype.__ksDailyHooked) {
    Storage.prototype.__ksDailyHooked = true;
    Storage.prototype.setItem = function (k, v) {
      origSetItem.call(this, k, v);
      if (applying) return;
      if (this === localStorage && KEY_SET[k]) {
        schedulePush();
      } else if (this === localStorage && k === 'ks.active') {
        var nextId = getActiveChildId();
        var cur = getOwner();
        if (nextId && getSession() && (!cur || cur.childId !== nextId)) {
          syncNow({ childId: nextId, force: true });
        }
      }
    };
  }

  if (typeof root.addEventListener === 'function') {
    root.addEventListener('online', function () { if (getSession()) syncNow(); });
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden && getSession()) syncNow();
      });
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () { if (getSession() || getOwner()) syncNow(); });
      } else {
        setTimeout(function () { if (getSession() || getOwner()) syncNow(); }, 0);
      }
    }
  }

  var api = {
    version: '1.0',
    MAX_BYTES: MAX_BYTES,
    isSignedIn: function () { return !!getSession(); },
    getOwner: getOwner,
    getState: readActiveState,
    mergeDailyState: mergeDailyState,
    syncNow: syncNow,
    switchChild: switchChild,
    onSignOut: onSignOut,
    downloadExport: downloadExport,
    onChange: function (fn) {
      if (typeof fn === 'function') listeners.push(fn);
      return function () { listeners = listeners.filter(function (x) { return x !== fn; }); };
    }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.KLEINSPAN_DAILY_SYNC = api;
})(typeof window !== 'undefined' ? window : globalThis);

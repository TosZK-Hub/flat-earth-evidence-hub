/* Kleinspan: STOMPI word-order sentence builder (tap-to-build + custom sandbox).
   Grounded in /phrases/afrikaans-word-order.html: verb second, second verb last, time · manner · place. */
(function () {
  'use strict';
  var ROLES = {
    S:  { label: 'S',  name: 'Subject' },
    v1: { label: 'v1', name: 'Verb 1' },
    T:  { label: 'T',  name: 'Time' },
    O:  { label: 'O',  name: 'Object' },
    M:  { label: 'M',  name: 'Manner' },
    P:  { label: 'P',  name: 'Place' },
    v2: { label: 'v2', name: 'Verb 2' },
    I:  { label: 'I',  name: 'Infinitive' },
    nie:{ label: 'nie', name: 'nie' }
  };
  var ORDER = ['S', 'v1', 'T', 'O', 'M', 'P', 'v2', 'I'];

  /* Each tile: [text, role]. accept: list of accepted tile-index orders. */
  var ITEMS = [
    { en: 'I’m going to work today.', tiles: [['Ek', 'S'], ['gaan', 'v1'], ['vandag', 'T'], ['werk toe', 'P']],
      accept: [[0, 1, 2, 3], [2, 1, 0, 3]],
      why: 'Verb 1 (gaan) stays in position 2. Start with the subject (Ek gaan vandag werk toe) or with the time (Vandag gaan ek werk toe): either way, the verb is second.' },
    { en: 'Tomorrow we’re playing soccer.', tiles: [['Môre', 'T'], ['speel', 'v1'], ['ons', 'S'], ['sokker', 'O']],
      accept: [[0, 1, 2, 3], [2, 1, 0, 3]],
      why: 'Môre speel ons sokker. When a sentence starts with a time word, the subject moves behind the verb, so the verb is still second. Ons speel môre sokker is fine too.' },
    { en: 'In December it’s summer.', tiles: [['In Desember', 'T'], ['is', 'v1'], ['dit', 'S'], ['somer', 'O']],
      accept: [[0, 1, 2, 3]],
      why: 'In Desember is dit somer. “In Desember” fills position 1, so the verb (is) comes second and the subject (dit) follows it.' },
    { en: 'I take the train to town every day.', tiles: [['Ek', 'S'], ['ry', 'v1'], ['elke dag', 'T'], ['met die trein', 'M'], ['stad toe', 'P']],
      accept: [[0, 1, 2, 3, 4]],
      why: 'Ek ry elke dag met die trein stad toe. After the verb, Afrikaans usually puts time, then manner, then place: elke dag (when) · met die trein (how) · stad toe (where).' },
    { en: 'I’m going to phone him tomorrow.', tiles: [['Ek', 'S'], ['gaan', 'v1'], ['hom', 'O'], ['môre', 'T'], ['opbel', 'v2']],
      accept: [[0, 1, 2, 3, 4]],
      why: 'Ek gaan hom môre opbel. Verb 1 (gaan) is in position 2, and the second verb (opbel) goes to the end. Here the short pronoun hom comes before the time word môre.' },
    { en: 'I’ve finished reading the book.', tiles: [['Ek', 'S'], ['het', 'v1'], ['die boek', 'O'], ['klaar', 'M'], ['gelees', 'v2']],
      accept: [[0, 1, 2, 3, 4]],
      why: 'Ek het die boek klaar gelees. Het is Verb 1 in position 2; the past participle gelees goes to the end.' },
    { en: 'I can’t swim.', tiles: [['Ek', 'S'], ['kan', 'v1'], ['nie', 'nie'], ['swem', 'I'], ['nie', 'nie']],
      accept: [[0, 1, 2, 3, 4]],
      why: 'Ek kan nie swem nie. Kan is Verb 1 in position 2, the infinitive swem goes last, and the closing nie comes at the very end.' },
    { en: 'I didn’t work yesterday.', tiles: [['Ek', 'S'], ['het', 'v1'], ['gister', 'T'], ['nie', 'nie'], ['gewerk', 'v2'], ['nie', 'nie']],
      accept: [[0, 1, 2, 3, 4, 5]],
      why: 'Ek het gister nie gewerk nie. Het is Verb 1 in position 2, gewerk goes to the end, and the closing nie follows it at the very end.' }
  ];

  var PRESETS = [
    { name: 'Ek ry elke dag met die trein stad toe.', v: { S: 'Ek', v1: 'ry', T: 'elke dag', M: 'met die trein', P: 'stad toe' } },
    { name: 'Ek gaan vandag werk toe.', v: { S: 'Ek', v1: 'gaan', T: 'vandag', P: 'werk toe' } },
    { name: 'Ek gaan hom môre opbel.', v: { S: 'Ek', v1: 'gaan', T: 'môre', O: 'hom', v2: 'opbel' } },
    { name: 'Ek het die boek klaar gelees.', v: { S: 'Ek', v1: 'het', O: 'die boek', M: 'klaar', v2: 'gelees' } },
    { name: 'Ek kan nie swem nie.', v: { S: 'Ek', v1: 'kan', nie1: 'nie', I: 'swem', nie2: 'nie' } }
  ];

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function shuffle(n, seed) {
    var a = []; for (var i = 0; i < n; i++) a.push(i);
    var s = seed * 9301 + 49297;
    for (var j = n - 1; j > 0; j--) { s = (s * 9301 + 49297) % 233280; var k = Math.floor((s / 233280) * (j + 1)); var t = a[j]; a[j] = a[k]; a[k] = t; }
    /* avoid starting already solved */
    if (a.every(function (v, idx) { return v === idx; }) && n > 1) { a.push(a.shift()); }
    return a;
  }
  function sentence(item, order) {
    var s = order.map(function (i) { return item.tiles[i][0]; }).join(' ');
    return s.charAt(0).toUpperCase() + s.slice(1) + (/[’']$/.test(s) ? '' : '.');
  }
  function pill(text, role) {
    var r = ROLES[role] || { label: role, name: role };
    return '<span class="st-pill r-' + esc(role) + '"><span class="st-word" lang="af">' + esc(text) + '</span><span class="st-role">' + esc(r.label) + ' · ' + esc(r.name) + '</span></span>';
  }

  function initBuild() {
    var box = document.querySelector('[data-st-build]');
    if (!box) return;
    var idx = 0, placed = [], checked = false, score = 0, solved = {};
    function draw() {
      checked = false; placed = [];
      if (idx >= ITEMS.length) {
        box.innerHTML = '<div class="pr-done"><p class="pr-big" data-st-score>' + score + ' / ' + ITEMS.length + '</p><p>first-try sentences in STOMPI order.</p><div class="pr-acts"><button type="button" class="btn rose" data-st-restart>Start again</button><a class="btn soft" href="/phrases/afrikaans-word-order.html">Read the word-order guide</a></div></div>';
        box.querySelector('[data-st-restart]').addEventListener('click', function () { idx = 0; score = 0; solved = {}; draw(); });
        return;
      }
      var it = ITEMS[idx];
      var pool = shuffle(it.tiles.length, idx + 3);
      var h = '<p class="prac-top muted">Sentence ' + (idx + 1) + ' of ' + ITEMS.length + ' · First-try score ' + score + '</p>';
      h += '<p class="prac-q">Build: <b>“' + esc(it.en) + '”</b></p>';
      h += '<div class="st-bar" data-st-bar aria-label="Your sentence" aria-live="polite"></div>';
      h += '<p class="fine muted st-hint">Tap a tile to add it. Tap a tile in your sentence to take it out.</p>';
      h += '<div class="st-pool" data-st-pool aria-label="Word tiles"></div>';
      h += '<div class="pr-acts st-acts"><button type="button" class="btn rose" data-st-check>Check</button><button type="button" class="btn soft" data-st-reset>Reset</button></div>';
      h += '<div data-st-fb aria-live="polite"></div>';
      box.innerHTML = h;
      box._pool = pool;
      render();
      box.querySelector('[data-st-check]').addEventListener('click', check);
      box.querySelector('[data-st-reset]').addEventListener('click', function () { placed = []; checked = false; box.querySelector('[data-st-fb]').innerHTML = ''; render(); });
    }
    function render() {
      var it = ITEMS[idx];
      var bar = box.querySelector('[data-st-bar]');
      if (!bar) return;
      if (!placed.length) bar.innerHTML = '<span class="st-empty muted">Your sentence appears here…</span>';
      else bar.innerHTML = placed.map(function (ti, pos) {
        var role = it.tiles[ti][1];
        return '<button type="button" class="st-tile in-bar' + (checked ? ' r-' + role : '') + '" data-pos="' + pos + '" lang="af" aria-label="Remove ' + esc(it.tiles[ti][0]) + '">' + esc(it.tiles[ti][0]) + (checked ? '<span class="st-role">' + esc(ROLES[role].label) + '</span>' : '') + '</button>';
      }).join(' ');
      var poolEl = box.querySelector('[data-st-pool]');
      poolEl.innerHTML = box._pool.filter(function (ti) { return placed.indexOf(ti) < 0; }).map(function (ti) {
        return '<button type="button" class="st-tile" data-ti="' + ti + '" lang="af">' + esc(it.tiles[ti][0]) + '</button>';
      }).join('') || '<span class="fine muted">All tiles used.</span>';
      poolEl.querySelectorAll('[data-ti]').forEach(function (b) {
        b.addEventListener('click', function () { placed.push(+b.getAttribute('data-ti')); uncheck(); render(); focusPool(); });
      });
      bar.querySelectorAll('[data-pos]').forEach(function (b) {
        b.addEventListener('click', function () { placed.splice(+b.getAttribute('data-pos'), 1); uncheck(); render(); });
      });
    }
    function focusPool() { var f = box.querySelector('[data-st-pool] [data-ti]'); if (f) f.focus(); }
    function uncheck() { if (checked) { checked = false; var fb = box.querySelector('[data-st-fb]'); if (fb) fb.innerHTML = ''; } }
    function check() {
      var it = ITEMS[idx];
      var fb = box.querySelector('[data-st-fb]');
      if (placed.length !== it.tiles.length) {
        fb.innerHTML = '<p class="prac-fb no">Use all ' + it.tiles.length + ' tiles first (' + placed.length + ' placed).</p>';
        return;
      }
      var placedText = placed.map(function (i) { return it.tiles[i][0].toLowerCase(); }).join(' ');
      var good = it.accept.some(function (a) { return a.length === placed.length && a.map(function (i) { return it.tiles[i][0].toLowerCase(); }).join(' ') === placedText; });
      checked = true;
      if (good && !solved[idx]) { solved[idx] = true; if (!it._missed) score++; }
      if (!good) it._missed = true;
      render();
      var h = '<div class="tool-result ' + (good ? 'ok' : 'no') + '" data-st-outcome="' + (good ? 'right' : 'wrong') + '">';
      h += '<p class="tr-title">' + (good ? '✓ Reg so! ' : '✗ Not quite. ') + '<span lang="af">' + esc(sentence(it, placed)) + '</span></p>';
      if (good) {
        h += '<div class="st-break">' + placed.map(function (ti) { return pill(it.tiles[ti][0], it.tiles[ti][1]); }).join('') + '</div>';
      } else {
        h += '<p class="tr-sugg">One correct order: <b lang="af">' + esc(sentence(it, it.accept[0])) + '</b></p>';
        h += '<div class="st-break">' + it.accept[0].map(function (ti) { return pill(it.tiles[ti][0], it.tiles[ti][1]); }).join('') + '</div>';
      }
      h += '<p class="tr-rule">' + esc(it.why) + '</p></div>';
      h += '<div class="pr-acts"><button type="button" class="btn rose" data-st-next>' + (idx === ITEMS.length - 1 ? 'See my score' : 'Next sentence') + '</button></div>';
      fb.innerHTML = h;
      fb.querySelector('[data-st-next]').addEventListener('click', function () { idx++; draw(); });
    }
    draw();
  }

  function initSandbox() {
    var form = document.querySelector('[data-st-sandbox]');
    if (!form) return;
    var out = document.querySelector('[data-st-out]');
    var note = document.querySelector('[data-st-note]');
    var status = document.querySelector('[data-st-copy-status]');
    function vals() {
      var v = {};
      form.querySelectorAll('[data-slot]').forEach(function (inp) { v[inp.getAttribute('data-slot')] = inp.value.replace(/\s+/g, ' ').trim(); });
      return v;
    }
    function assemble() {
      var v = vals();
      var parts = [];
      /* A short object pronoun usually comes before the time word: Ek gaan hom môre opbel. */
      var pron = /^(my|jou|u|hom|haar|dit|ons|julle|hulle)$/i.test(v.O || '');
      ORDER.forEach(function (k) {
        if (k === 'T' && pron && v.O) parts.push([v.O, 'O']);
        if (k === 'O') {
          if (v.O && !pron) parts.push([v.O, 'O']);
          if (v.nie1) parts.push([v.nie1, 'nie']);
          return;
        }
        if (v[k]) parts.push([v[k], k]);
      });
      if (v.nie2) parts.push([v.nie2, 'nie']);
      if (!parts.length) { out.innerHTML = '<span class="st-empty muted">Fill a slot or load a preset…</span>'; note.textContent = ''; out._text = ''; return; }
      out.innerHTML = parts.map(function (p, i) {
        var txt = i === 0 ? p[0].charAt(0).toUpperCase() + p[0].slice(1) : p[0];
        return pill(txt, p[1]);
      }).join('') + '<span class="st-dot">.</span>';
      out._text = parts.map(function (p) { return p[0]; }).join(' ');
      out._text = out._text.charAt(0).toUpperCase() + out._text.slice(1) + '.';
      /* gentle V2 hint */
      var filled = ORDER.filter(function (k) { return v[k]; });
      var msg = '';
      if (v.v1) {
        var pos = 0, seen = 0;
        for (var i = 0; i < ORDER.length; i++) { if (ORDER[i] === 'v1') break; if (v[ORDER[i]]) seen++; }
        msg = seen === 1 ? 'Verb 1 is in position 2. Good.' : (seen === 0 ? 'Verb 1 is first here. That’s normal for a yes/no question (Hou jy van druiwe?), but in a statement the verb comes second.' : 'In a statement, Verb 1 comes second: only one part (the subject, or a time or place word) goes in front of it.');
      }
      if (v.v2 || v.I) msg += (msg ? ' ' : '') + 'Verb 2 / the infinitive sits at the end, before any closing nie.';
      note.textContent = msg;
    }
    form.addEventListener('input', assemble);
    var preset = document.querySelector('[data-st-preset]');
    if (preset) preset.addEventListener('change', function () {
      var p = PRESETS[+preset.value];
      form.querySelectorAll('[data-slot]').forEach(function (inp) { inp.value = p ? (p.v[inp.getAttribute('data-slot')] || '') : ''; });
      assemble();
    });
    var clr = document.querySelector('[data-st-clear]');
    if (clr) clr.addEventListener('click', function () { form.querySelectorAll('[data-slot]').forEach(function (inp) { inp.value = ''; }); if (preset) preset.value = ''; assemble(); });
    var copy = document.querySelector('[data-st-copy]');
    if (copy) copy.addEventListener('click', function () {
      var txt = out._text || '';
      if (!txt) { status.textContent = 'Nothing to copy yet.'; return; }
      function done() { status.textContent = 'Copied: ' + txt; }
      function fallback() {
        try { var ta = document.createElement('textarea'); ta.value = txt; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); var ok = document.execCommand('copy'); document.body.removeChild(ta); if (ok) done(); else status.textContent = txt; } catch (e) { status.textContent = txt; }
      }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, fallback); else fallback();
    });
    assemble();
  }

  window.KleinspanStompi = { items: ITEMS, presets: PRESETS };
  function boot() { initBuild(); initSandbox(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

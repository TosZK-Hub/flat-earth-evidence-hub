/* Kleinspan: Nie…Nie double-negation checker & builder + 6-question drill.
   Rule-based helper for common Afrikaans negation patterns (see /phrases/afrikaans-negation-nie-nie.html). Not a full grammar engine. */
(function () {
  'use strict';
  var NEG = ['nooit', 'niks', 'niemand', 'nêrens', 'nerens', 'geen'];
  var PRON = ['ek', 'jy', 'u', 'hy', 'sy', 'dit', 'ons', 'julle', 'hulle', 'mens', "'n mens"];
  var VERBS = ['is', 'was', 'het', 'had', 'weet', 'kan', 'wil', 'moet', 'sal', 'mag', 'sou', 'kon', 'wou', 'moes', 'gaan', 'kom', 'slaap', 'eet', 'drink', 'praat', 'hou', 'ken', 'sien', 'hoor', 'lees', 'skryf', 'speel', 'werk', 'loop', 'hardloop', 'swem', 'ry', 'woon', 'bly', 'staan', 'sit', 'koop', 'kry', 'maak', 'doen', 'sê', 'vra', 'leer', 'verstaan', 'help', 'roep', 'lag', 'huil', 'sing', 'dans', 'kook', 'was', 'kyk', 'luister', 'wag', 'begin', 'probeer', 'vergeet', 'onthou', 'dink', 'glo', 'hou', 'vat', 'gee', 'neem', 'bring', 'soek', 'vind', 'betaal', 'bel', 'stuur', 'reis', 'stap', 'spring', 'val', 'breek', 'wen', 'verloor', 'rook', 'reën'];
  var GUIDE = '/phrases/afrikaans-negation-nie-nie.html';

  function norm(s) {
    return String(s || '').replace(/[\u2018\u2019\u02BC\u0060\u00B4]/g, "'").replace(/\s+/g, ' ').trim();
  }
  function bare(t) { return t.toLowerCase().replace(/^[¿¡"“”'(]+|[.,!?;:"“”')]+$/g, ''); }
  function isNeg(t) { return NEG.indexOf(t) >= 0; }
  function show(t) { return t === 'nerens' ? 'nêrens' : t; }

  function rebuild(tokens, punct) {
    var out = tokens.join(' ');
    out = out.charAt(0).toUpperCase() + out.slice(1);
    return out + (punct || '.');
  }

  /* Returns {kind, ok, title, suggestion, rule, detail} */
  function analyse(input) {
    var s = norm(input);
    if (!s) return { kind: 'empty', ok: false, title: 'Type a sentence first', rule: 'Try one of the sample sentences, or type your own Afrikaans sentence.' };
    var punct = /\?$/.test(s) ? '?' : (/!$/.test(s) ? '!' : '.');
    var raw = s.replace(/[.!?]+$/, '').split(' ').filter(Boolean);
    var t = raw.map(bare);
    var n = t.length;
    var res = function (o) { o.input = s; return o; };

    if (t.indexOf('nee') >= 0 && t.indexOf('nie') < 0 && !t.some(isNeg) && t.indexOf('moenie') < 0) {
      return res({ kind: 'nee', ok: false, title: 'Nee means “no”, nie means “not”', rule: 'Nee is the answer to a question. To say “not” inside a sentence, use nie: “Nee, ek is nie honger nie.” (No, I’m not hungry.)' });
    }
    var niePos = [], negPos = [], moeniePos = -1;
    t.forEach(function (w, i) { if (w === 'nie') niePos.push(i); if (isNeg(w)) negPos.push(i); if (w === 'moenie' && moeniePos < 0) moeniePos = i; });

    if (!niePos.length && !negPos.length && moeniePos < 0) {
      return res({ kind: 'none', ok: false, title: 'No negative word found', rule: 'This helper looks for nie, nooit, niks, niemand, nêrens, geen or moenie. To make a sentence negative, put nie after the verb and close the sentence with nie: “Ek is nie moeg nie.”' });
    }

    /* Doubled closing nie: “… nie nie.” */
    if (n >= 2 && t[n - 1] === 'nie' && t[n - 2] === 'nie') {
      var fixed = raw.slice(0, n - 1);
      return res({ kind: 'extra', ok: false, title: 'One closing nie is enough', suggestion: rebuild(fixed, punct), rule: 'A sentence ends with a single nie. Two nies in a row at the end is one too many.' });
    }

    var endsNie = t[n - 1] === 'nie';
    var lastIsNegWord = isNeg(t[n - 1]);

    /* moenie */
    if (moeniePos === 0) {
      if (n === 1) return res({ kind: 'ok-single', ok: true, title: '✓ Reg so!', rule: '“Moenie!” on its own means “Don’t!” Nothing follows it, so no second nie is needed.' });
      if (endsNie && n > 2) return res({ kind: 'ok', ok: true, title: '✓ Reg so!', rule: 'Moenie (don’t) starts the sentence, and the closing nie ends it: “Moenie hardloop nie!”' });
      return res({ kind: 'missing-close', ok: false, title: 'Add the closing nie', suggestion: rebuild(raw.concat(['nie']), punct), rule: 'After moenie (don’t), the sentence still closes with nie: “Moenie hardloop nie!” (Don’t run!)' });
    }

    /* Negative words: nooit, niks, niemand, nêrens, geen */
    if (negPos.length) {
      var nw = show(t[negPos[0]]);
      if (endsNie && niePos[niePos.length - 1] > negPos[0]) {
        return res({ kind: 'ok', ok: true, title: '✓ Reg so!', rule: '“' + nw.charAt(0).toUpperCase() + nw.slice(1) + '” (' + gloss(nw) + ') is a negative word, and the closing nie ends the sentence. Correct.' });
      }
      if (endsNie && niePos[niePos.length - 1] < negPos[0]) {
        return res({ kind: 'unsure', ok: false, title: 'Check the word order', rule: 'The closing nie should come after “' + nw + '”, at the very end of the sentence.' });
      }
      return res({ kind: 'negword', ok: false, title: 'Add the closing nie', suggestion: rebuild(raw.concat(['nie']), punct), rule: 'Negative words like nooit (never), niks (nothing), niemand (nobody), nêrens (nowhere) and geen (no, not any) take a closing nie at the end: “Ek eet nooit vis nie.”' });
    }

    /* Only nie(s) */
    if (niePos.length >= 2) {
      if (endsNie) {
        var first = niePos[0], between = niePos[niePos.length - 1] - first - 1;
        if (between >= 1) return res({ kind: 'ok', ok: true, title: '✓ Reg so!', rule: 'The first nie follows the verb (or the thing it negates) and the second nie closes the sentence. That’s the double negative: nie … nie.' });
        return res({ kind: 'unsure', ok: false, title: 'Check the two nies', rule: 'In nie … nie, words usually come between the first nie and the closing nie, as in “Ek is nie moeg nie.”' });
      }
      return res({ kind: 'unsure', ok: false, title: 'Check the ending', rule: 'A negative sentence with nie … nie ends with the closing nie.' });
    }

    /* Exactly one nie */
    var p = niePos[0];
    if (p < 0) return res({ kind: 'none', ok: false, title: 'No negative word found', rule: '' });

    if (!endsNie) {
      /* nie in the middle, nothing after? impossible since not endsNie means words after */
      return res({ kind: 'missing-close', ok: false, title: 'Add the second nie', suggestion: rebuild(raw.concat(['nie']), punct), rule: 'Afrikaans says “not” twice: one nie after the verb, and a second nie that closes the sentence. There are words after this nie, so the sentence needs its closing nie.' });
    }

    /* One nie, at the end */
    if (n === 1) return res({ kind: 'unsure', ok: false, title: 'Just “nie”', rule: 'Nie means “not”. Try a full sentence, like “Ek weet nie.”' });
    var before = t[p - 1];
    /* A pronoun object sits between the verb and the closing nie, and one nie is enough:
       “Ek sien hom nie.”, “Ek ken haar nie.”, “Ek verstaan dit nie.”, “Ek het dit nie.”, “Sien jy hom nie?” */
    var OBJ = ['my', 'jou', 'u', 'hom', 'haar', 'dit', 'ons', 'julle', 'hulle'];
    if (OBJ.indexOf(before) >= 0 && p >= 2) {
      var verbAt = -1;
      for (var j = 0; j < p - 1; j++) { if (VERBS.indexOf(t[j]) >= 0) { verbAt = j; break; } }
      if (verbAt >= 0) {
        return res({ kind: 'ok-single', ok: true, title: '✓ Reg so! One nie is enough here', rule: 'The pronoun “' + before + '” is the object, and it comes straight after the verb, before the closing nie. When nie is already the last word, one nie is enough: “Ek sien hom nie.” (I don’t see him.), “Ek verstaan dit nie.” (I don’t understand it.)' });
      }
    }
    if (before === 'ook') return res({ kind: 'ok-single', ok: true, title: '✓ Reg so!', rule: '“Ek ook nie.” (Me neither.) Nie is already the last word, so one nie is enough.' });
    if (VERBS.indexOf(before) >= 0) {
      return res({ kind: 'ok-single', ok: true, title: '✓ Reg so! One nie is enough here', rule: 'The nie comes straight after the verb and is already the last word. Nothing (no object, adjective or adverb) follows the verb, so you don’t add another nie: “Ek weet nie.” (I don’t know.), “Hy slaap nie.”' });
    }
    /* Try to find the verb to suggest where the first nie goes */
    var vIdx = -1;
    for (var i = 1; i < p; i++) { if (VERBS.indexOf(t[i]) >= 0) { vIdx = i; break; } }
    if (vIdx < 0 && PRON.indexOf(t[0]) < 0 && p >= 2 && VERBS.indexOf(t[0]) >= 0) vIdx = 0; /* verb-first question */
    if (vIdx >= 0 && vIdx < p - 1) {
      var ins = raw.slice(0, vIdx + 1).concat(['nie'], raw.slice(vIdx + 1));
      return res({ kind: 'missing-first', ok: false, title: 'The first nie is missing', suggestion: rebuild(ins, punct), rule: 'The first nie goes straight after the verb, and the second nie closes the sentence: “Ek is nie moeg nie.” Here the only nie is at the end, so the nie after “' + raw[vIdx] + '” is missing.' });
    }
    if (vIdx >= 0 && vIdx === p - 1) {
      return res({ kind: 'ok-single', ok: true, title: '✓ Reg so! One nie is enough here', rule: 'Nie follows the verb and ends the sentence, so one nie is enough.' });
    }
    return res({ kind: 'unsure', ok: false, title: 'Can’t tell for sure', rule: 'This sentence ends with one nie, but this helper doesn’t recognise the verb before it. If nie comes straight after the verb and ends the sentence, one nie is enough (“Hy kom nie.”). If other words come between the verb and this nie, add a nie straight after the verb too (“Ek is nie moeg nie.”).' });
  }
  function gloss(w) {
    return { nooit: 'never', niks: 'nothing', niemand: 'nobody', 'nêrens': 'nowhere', geen: 'no, not any' }[w] || '';
  }

  /* 6-question drill built from the verified examples in the nie … nie guide */
  var DRILL = [
    { q: 'Which sentence is correct?', opts: ['Ek hou nie van pap.', 'Ek hou nie van pap nie.', 'Ek hou van pap nie nie.'], a: 1, tip: 'Two nies: one after the verb, one closing the sentence. “Ek hou nie van pap nie.” (I don’t like pap.)' },
    { q: 'How do you say “I don’t know”?', opts: ['Ek weet nie nie.', 'Ek nie weet.', 'Ek weet nie.'], a: 2, tip: 'When nie is already the last word, one nie is enough: “Ek weet nie.”' },
    { q: 'Fill the gap: “Ek het nog nooit ’n pikkewyn gesien ___.”', opts: ['nie', 'nee', '(nothing)'], a: 0, tip: 'Nooit (never) takes a closing nie: “Ek het nog nooit ’n pikkewyn gesien nie.”' },
    { q: 'Fill the gap: “Niemand mag die pikkewyne voer ___.”', opts: ['(nothing)', 'nie', 'geen'], a: 1, tip: 'Niemand (nobody) takes a closing nie: “Niemand mag die pikkewyne voer nie.”' },
    { q: 'Which sentence is correct?', opts: ['Moenie hardloop!', 'Moenie nie hardloop.', 'Moenie hardloop nie!'], a: 2, tip: 'Moenie (don’t) also closes with nie: “Moenie hardloop nie!”' },
    { q: '“No, I’m not hungry.” Which is right?', opts: ['Nie, ek is nie honger nie.', 'Nee, ek is nie honger nie.', 'Nee, ek is nie honger.'], a: 1, tip: 'Nee is the answer “no”; nie means “not”: “Nee, ek is nie honger nie.”' }
  ];

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function initChecker() {
    var form = document.querySelector('[data-nie-form]');
    if (!form) return;
    var input = document.getElementById('nie-input');
    var out = document.querySelector('[data-nie-result]');
    function render(r) {
      var cls = r.ok ? 'ok' : (r.kind === 'empty' || r.kind === 'none' || r.kind === 'unsure' || r.kind === 'nee' ? 'info' : 'no');
      var h = '<div class="tool-result ' + cls + '" data-kind="' + r.kind + '">';
      h += '<p class="tr-title">' + esc(r.title) + '</p>';
      if (r.suggestion) h += '<p class="tr-sugg">Suggested: <b lang="af" data-nie-suggestion>' + esc(r.suggestion) + '</b> <button type="button" class="btn soft small" data-nie-use>Use this</button></p>';
      if (r.rule) h += '<p class="tr-rule">' + esc(r.rule) + '</p>';
      h += '</div>';
      out.innerHTML = h;
      var use = out.querySelector('[data-nie-use]');
      if (use) use.addEventListener('click', function () { input.value = r.suggestion; input.focus(); run(); });
    }
    function run() { render(analyse(input.value)); }
    form.addEventListener('submit', function (e) { e.preventDefault(); run(); });
    document.querySelectorAll('[data-nie-sample]').forEach(function (b) {
      b.addEventListener('click', function () { input.value = b.getAttribute('data-nie-sample'); run(); });
    });
    var clr = document.querySelector('[data-nie-clear]');
    if (clr) clr.addEventListener('click', function () { input.value = ''; out.innerHTML = ''; input.focus(); });
  }

  function initDrill() {
    var box = document.querySelector('[data-nie-drill]');
    if (!box) return;
    var i = 0, score = 0, answered = false;
    function draw() {
      answered = false;
      if (i >= DRILL.length) {
        box.innerHTML = '<div class="pr-done"><p class="pr-big" data-drill-score>' + score + ' / ' + DRILL.length + '</p><p>' + (score === DRILL.length ? 'Mooi so! All correct.' : 'Good practice. Try again to beat your score.') + '</p><div class="pr-acts"><button type="button" class="btn rose" data-drill-restart>Try again</button><a class="btn soft" href="' + GUIDE + '">Read the nie … nie guide</a></div></div>';
        box.querySelector('[data-drill-restart]').addEventListener('click', function () { i = 0; score = 0; draw(); });
        return;
      }
      var d = DRILL[i];
      var h = '<p class="prac-top muted">Question ' + (i + 1) + ' of ' + DRILL.length + ' · Score ' + score + '</p>';
      h += '<p class="prac-q" id="drill-q">' + esc(d.q) + '</p><div class="pr-opts4" role="group" aria-labelledby="drill-q">';
      d.opts.forEach(function (o, k) { h += '<button type="button" class="opt" data-k="' + k + '" lang="af">' + esc(o) + '</button>'; });
      h += '</div><p class="prac-fb" data-drill-fb aria-live="polite"></p><div class="pr-acts" data-drill-next hidden><button type="button" class="btn rose" data-drill-go>' + (i === DRILL.length - 1 ? 'See my score' : 'Next question') + '</button></div>';
      box.innerHTML = h;
      box.querySelectorAll('.opt').forEach(function (b) {
        b.addEventListener('click', function () {
          if (answered) return;
          answered = true;
          var k = +b.getAttribute('data-k'), right = k === d.a;
          if (right) score++;
          box.querySelectorAll('.opt').forEach(function (o, j) { o.disabled = true; if (j === d.a) o.classList.add('right'); });
          if (!right) b.classList.add('wrong');
          var fb = box.querySelector('[data-drill-fb]');
          fb.textContent = (right ? '✓ Reg so! ' : '✗ Not quite. ') + d.tip;
          fb.className = 'prac-fb ' + (right ? 'ok' : 'no');
          var nx = box.querySelector('[data-drill-next]'); nx.hidden = false;
          nx.querySelector('button').focus();
        });
      });
      box.querySelector('[data-drill-go]').addEventListener('click', function () { i++; draw(); });
    }
    draw();
  }

  window.KleinspanNie = { analyse: analyse, drill: DRILL };
  function boot() { initChecker(); initDrill(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

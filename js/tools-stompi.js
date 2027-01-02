/* Kleinspan: STOMPI sentence builder, upgraded (Stage 3, 31 Dec 2026).
   Difficulty levels (Starter · Building · Stretch), a two-step hint ladder, a plain-English explanation
   after every answer, wrong-answer feedback that names the mistake, and progress kept on this device.
   Every Afrikaans sentence comes from a live Kleinspan page: the /les/ lessons, the phrase guides,
   Beginner Unit 1 or the original STOMPI challenges. Grounded in /phrases/afrikaans-word-order.html.
   Free taster: all of Starter plus the 8 original challenges. Building and Stretch extras: Family Club.
   Membership uses the same read-only /me check on ks.session as /les/ and the phrase guides. */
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
    nie:{ label: 'nie', name: 'nie' },
    C:  { label: 'C',  name: 'Joining word' },
    X:  { label: '·',  name: 'Other' }
  };
  var ORDER = ['S', 'v1', 'T', 'O', 'M', 'P', 'v2', 'I'];
  var STORE = 'ks.stompi.v1';
  var API = 'https://kleinspan-api.holowise.workers.dev';
  var AP = '/audio/phrases/';

  var LEVELS = [
    { id: 'starter', name: 'Starter', desc: 'Short sentences of 3 or 4 words in the present tense.' },
    { id: 'building', name: 'Building', desc: 'Longer sentences with time, manner and place in STOMPI order.' },
    { id: 'stretch', name: 'Stretch', desc: 'Verb second after a time word, nie … nie, the past tense with het … ge-, and the verb at the end after dat or omdat.' }
  ];

  /* tiles: [text, role]; a: accepted tile orders; free: part of the free taster; kind: rule family;
     end: role that must sit at the end (before a closing nie); sub: verb-last clause after dat/omdat;
     audio: existing clip of exactly this sentence. */
  var ITEMS = [
    /* ---------- Starter (free) ---------- */
    { id: 'st1', level: 'starter', free: true, kind: 'simple', en: 'The apple is red.', src: 'Kleure lesson',
      tiles: [['Die appel', 'S'], ['is', 'v1'], ['rooi', 'O']], a: [[0, 1, 2]],
      why: 'Die appel is rooi. The subject (die appel) comes first and the verb (is) comes second. In a short statement the order is the same as in English.',
      audio: AP + 'afrikaans-colours.json#die-appel-is-rooi' },
    { id: 'st2', level: 'starter', free: true, kind: 'simple', en: 'The banana is yellow.', src: 'Kleure lesson',
      tiles: [['Die piesang', 'S'], ['is', 'v1'], ['geel', 'O']], a: [[0, 1, 2]],
      why: 'Die piesang is geel. Subject first, verb second: die piesang · is · geel.',
      audio: AP + 'afrikaans-colours.json#die-piesang-is-geel' },
    { id: 'st3', level: 'starter', free: true, kind: 'simple', en: 'I like apples.', src: 'Vrugte lesson',
      tiles: [['Ek', 'S'], ['hou', 'v1'], ['van', 'X'], ['appels', 'O']], a: [[0, 1, 2, 3]],
      why: 'Ek hou van appels. Ek is the subject, and hou is the verb in position 2. “Hou van” means “like”, so van stays right after hou.' },
    { id: 'st4', level: 'starter', free: true, kind: 'simple', en: 'My brother plays rugby.', src: 'Familie lesson',
      tiles: [['My broer', 'S'], ['speel', 'v1'], ['rugby', 'O']], a: [[0, 1, 2]],
      why: 'My broer speel rugby. The subject (my broer) comes first, the verb (speel) second, and the object (rugby) after it.' },
    { id: 'st5', level: 'starter', free: true, kind: 'simple', en: 'The wind blows hard.', src: 'Weer lesson',
      tiles: [['Die wind', 'S'], ['waai', 'v1'], ['hard', 'M']], a: [[0, 1, 2]],
      why: 'Die wind waai hard. Subject first, verb second, then hard, which tells you how the wind blows.' },
    { id: 'st6', level: 'starter', free: true, kind: 'simple', en: 'I’m late.', src: 'Tyd lesson',
      tiles: [['Ek', 'S'], ['is', 'v1'], ['laat', 'O']], a: [[0, 1, 2]],
      why: 'Ek is laat. Even a three-word sentence follows the rule: subject first, verb second.',
      audio: AP + 'phrases-telling-the-time-in-afrikaans.json#ek-is-laat' },

    /* ---------- Building ---------- */
    { id: 'b1', level: 'building', free: true, kind: 'v2', en: 'I’m going to work today.', src: 'original STOMPI challenge',
      tiles: [['Ek', 'S'], ['gaan', 'v1'], ['vandag', 'T'], ['werk toe', 'P']], a: [[0, 1, 2, 3], [2, 1, 0, 3]],
      why: 'Verb 1 (gaan) stays in position 2. Start with the subject (Ek gaan vandag werk toe) or with the time (Vandag gaan ek werk toe): either way, the verb is second.',
      audio: AP + 'phrases-afrikaans-word-order.json#ek-gaan-vandag-werk-toe' },
    { id: 'b2', level: 'building', free: true, kind: 'tmp', en: 'I take the train to town every day.', src: 'original STOMPI challenge',
      tiles: [['Ek', 'S'], ['ry', 'v1'], ['elke dag', 'T'], ['met die trein', 'M'], ['stad toe', 'P']], a: [[0, 1, 2, 3, 4]],
      why: 'Ek ry elke dag met die trein stad toe. After the verb, Afrikaans usually puts time, then manner, then place: elke dag (when) · met die trein (how) · stad toe (where).' },
    { id: 'b3', level: 'building', free: false, kind: 'tmp', en: 'I eat breakfast in the kitchen.', src: 'Huis lesson',
      tiles: [['Ek', 'S'], ['eet', 'v1'], ['ontbyt', 'O'], ['in die kombuis', 'P']], a: [[0, 1, 2, 3]],
      why: 'Ek eet ontbyt in die kombuis. The verb (eet) is second, the object (ontbyt) follows it, and the place (in die kombuis) comes after the object.' },
    { id: 'b4', level: 'building', free: false, kind: 'tmp', en: 'The couch is in the living room.', src: 'Huis lesson',
      tiles: [['Die bank', 'S'], ['staan', 'v1'], ['in die sitkamer', 'P']], a: [[0, 1, 2]],
      why: 'Die bank staan in die sitkamer. Subject first, verb second, and the place (in die sitkamer) comes after the verb.' },
    { id: 'b5', level: 'building', free: false, kind: 'tmp', en: 'I get up at six o’clock.', src: 'Tyd lesson',
      tiles: [['Ek', 'S'], ['word', 'v1'], ['om sesuur', 'T'], ['wakker', 'v2']], a: [[0, 1, 2, 3]], end: 'v2',
      why: 'Ek word om sesuur wakker. Word is Verb 1 in position 2, the time (om sesuur) follows it, and wakker, the second part of the verb, goes to the end.',
      audio: AP + 'phrases-telling-the-time-in-afrikaans.json#ek-word-om-sesuur-wakker' },
    { id: 'b6', level: 'building', free: false, kind: 'tmp', en: 'I go to work at eight o’clock.', src: 'Tyd lesson',
      tiles: [['Ek', 'S'], ['gaan', 'v1'], ['om agtuur', 'T'], ['werk toe', 'P']], a: [[0, 1, 2, 3]],
      why: 'Ek gaan om agtuur werk toe. After the verb, the time (om agtuur) comes before the place (werk toe): time before place.',
      audio: AP + 'phrases-telling-the-time-in-afrikaans.json#ek-gaan-om-agtuur-werk-toe' },
    { id: 'b7', level: 'building', free: false, kind: 'tmp', en: 'The little cat sleeps in the basket.', src: 'Verkleinwoorde lesson',
      tiles: [['Die katjie', 'S'], ['slaap', 'v1'], ['in die mandjie', 'P']], a: [[0, 1, 2]],
      why: 'Die katjie slaap in die mandjie. Subject first, verb second, then the place.',
      audio: AP + 'phrases-afrikaans-diminutives.json#die-katjie-slaap-in-die-mandjie' },
    { id: 'b8', level: 'building', free: false, kind: 'tmp', en: 'I build a castle in the sand.', src: 'Strand lesson',
      tiles: [['Ek', 'S'], ['bou', 'v1'], ['’n kasteel', 'O'], ['in die sand', 'P']], a: [[0, 1, 2, 3]],
      why: 'Ek bou ’n kasteel in die sand. The verb (bou) is second, the object (’n kasteel) follows it, and the place (in die sand) comes last.' },

    /* ---------- Stretch ---------- */
    { id: 'x1', level: 'stretch', free: true, kind: 'v2', en: 'Tomorrow we’re playing soccer.', src: 'original STOMPI challenge',
      tiles: [['Môre', 'T'], ['speel', 'v1'], ['ons', 'S'], ['sokker', 'O']], a: [[0, 1, 2, 3], [2, 1, 0, 3]],
      why: 'Môre speel ons sokker. When a sentence starts with a time word, the subject moves behind the verb, so the verb is still second. Ons speel môre sokker is fine too.',
      audio: AP + 'phrases-afrikaans-word-order.json#more-speel-ons-sokker' },
    { id: 'x2', level: 'stretch', free: true, kind: 'v2', en: 'In December it’s summer.', src: 'original STOMPI challenge',
      tiles: [['In Desember', 'T'], ['is', 'v1'], ['dit', 'S'], ['somer', 'O']], a: [[0, 1, 2, 3], [2, 1, 3, 0]],
      why: 'In Desember is dit somer. “In Desember” fills position 1, so the verb (is) comes second and the subject (dit) follows it.',
      audio: AP + 'phrases-afrikaans-word-order.json#in-desember-is-dit-somer' },
    { id: 'x3', level: 'stretch', free: true, kind: 'vlast', en: 'I’m going to phone him tomorrow.', src: 'original STOMPI challenge',
      tiles: [['Ek', 'S'], ['gaan', 'v1'], ['hom', 'O'], ['môre', 'T'], ['opbel', 'v2']], a: [[0, 1, 2, 3, 4]], end: 'v2',
      why: 'Ek gaan hom môre opbel. Verb 1 (gaan) is in position 2, and the second verb (opbel) goes to the end. Here the short pronoun hom comes before the time word môre.',
      audio: AP + 'phrases-afrikaans-word-order.json#ek-gaan-hom-more-opbel' },
    { id: 'x4', level: 'stretch', free: true, kind: 'past', en: 'I’ve finished reading the book.', src: 'original STOMPI challenge',
      tiles: [['Ek', 'S'], ['het', 'v1'], ['die boek', 'O'], ['klaar', 'M'], ['gelees', 'v2']], a: [[0, 1, 2, 3, 4]], end: 'v2',
      why: 'Ek het die boek klaar gelees. Het is Verb 1 in position 2; the past participle gelees goes to the end.',
      audio: AP + 'phrases-afrikaans-word-order.json#ek-het-die-boek-klaar-gelees' },
    { id: 'x5', level: 'stretch', free: true, kind: 'nie', en: 'I can’t swim.', src: 'original STOMPI challenge',
      tiles: [['Ek', 'S'], ['kan', 'v1'], ['nie', 'nie'], ['swem', 'I'], ['nie', 'nie']], a: [[0, 1, 2, 3, 4]], end: 'I',
      why: 'Ek kan nie swem nie. Kan is Verb 1 in position 2, the infinitive swem goes last, and the closing nie comes at the very end.',
      audio: AP + 'phrases-afrikaans-word-order.json#ek-kan-nie-swem-nie' },
    { id: 'x6', level: 'stretch', free: true, kind: 'nie', en: 'I didn’t work yesterday.', src: 'original STOMPI challenge',
      tiles: [['Ek', 'S'], ['het', 'v1'], ['gister', 'T'], ['nie', 'nie'], ['gewerk', 'v2'], ['nie', 'nie']], a: [[0, 1, 2, 3, 4, 5]], end: 'v2',
      why: 'Ek het gister nie gewerk nie. Het is Verb 1 in position 2, gewerk goes to the end, and the closing nie follows it at the very end.',
      audio: AP + 'phrases-afrikaans-past-tense.json#ek-het-gister-nie-gewerk-nie' },
    { id: 'x7', level: 'stretch', free: false, kind: 'v2', en: 'On Monday I’m going to school.', src: 'Dae lesson',
      tiles: [['Op Maandag', 'T'], ['gaan', 'v1'], ['ek', 'S'], ['skool toe', 'P']], a: [[0, 1, 2, 3], [2, 1, 0, 3], [2, 1, 3, 0]],
      why: 'Op Maandag gaan ek skool toe. The time phrase “Op Maandag” fills position 1, so the verb (gaan) comes second and the subject (ek) moves behind it.' },
    { id: 'x8', level: 'stretch', free: false, kind: 'v2', en: 'On Tuesday I play soccer.', src: 'Dae lesson',
      tiles: [['Op Dinsdag', 'T'], ['speel', 'v1'], ['ek', 'S'], ['sokker', 'O']], a: [[0, 1, 2, 3], [2, 1, 0, 3], [2, 1, 3, 0]],
      why: 'Op Dinsdag speel ek sokker. Starting with a time word doesn’t push the verb back: the verb stays second, and the subject follows it.' },
    { id: 'x9', level: 'stretch', free: false, kind: 'v2', en: 'On Friday we eat pizza.', src: 'Dae lesson',
      tiles: [['Vrydag', 'T'], ['eet', 'v1'], ['ons', 'S'], ['pizza', 'O']], a: [[0, 1, 2, 3], [2, 1, 0, 3], [2, 1, 3, 0]],
      why: 'Vrydag eet ons pizza. Vrydag is position 1, eet is the verb in position 2, and ons follows the verb.' },
    { id: 'x10', level: 'stretch', free: false, kind: 'v2', en: 'At the weekend we work in the garden.', src: 'Huis lesson',
      tiles: [['Die naweek', 'T'], ['werk', 'v1'], ['ons', 'S'], ['in die tuin', 'P']], a: [[0, 1, 2, 3], [2, 1, 0, 3]],
      why: 'Die naweek werk ons in die tuin. “Die naweek” fills position 1, so werk comes second and ons comes after it. The place goes at the end.' },
    { id: 'x11', level: 'stretch', free: false, kind: 'nie', en: 'I’m not tired.', src: 'nie … nie guide',
      tiles: [['Ek', 'S'], ['is', 'v1'], ['nie', 'nie'], ['moeg', 'O'], ['nie', 'nie']], a: [[0, 1, 2, 3, 4]],
      why: 'Ek is nie moeg nie. Afrikaans says “not” with two nies: the first nie comes after the verb, and the closing nie goes at the very end.',
      audio: AP + 'phrases-afrikaans-negation-nie-nie.json#ek-is-nie-moeg-nie' },
    { id: 'x12', level: 'stretch', free: false, kind: 'nie', en: 'He doesn’t eat meat.', src: 'nie … nie guide',
      tiles: [['Hy', 'S'], ['eet', 'v1'], ['nie', 'nie'], ['vleis', 'O'], ['nie', 'nie']], a: [[0, 1, 2, 3, 4]],
      why: 'Hy eet nie vleis nie. The first nie follows the verb (eet), and the closing nie comes at the very end, after the object.',
      audio: AP + 'phrases-afrikaans-negation-nie-nie.json#hy-eet-nie-vleis-nie' },
    { id: 'x13', level: 'stretch', free: false, kind: 'nie', en: 'I don’t like pap.', src: 'nie … nie guide',
      tiles: [['Ek', 'S'], ['hou', 'v1'], ['nie', 'nie'], ['van pap', 'O'], ['nie', 'nie']], a: [[0, 1, 2, 3, 4]],
      why: 'Ek hou nie van pap nie. The first nie follows the verb hou, and the closing nie comes at the very end.',
      audio: AP + 'phrases-afrikaans-negation-nie-nie.json#ek-hou-nie-van-pap-nie' },
    { id: 'x14', level: 'stretch', free: false, kind: 'past', en: 'We cooked pasta.', src: 'Verlede tyd lesson',
      tiles: [['Ons', 'S'], ['het', 'v1'], ['pasta', 'O'], ['gekook', 'v2']], a: [[0, 1, 2, 3]], end: 'v2',
      why: 'Ons het pasta gekook. In the past tense, het is Verb 1 in position 2, and the verb with ge- (gekook) goes to the end.',
      audio: AP + 'phrases-afrikaans-past-tense.json#ons-het-pasta-gekook' },
    { id: 'x15', level: 'stretch', free: false, kind: 'past', en: 'She read the whole book.', src: 'Verlede tyd lesson',
      tiles: [['Sy', 'S'], ['het', 'v1'], ['die hele boek', 'O'], ['gelees', 'v2']], a: [[0, 1, 2, 3]], end: 'v2',
      why: 'Sy het die hele boek gelees. Het stays in position 2, and gelees, the verb with ge-, goes to the end.',
      audio: AP + 'phrases-afrikaans-past-tense.json#sy-het-die-hele-boek-gelees' },
    { id: 'x16', level: 'stretch', free: false, kind: 'past', en: 'They walked on the beach.', src: 'Verlede tyd lesson',
      tiles: [['Hulle', 'S'], ['het', 'v1'], ['op die strand', 'P'], ['gestap', 'v2']], a: [[0, 1, 2, 3]], end: 'v2',
      why: 'Hulle het op die strand gestap. Het is in position 2, the place (op die strand) follows, and gestap goes to the end.',
      audio: AP + 'phrases-afrikaans-past-tense.json#hulle-het-op-die-strand-gestap' },
    { id: 'x17', level: 'stretch', free: false, kind: 'past', en: 'I visited my grandma.', src: 'Verlede tyd lesson',
      tiles: [['Ek', 'S'], ['het', 'v1'], ['my ouma', 'O'], ['besoek', 'v2']], a: [[0, 1, 2, 3]], end: 'v2',
      why: 'Ek het my ouma besoek. Het is in position 2 and besoek goes to the end. Besoek starts with be-, so it doesn’t get ge-.',
      audio: AP + 'phrases-afrikaans-past-tense.json#ek-het-my-ouma-besoek' },
    { id: 'x18', level: 'stretch', free: false, kind: 'past', en: 'I worked late yesterday.', src: 'past tense guide',
      tiles: [['Ek', 'S'], ['het', 'v1'], ['gister', 'T'], ['tot laat', 'T'], ['gewerk', 'v2']], a: [[0, 1, 2, 3, 4]], end: 'v2',
      why: 'Ek het gister tot laat gewerk. Het is in position 2, the time words follow, and gewerk goes to the end.',
      audio: AP + 'phrases-afrikaans-past-tense.json#ek-het-gister-tot-laat-gewerk' },
    { id: 'x19', level: 'stretch', free: false, kind: 'clause', sub: true, en: 'I know that he is tired.', src: 'word order guide',
      tiles: [['Ek', 'S'], ['weet', 'v1'], ['dat', 'C'], ['hy', 'S'], ['moeg', 'O'], ['is', 'v2']], a: [[0, 1, 2, 3, 4, 5]],
      why: 'Ek weet dat hy moeg is. In the main part, weet is second. After dat, the verb of that clause (is) moves to the end of the clause.',
      audio: AP + 'phrases-afrikaans-word-order.json#ek-weet-dat-hy-moeg-is' },
    { id: 'x20', level: 'stretch', free: false, kind: 'clause', sub: true, en: 'I’m staying home because I’m tired.', src: 'word order guide',
      tiles: [['Ek', 'S'], ['bly', 'v1'], ['tuis', 'P'], ['omdat', 'C'], ['ek', 'S'], ['moeg', 'O'], ['is', 'v2']], a: [[0, 1, 2, 3, 4, 5, 6]],
      why: 'Ek bly tuis omdat ek moeg is. Bly is second in the main part. After omdat, the verb (is) goes to the end of the clause. With want the order would stay normal: Ek bly tuis, want ek is moeg.',
      audio: AP + 'phrases-afrikaans-word-order.json#ek-bly-tuis-omdat-ek-moeg-is' }
  ];

  var PRESETS = [
    { name: 'Ek ry elke dag met die trein stad toe.', v: { S: 'Ek', v1: 'ry', T: 'elke dag', M: 'met die trein', P: 'stad toe' } },
    { name: 'Ek gaan vandag werk toe.', v: { S: 'Ek', v1: 'gaan', T: 'vandag', P: 'werk toe' } },
    { name: 'Ek gaan hom môre opbel.', v: { S: 'Ek', v1: 'gaan', T: 'môre', O: 'hom', v2: 'opbel' } },
    { name: 'Ek het die boek klaar gelees.', v: { S: 'Ek', v1: 'het', O: 'die boek', M: 'klaar', v2: 'gelees' } },
    { name: 'Ek kan nie swem nie.', v: { S: 'Ek', v1: 'kan', nie1: 'nie', I: 'swem', nie2: 'nie' } }
  ];

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function low(s) { return String(s).toLowerCase(); }
  function shuffle(n, seed) {
    var a = []; for (var i = 0; i < n; i++) a.push(i);
    var s = seed * 9301 + 49297;
    for (var j = n - 1; j > 0; j--) { s = (s * 9301 + 49297) % 233280; var k = Math.floor((s / 233280) * (j + 1)); var t = a[j]; a[j] = a[k]; a[k] = t; }
    if (a.every(function (v, idx) { return v === idx; }) && n > 1) { a.push(a.shift()); }
    return a;
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  /* Days and months keep their capital in the middle of a sentence; other tiles don’t. */
  var PROPER = /\b(Maandag|Dinsdag|Woensdag|Donderdag|Vrydag|Saterdag|Sondag|Januarie|Februarie|Maart|April|Mei|Junie|Julie|Augustus|September|Oktober|November|Desember)\b/;
  function tileCase(text, pos) {
    if (pos === 0) return cap(text);
    return text.replace(/\S+/g, function (w) { return PROPER.test(w) ? w : w.charAt(0).toLowerCase() + w.slice(1); });
  }
  function sentence(item, order) {
    var s = order.map(function (i, pos) { return tileCase(item.tiles[i][0], pos); }).join(' ');
    return s + '.';
  }
  function pill(text, role) {
    var r = ROLES[role] || { label: role, name: role };
    return '<span class="st-pill r-' + esc(role) + '"><span class="st-word" lang="af">' + esc(text) + '</span><span class="st-role">' + esc(r.label) + ' · ' + esc(r.name) + '</span></span>';
  }
  function byId(id) { for (var i = 0; i < ITEMS.length; i++) if (ITEMS[i].id === id) return ITEMS[i]; return null; }
  function levelItems(lv) { return ITEMS.filter(function (it) { return it.level === lv; }); }

  /* ---------- progress (this device only) ---------- */
  function load() {
    try { var s = JSON.parse(localStorage.getItem(STORE) || 'null'); if (s && typeof s === 'object') { s.solved = s.solved || {}; return s; } } catch (e) {}
    return { v: 1, level: 'starter', solved: {} };
  }
  function save(s) { try { localStorage.setItem(STORE, JSON.stringify(s)); } catch (e) {} }

  /* ---------- membership: same read-only /me check as /les/ and the phrase guides ---------- */
  function session() { try { var s = JSON.parse(localStorage.getItem('ks.session') || 'null'); return s && s.token ? s : null; } catch (e) { return null; } }
  function cachedPlus() { var s = session(); return !!(s && s.ent && s.ent.plus); }
  var member = cachedPlus();
  var signedIn = !!session();
  function checkMember(cb) {
    var s = session();
    if (!s) { member = false; signedIn = false; cb(); return; }
    fetch(API + '/me', { headers: { 'Authorization': 'Bearer ' + s.token }, credentials: 'omit', cache: 'no-store' })
      .then(function (r) { if (r.status === 401) return null; if (!r.ok) throw 0; return r.json(); })
      .then(function (j) { signedIn = !!j; member = !!(j && j.account && j.account.entitlement && j.account.entitlement.plus); cb(); })
      .catch(function () { cb(); /* offline: keep cached status */ });
  }
  function unlocked(it) { return it.free || member; }

  /* ---------- audio: existing clips only ---------- */
  var packs = {}, audioEl = null;
  function playClip(ref, btn) {
    var parts = ref.split('#');
    if (!audioEl) audioEl = new Audio();
    audioEl.pause();
    var p = packs[parts[0]] || (packs[parts[0]] = fetch(parts[0]).then(function (r) { if (!r.ok) throw 0; return r.json(); }));
    p.then(function (d) {
      var c = d[parts[1]] || (d.clips && d.clips[parts[1]]);
      if (!c) throw 0;
      audioEl.src = 'data:audio/mpeg;base64,' + c;
      var q = audioEl.play(); if (q && q.catch) q.catch(function () {});
    }).catch(function () { delete packs[parts[0]]; if (btn) btn.textContent = 'Audio unavailable'; });
  }

  /* ---------- diagnosis of a wrong order ---------- */
  function diagnose(it, placed) {
    var t = placed.map(function (i) { return it.tiles[i]; });
    var txt = t.map(function (x) { return x[0]; });
    var roles = t.map(function (x) { return x[1]; });
    var n = t.length;
    var ans = it.a[0];
    var ansTxt = ans.map(function (i) { return it.tiles[i][0]; });
    var i, j;
    function posOfRole(r, arr) { return arr.indexOf(r); }

    /* verb-last clause after dat / omdat */
    if (it.sub) {
      var ci = txt.indexOf('dat') >= 0 ? txt.indexOf('dat') : txt.indexOf('omdat');
      var join = it.tiles.filter(function (x) { return x[1] === 'C'; })[0][0];
      if (ci < 0) return 'The joining word ' + join + ' is missing from your sentence.';
      var verbEnd = it.tiles.filter(function (x) { return x[1] === 'v2'; })[0][0];
      if (ci > 0 && txt[n - 1] !== verbEnd) {
        var vi = txt.indexOf(verbEnd);
        if (vi === ci + 1) return 'After ' + join + ', the verb goes to the end of the clause, but ' + verbEnd + ' comes straight after ' + join + ', the way it would in English.';
        return 'After ' + join + ', the verb goes to the end of the clause: ' + sentence(it, ans) + ' Here ' + verbEnd + ' isn’t last.';
      }
      if (txt[0] !== ansTxt[0] || roles[1] !== 'v1') return 'The first part of the sentence keeps the normal order, with the verb second: ' + ansTxt.slice(0, 2).join(' ') + ' …';
    }

    /* nie … nie */
    var nieCount = roles.filter(function (r) { return r === 'nie'; }).length;
    if (nieCount === 2) {
      var nies = []; roles.forEach(function (r, k) { if (r === 'nie') nies.push(k); });
      if (nies[1] === nies[0] + 1 && nies[1] === n - 1 && it.end) {
        var endW = txt[roles.lastIndexOf(it.end)];
        return 'Both nies are at the end, after ' + endW + '. The first nie belongs earlier, and only the closing nie goes at the very end: ' + sentence(it, ans);
      }
      if (nies[1] === nies[0] + 1) return 'The two nies are next to each other. The first nie comes after the verb, and the closing nie goes at the very end.';
      if (nies[1] !== n - 1) return 'The closing nie isn’t at the end. In Afrikaans the second nie closes the sentence, after everything else' + (it.end ? ', including the verb that went last' : '') + '.';
      var v1i = roles.indexOf('v1');
      if (nies[0] < v1i) return 'The first nie comes before the verb. It belongs after the verb: ' + sentence(it, ans);
    }

    /* verb second (main clause) */
    var v1 = roles.indexOf('v1');
    var verbWord = it.tiles.filter(function (x) { return x[1] === 'v1'; })[0][0];
    if (v1 !== 1) {
      if (v1 === 0) return 'The verb ' + verbWord + ' is first. A statement starts with the verb only in a yes/no question; here the verb comes second.';
      if (roles[0] === 'T' || it.a.length > 1) {
        if (roles[0] === 'T') return 'You started with the time word ' + txt[0] + ', but the verb isn’t second. After a time word, the verb still comes second and the subject moves behind it: ' + sentence(it, ans);
      }
      if (v1 === n - 1 && !it.end) return 'The verb ' + verbWord + ' is at the end. In a statement the verb is the second idea, not the last.';
      return 'The verb ' + verbWord + ' is in position ' + (v1 + 1) + ', not position 2. In a statement the verb is always the second idea.';
    }
    if (it.kind === 'v2' && roles[0] !== 'T' && roles[0] !== 'S') return 'Position 1 holds ' + txt[0] + '. Start with the subject or the time word, then put the verb second.';
    if (it.kind === 'v2' && roles[0] === 'S') return 'Starting with the subject is fine, as long as the verb stays second, but the rest of this sentence isn’t in a correct order. One correct order is ' + sentence(it, ans);

    /* second verb / participle at the end */
    if (it.end) {
      var ei = roles.lastIndexOf(it.end);
      var endWord = txt[ei];
      var closing = roles[n - 1] === 'nie' && nieCount === 2;
      var wantPos = closing ? n - 2 : n - 1;
      if (ei !== wantPos) {
        if (it.kind === 'past') return 'The past participle ' + endWord + ' isn’t at the end. With het, the verb with ge- goes to the end of the sentence' + (closing ? ', just before the closing nie' : '') + '.';
        return 'The second verb ' + endWord + ' isn’t at the end. A second verb goes to the end of the sentence' + (closing ? ', just before the closing nie' : '') + '.';
      }
    }

    /* time · manner · place, and time before place */
    var rank = { T: 1, O: 2, M: 3, P: 4 };
    var seq = [];
    for (i = 2; i < n; i++) if (rank[roles[i]] && !(roles[i] === 'O' && /^(my|jou|u|hom|haar|dit|ons|julle|hulle)$/i.test(txt[i]))) seq.push(i);
    for (i = 0; i < seq.length; i++) for (j = i + 1; j < seq.length; j++) {
      var ra = roles[seq[i]], rb = roles[seq[j]];
      if (rank[ra] > rank[rb] && ra !== rb) {
        var names = { T: 'time', O: 'object', M: 'manner', P: 'place' };
        if ((ra === 'P' && rb === 'T') || (ra === 'M' && rb === 'T') || (ra === 'P' && rb === 'M'))
          return 'The ' + names[ra] + ' (' + txt[seq[i]] + ') comes before the ' + names[rb] + ' (' + txt[seq[j]] + '). After the verb, Afrikaans usually puts time, then manner, then place.';
        return 'The ' + names[ra] + ' (' + txt[seq[i]] + ') and the ' + names[rb] + ' (' + txt[seq[j]] + ') are in the wrong order. After the verb, the usual order is object, then time, manner and place.';
      }
    }
    /* object before place */
    var oi = roles.indexOf('O'), pi = roles.indexOf('P');
    if (oi > 2 && pi > 1 && pi < oi && it.kind !== 'v2') return 'The place (' + txt[pi] + ') comes before the object (' + txt[oi] + '). The object usually comes before the place.';

    /* same words, different grouping */
    var same = txt.slice().sort().join('|') === ansTxt.slice().sort().join('|');
    if (same) return 'Almost: the words are all there, but not in this order. Compare with ' + sentence(it, ans);
    return 'Not quite. Check the order against ' + sentence(it, ans);
  }

  function initBuild() {
    var box = document.querySelector('[data-st-build]');
    if (!box) return;
    var state = load();
    var level = LEVELS.some(function (l) { return l.id === state.level; }) ? state.level : 'starter';
    var idx = 0, placed = [], checked = false, hintStep = 0, hinted = false, missed = false, done = false;
    var tabs = document.querySelector('[data-st-levels]');
    var prog = document.querySelector('[data-st-progress]');

    function list() { return levelItems(level); }
    function solvedCount(lv) { return levelItems(lv).filter(function (it) { return state.solved[it.id]; }).length; }

    function paintTabs() {
      if (!tabs) return;
      tabs.innerHTML = LEVELS.map(function (l) {
        var items = levelItems(l.id);
        var freeN = items.filter(function (it) { return it.free; }).length;
        var lock = (!member && freeN < items.length) ? '<span class="st-lock">Family Club</span>' : '';
        return '<button type="button" class="st-level" role="tab" id="st-tab-' + l.id + '" aria-controls="st-panel" aria-selected="' + (l.id === level) + '" data-level="' + l.id + '" tabindex="' + (l.id === level ? '0' : '-1') + '"><span class="st-level-name">' + esc(l.name) + '</span><span class="st-level-meta">' + solvedCount(l.id) + '/' + items.length + ' solved</span>' + (l.id === 'starter' ? '<span class="st-free">Free</span>' : lock) + '</button>';
      }).join('');
      box.setAttribute('aria-labelledby', 'st-tab-' + level);
      tabs.querySelectorAll('[data-level]').forEach(function (b) {
        b.addEventListener('click', function () { setLevel(b.getAttribute('data-level'), true); });
        b.addEventListener('keydown', function (e) {
          var ids = LEVELS.map(function (l) { return l.id; });
          var k = ids.indexOf(level), nk = -1;
          if (e.key === 'ArrowRight') nk = (k + 1) % ids.length;
          if (e.key === 'ArrowLeft') nk = (k + ids.length - 1) % ids.length;
          if (e.key === 'Home') nk = 0;
          if (e.key === 'End') nk = ids.length - 1;
          if (nk >= 0) { e.preventDefault(); setLevel(ids[nk], true); }
        });
      });
    }
    function paintProgress() {
      if (!prog) return;
      var total = ITEMS.length, all = ITEMS.filter(function (it) { return state.solved[it.id]; }).length;
      prog.textContent = all ? ('Solved on this device: ' + all + ' of ' + total + ' sentences.') : 'No sentences solved on this device yet.';
    }
    function paintMemberNote() {
      var note = document.querySelector('[data-st-access]');
      if (!note) return;
      if (member) note.innerHTML = '<b>Family Club:</b> all three levels are unlocked.';
      else note.innerHTML = '<b>Free taster:</b> all of Starter, plus the original challenges in Building and Stretch. The extra Building and Stretch sentences are part of <a href="/plus/">Kleinspan Family Club</a>.' + (signedIn ? '' : ' <a href="/learn/#/login" data-signin>Already a member? Sign in</a>');
    }
    function setLevel(lv, focus) {
      level = lv; state.level = lv; save(state);
      idx = firstOpen();
      done = false;
      paintTabs(); draw();
      if (focus && tabs) { var t = tabs.querySelector('[data-level="' + lv + '"]'); if (t) t.focus(); }
    }
    function firstOpen() {
      var L = list();
      for (var i = 0; i < L.length; i++) if (unlocked(L[i]) && !state.solved[L[i].id]) return i;
      for (var j = 0; j < L.length; j++) if (unlocked(L[j])) return j;
      return 0;
    }
    function nav() {
      var L = list();
      return '<ol class="st-nav" aria-label="Sentences in this level">' + L.map(function (it, i) {
        var open = unlocked(it);
        var lab = 'Sentence ' + (i + 1) + (state.solved[it.id] ? ', solved' : '') + (open ? '' : ', Family Club');
        return '<li><button type="button" class="st-nav-b' + (i === idx && !done ? ' cur' : '') + (state.solved[it.id] ? ' ok' : '') + (open ? '' : ' locked') + '" data-go="' + i + '" aria-label="' + esc(lab) + '"' + (i === idx && !done ? ' aria-current="step"' : '') + '>' + (state.solved[it.id] ? '✓' : (open ? (i + 1) : '🔒')) + '</button></li>';
      }).join('') + '</ol>';
    }
    function bindNav() {
      box.querySelectorAll('[data-go]').forEach(function (b) {
        b.addEventListener('click', function () { idx = +b.getAttribute('data-go'); done = false; draw(); var q = box.querySelector('.prac-q'); if (q) q.focus(); });
      });
    }
    function levelInfo() {
      var l = LEVELS.filter(function (x) { return x.id === level; })[0];
      return '<p class="fine muted st-level-desc">' + esc(l.desc) + '</p>';
    }

    function draw() {
      checked = false; placed = []; hintStep = 0; hinted = false; missed = false;
      var L = list();
      if (done) { drawDone(); return; }
      var it = L[idx];
      var h = nav() + levelInfo();
      if (!unlocked(it)) {
        h += '<div class="st-gate" data-st-gate><p><b>This sentence is part of Kleinspan Family Club.</b></p><p>Family Club unlocks every Building and Stretch sentence, with the same hints and explanations. The free taster stays free.</p><p class="pr-acts"><a class="btn rose" href="/plus/">See Family Club</a>' + (signedIn ? '' : ' <a class="btn soft" href="/learn/#/login" data-signin>Already a member? Sign in</a>') + '</p></div>';
        box.innerHTML = h; bindNav();
        return;
      }
      var pool = shuffle(it.tiles.length, idx + level.length + 3);
      h += '<p class="prac-top muted">Sentence ' + (idx + 1) + ' of ' + L.length + ' · ' + esc(LEVELS.filter(function (x) { return x.id === level; })[0].name) + (it.free ? ' · Free' : ' · Family Club') + '</p>';
      h += '<p class="prac-q" tabindex="-1">Build: <b>“' + esc(it.en) + '”</b></p>';
      h += '<div class="st-slots-hint" data-st-slots aria-hidden="true" hidden></div>';
      h += '<div class="st-bar" data-st-bar role="group" aria-label="Your sentence" aria-live="polite"></div>';
      h += '<p class="fine muted st-hint">Tap a tile to add it. Tap a tile in your sentence to take it out.</p>';
      h += '<div class="st-pool" data-st-pool role="group" aria-label="Word tiles"></div>';
      h += '<div class="pr-acts st-acts"><button type="button" class="btn rose" data-st-check>Check</button><button type="button" class="btn soft" data-st-hint aria-describedby="st-hint-out">Hint</button><button type="button" class="btn soft" data-st-reset>Reset</button></div>';
      h += '<div id="st-hint-out" class="st-hint-out" data-st-hint-out aria-live="polite"></div>';
      h += '<div data-st-fb aria-live="polite"></div>';
      box.innerHTML = h;
      box._pool = pool;
      bindNav();
      render();
      box.querySelector('[data-st-check]').addEventListener('click', check);
      box.querySelector('[data-st-hint]').addEventListener('click', hint);
      box.querySelector('[data-st-reset]').addEventListener('click', function () { placed = []; checked = false; box.querySelector('[data-st-fb]').innerHTML = ''; render(); });
    }

    function drawDone() {
      var L = list();
      var open = L.filter(unlocked);
      var solved = open.filter(function (it) { return state.solved[it.id]; }).length;
      var locked = L.length - open.length;
      var h = nav() + '<div class="pr-done" data-st-done><p class="pr-big" data-st-score>' + solved + ' / ' + open.length + '</p><p>sentences solved in ' + esc(LEVELS.filter(function (x) { return x.id === level; })[0].name) + '.</p>';
      if (locked) h += '<p class="muted">' + locked + ' more ' + (locked === 1 ? 'sentence is' : 'sentences are') + ' part of Kleinspan Family Club. <a href="/plus/">See Family Club</a></p>';
      h += '<div class="pr-acts"><button type="button" class="btn rose" data-st-restart>Practise this level again</button><a class="btn soft" href="/phrases/afrikaans-word-order.html">Read the word-order guide</a></div></div>';
      box.innerHTML = h;
      bindNav();
      box.querySelector('[data-st-restart]').addEventListener('click', function () { done = false; idx = 0; if (!unlocked(list()[0])) idx = firstOpen(); draw(); });
    }

    function target() {
      /* accepted order that best matches what is already placed */
      var it = list()[idx];
      var best = it.a[0], bestN = -1;
      it.a.forEach(function (a) {
        var k = 0; while (k < placed.length && k < a.length && low(it.tiles[a[k]][0]) === low(it.tiles[placed[k]][0])) k++;
        if (k > bestN) { bestN = k; best = a; }
      });
      return { order: best, match: bestN };
    }

    function render() {
      var it = list()[idx];
      var bar = box.querySelector('[data-st-bar]');
      if (!bar) return;
      var tg = target();
      if (!placed.length) bar.innerHTML = '<span class="st-empty muted">Your sentence appears here…</span>';
      else bar.innerHTML = placed.map(function (ti, pos) {
        var role = it.tiles[ti][1];
        var hv = (hintStep >= 1 && role === 'v1') ? ' hint-verb' : '';
        var shownTile = tileCase(it.tiles[ti][0], pos);
        return '<button type="button" class="st-tile in-bar' + (checked ? ' r-' + role : '') + hv + '" data-pos="' + pos + '" lang="af" aria-label="Remove ' + esc(shownTile) + (hv ? ' (verb)' : '') + '"><span class="st-slotno" aria-hidden="true">' + (pos + 1) + '</span>' + esc(shownTile) + (checked ? '<span class="st-role">' + esc(ROLES[role].label) + '</span>' : '') + '</button>';
      }).join(' ');
      var nextTi = -1;
      if (hintStep >= 2) {
        var want = tg.match === placed.length ? tg.order[placed.length] : tg.order[0];
        if (want != null && placed.indexOf(want) < 0) nextTi = want;
        else {
          /* the wanted tile is already placed elsewhere: point to the first tile of the answer not yet placed */
          for (var q = 0; q < tg.order.length; q++) if (placed.indexOf(tg.order[q]) < 0) { nextTi = tg.order[q]; break; }
        }
      }
      var poolEl = box.querySelector('[data-st-pool]');
      poolEl.innerHTML = box._pool.filter(function (ti) { return placed.indexOf(ti) < 0; }).map(function (ti) {
        var role = it.tiles[ti][1];
        var hv = (hintStep >= 1 && role === 'v1') ? ' hint-verb' : '';
        var nx = ti === nextTi ? ' hint-next' : '';
        return '<button type="button" class="st-tile' + hv + nx + '" data-ti="' + ti + '" lang="af"' + (hv ? ' aria-label="' + esc(it.tiles[ti][0]) + ' (verb)"' : '') + (nx ? ' aria-label="' + esc(it.tiles[ti][0]) + ' (next word)"' : '') + '>' + esc(it.tiles[ti][0]) + (nx ? '<span class="st-role">next</span>' : (hv ? '<span class="st-role">verb</span>' : '')) + '</button>';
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

    function hint() {
      var it = list()[idx];
      var out = box.querySelector('[data-st-hint-out]');
      hinted = true;
      if (hintStep === 0) {
        hintStep = 1;
        var verb = it.tiles.filter(function (x) { return x[1] === 'v1'; })[0][0];
        var msg;
        if (it.sub) msg = 'Hint 1: the verb of the main part is <b lang="af">' + esc(verb) + '</b>, in position 2. After <b lang="af">' + esc(it.tiles.filter(function (x) { return x[1] === 'C'; })[0][0]) + '</b>, the other verb goes to the end.';
        else msg = 'Hint 1: the verb is <b lang="af">' + esc(verb) + '</b>. In a statement it goes in position 2.';
        out.innerHTML = '<p class="st-hint-msg" data-hint-step="1">' + msg + ' Tap Hint again to see the next word.</p>';
      } else {
        hintStep = 2;
        var tg = target();
        if (placed.length >= it.tiles.length) out.innerHTML = '<p class="st-hint-msg" data-hint-step="2">All tiles are placed. Tap Check to see how you did.</p>';
        else if (tg.match < placed.length) out.innerHTML = '<p class="st-hint-msg" data-hint-step="2">Hint 2: your sentence starts differently from the correct order. A correct order starts with <b lang="af">' + esc(cap(it.tiles[tg.order[0]][0])) + '</b>.</p>';
        else out.innerHTML = '<p class="st-hint-msg" data-hint-step="2">Hint 2: the next word is <b lang="af">' + esc(tileCase(it.tiles[tg.order[placed.length]][0], placed.length)) + '</b>.</p>';
      }
      render();
    }

    function check() {
      var it = list()[idx];
      var fb = box.querySelector('[data-st-fb]');
      if (placed.length !== it.tiles.length) {
        fb.innerHTML = '<p class="prac-fb no">Use all ' + it.tiles.length + ' tiles first (' + placed.length + ' placed).</p>';
        return;
      }
      var placedText = placed.map(function (i) { return low(it.tiles[i][0]); }).join(' ');
      var goodOrder = null;
      it.a.forEach(function (a) { if (!goodOrder && a.map(function (i) { return low(it.tiles[i][0]); }).join(' ') === placedText) goodOrder = a; });
      var good = !!goodOrder;
      checked = true;
      if (good) {
        var prev = state.solved[it.id];
        if (!prev) state.solved[it.id] = { first: !missed && !hinted, hints: hinted ? hintStep : 0, t: Date.now() };
        save(state);
      } else missed = true;
      render();
      var shown = good ? placed : it.a[0];
      var h = '<div class="tool-result ' + (good ? 'ok' : 'no') + '" data-st-outcome="' + (good ? 'right' : 'wrong') + '">';
      if (good) {
        h += '<p class="tr-title">✓ Reg so! <span lang="af">' + esc(sentence(it, placed)) + '</span></p>';
      } else {
        h += '<p class="tr-title">✗ Not quite. <span lang="af">' + esc(sentence(it, placed)) + '</span></p>';
        h += '<p class="tr-mistake" data-st-mistake>' + esc(diagnose(it, placed)) + '</p>';
        h += '<p class="tr-sugg">One correct order: <b lang="af">' + esc(sentence(it, it.a[0])) + '</b></p>';
      }
      h += '<div class="st-break">' + shown.map(function (ti, pos) { return pill(tileCase(it.tiles[ti][0], pos), it.tiles[ti][1]); }).join('') + '</div>';
      h += '<p class="tr-rule" data-st-why><b>Why:</b> ' + esc(it.why) + '</p>';
      if (it.audio) h += '<p><button type="button" class="btn soft st-hear" data-st-hear="' + esc(it.audio) + '" aria-label="Hear the sentence: ' + esc(sentence(it, it.a[0])) + '">▶ Hear it</button> <span class="fine muted">AI-generated voice</span></p>';
      h += '<p class="fine muted">From the ' + esc(it.src) + '.</p>';
      h += '</div>';
      var last = idx >= list().length - 1;
      h += '<div class="pr-acts"><button type="button" class="btn rose" data-st-next>' + (last ? 'See my progress' : 'Next sentence') + '</button>' + (good ? '' : '<button type="button" class="btn soft" data-st-retry>Try again</button>') + '</div>';
      fb.innerHTML = h;
      var hear = fb.querySelector('[data-st-hear]');
      if (hear) hear.addEventListener('click', function () { playClip(hear.getAttribute('data-st-hear'), hear); });
      fb.querySelector('[data-st-next]').addEventListener('click', function () {
        var L = list();
        if (last) { done = true; draw(); paintTabs(); paintProgress(); return; }
        idx++; draw(); paintTabs(); paintProgress();
        var q = box.querySelector('.prac-q') || box.querySelector('[data-st-gate]'); if (q && q.focus) q.focus();
      });
      var retry = fb.querySelector('[data-st-retry]');
      if (retry) retry.addEventListener('click', function () { placed = []; checked = false; fb.innerHTML = ''; render(); var f = box.querySelector('[data-st-pool] [data-ti]'); if (f) f.focus(); });
      paintTabs(); paintProgress();
    }

    paintTabs(); paintProgress(); paintMemberNote();
    idx = firstOpen();
    draw();
    checkMember(function () {
      document.documentElement.classList.toggle('st-member', member);
      paintTabs(); paintMemberNote();
      if (!done && list()[idx] && !unlocked(list()[idx])) { idx = firstOpen(); }
      if (!done) draw();
    });
    var reset = document.querySelector('[data-st-clear-progress]');
    if (reset) reset.addEventListener('click', function () {
      state.solved = {}; save(state); paintTabs(); paintProgress(); done = false; idx = firstOpen(); draw();
      reset.textContent = 'Progress cleared';
    });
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

  window.KleinspanStompi = { items: ITEMS, presets: PRESETS, levels: LEVELS, diagnose: diagnose };
  function boot() { initBuild(); initSandbox(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

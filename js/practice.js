/* Kleinspan practice hub (/practice/). Batch 3. Static, $0 cost, localStorage only.
   Data: /practice/vocab.json (built from the free daily lessons' word lists and public Hettie audio packs,
   plus grammar examples from the word-order and nie…nie phrase guides). Audio packs are base64 MP3 JSON,
   the same format the lesson pages and phrase guides already use. Spaced repetition: window.KleinspanSRS (js/srs.js). */
(function(){
  'use strict';
  var S=window.KleinspanSRS;
  var $=function(s,r){return (r||document).querySelector(s)}, $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  /* Anonymous practice-session counts (2 Jan 2027): POST only an allow-listed event name, same as daily.js. No IDs, no personal data. */
  var EVOK={practice_srs_start:1,practice_srs_done:1,practice_listen_start:1,practice_listen_done:1,practice_challenge_start:1,practice_challenge_done:1};
  function track(name){ if(!EVOK[name]) return; try{ fetch('https://kleinspan-api.holowise.workers.dev/event',{method:'POST',body:'{"e":"'+name+'"}',headers:{'Content-Type':'text/plain'},keepalive:true,credentials:'omit'}).catch(function(){}); }catch(x){} }
  var PLAY='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>';
  if(!S){ var m=$('#main'); if(m){ var p=document.createElement('p'); p.className='wrap'; p.textContent='Practice could not load. Please refresh the page.'; } return; }

  /* ---------- data + audio ---------- */
  var DATA=null, WORDS=[], BYKEY={};
  var packs={};
  function getPack(u){ if(!packs[u]) packs[u]=fetch(u).then(function(r){ if(!r.ok) throw new Error('audio'); return r.json(); }).catch(function(e){ delete packs[u]; throw e; }); return packs[u]; }
  var au=new Audio(), rate=1;
  try{ au.preservesPitch=true }catch(e){}
  function play(pack,clip,note){
    if(!pack||!clip) return Promise.resolve(false);
    return getPack(pack).then(function(p){
      var b=(p&&p.clips&&p.clips[clip])||(p&&p[clip]);
      if(!b||typeof b!=='string') throw new Error('clip');
      try{ au.pause() }catch(e){}
      au.src='data:'+((p&&p.type)||'audio/mpeg')+';base64,'+b; au.playbackRate=rate;
      var q=au.play(); if(q&&q.catch) q.catch(function(){ if(note) note.textContent='Tap play again to hear Hettie.'; });
      return true;
    }).catch(function(){ if(note) note.textContent='Sorry, the audio didn’t load. Try again.'; return false; });
  }
  function setRate(r){ rate=r; au.playbackRate=r; $$('.pr-rate [data-rate]').forEach(function(b){ b.setAttribute('aria-checked',+b.getAttribute('data-rate')===r?'true':'false'); }); }
  $$('.pr-rate [data-rate]').forEach(function(b){
    if(!b.querySelector('.rx')){ var rt=+b.getAttribute('data-rate'); var sp=document.createElement('span'); sp.className='rx'; sp.setAttribute('aria-hidden','true'); sp.textContent=(rt===1?'1.0':String(rt))+'×'; b.appendChild(sp); }
    b.addEventListener('click',function(){ setRate(+b.getAttribute('data-rate')); });
  });
  function shuffle(a){ a=a.slice(); for(var i=a.length-1;i>0;i--){ var j=Math.floor(Math.random()*(i+1)); var t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
  function fmtDays(n){ n=Math.round(n||0); return n===1?'1 day':n+' days'; }

  function loadData(){
    return fetch('/practice/vocab.json').then(function(r){ if(!r.ok) throw new Error('data'); return r.json(); }).then(function(j){
      DATA=j; WORDS=[]; BYKEY={};
      (j.topics||[]).forEach(function(t){ (t.words||[]).forEach(function(w){
        var o={ key:t.slug+'|'+w.id, slug:t.slug, id:w.id, af:w.af, en:w.en, topic:t.title, topicEn:t.en, pack:w.clip?t.pack:null, clip:w.clip||null };
        WORDS.push(o); BYKEY[o.key]=o;
      }); });
    });
  }
  function audioFor(w){ var b=BYKEY[w.key]; if(b&&b.clip) return {pack:b.pack,clip:b.clip}; if(w.slug&&w.id&&w.slug.indexOf('/')<0) return null; return null; }

  /* ---------- header stats ---------- */
  function paintStats(){
    var el=$('[data-pr-stats]'); if(!el) return;
    var s=S.stats(), c=S.challengeToday();
    el.innerHTML='<span class="pr-chip"><b>'+s.due+'</b> due</span><span class="pr-chip"><b>'+s.learning+'</b> learning</span><span class="pr-chip"><b>'+s.mastered+'</b> mastered</span>'+
      '<span class="pr-chip'+(c&&c.done?' is-done':'')+'">'+(c&&c.done?'<b aria-hidden="true">★</b> Challenge done · '+c.score+'/'+c.total:'Daily challenge ready')+'</span>';
  }

  /* ---------- tabs ---------- */
  var MODES=['srs','listen','challenge'];
  function modeFromHash(){ var h=(location.hash||'').replace('#',''); return MODES.indexOf(h)>=0?h:'srs'; }
  function showMode(mode,focus){
    MODES.forEach(function(m){
      var t=$('#tab-'+m), p=$('#panel-'+m), on=m===mode;
      t.setAttribute('aria-selected',on?'true':'false'); t.tabIndex=on?0:-1;
      p.hidden=!on;
    });
    if(focus) $('#tab-'+mode).focus();
    if(!DATA) return;
    if(mode==='srs'&&!srs.started) startSRS();
    if(mode==='listen'&&!listen.started) startListen();
    if(mode==='challenge'&&!chal.started) startChallenge();
  }
  $$('.pr-tabs [data-mode]').forEach(function(b){
    b.addEventListener('click',function(){ var m=b.getAttribute('data-mode'); if(location.hash!=='#'+m) history.replaceState(null,'','#'+m); showMode(m); });
    b.addEventListener('keydown',function(e){
      var i=MODES.indexOf(b.getAttribute('data-mode')), n=null;
      if(e.key==='ArrowRight') n=MODES[(i+1)%3]; else if(e.key==='ArrowLeft') n=MODES[(i+2)%3]; else if(e.key==='Home') n=MODES[0]; else if(e.key==='End') n=MODES[2];
      if(n){ e.preventDefault(); history.replaceState(null,'','#'+n); showMode(n,true); }
    });
  });
  window.addEventListener('hashchange',function(){ showMode(modeFromHash()); });

  function topicOptions(sel,withDue){
    var h=withDue?'<option value="due">Due &amp; missed words first</option>':'<option value="all">All free lessons</option>';
    (DATA.topics||[]).forEach(function(t){ h+='<option value="'+esc(t.slug)+'">'+esc(t.title)+' · '+esc(t.en)+'</option>'; });
    sel.innerHTML=h;
  }

  /* ---------- SRS flashcards ---------- */
  var srs={started:false,queue:[],i:0,flipped:false,done:0,topic:'due',session:[]};
  function buildQueue(topic){
    var tracked={}; S.all().forEach(function(w){ tracked[w.key]=w; });
    var q=[], seen={};
    function push(w){ if(!seen[w.key]){ seen[w.key]=1; q.push(w); } }
    if(topic==='due'){
      S.due().forEach(function(w){ var b=BYKEY[w.key]; push({key:w.key,slug:w.slug,id:w.id,af:w.af,en:w.en,topic:b?b.topic:(w.slug||''),pack:b?b.pack:null,clip:b?b.clip:null,why:b?'due':'due'}); });
      // then words being learned that aren't due yet, then new words
      WORDS.filter(function(w){ var t=tracked[w.key]; return t&&t.status==='learning'; }).forEach(push);
      shuffle(WORDS.filter(function(w){ var t=tracked[w.key]; return !t||t.status==='new'; })).forEach(push);
      WORDS.filter(function(w){ var t=tracked[w.key]; return t&&t.status==='mastered'; }).forEach(push);
      return q.slice(0,20);
    }
    var pool=WORDS.filter(function(w){ return topic==='all'||w.slug===topic; });
    pool.filter(function(w){ var t=tracked[w.key]; return t&&t.status==='due'; }).forEach(push);
    pool.filter(function(w){ var t=tracked[w.key]; return t&&t.status==='learning'; }).forEach(push);
    shuffle(pool.filter(function(w){ var t=tracked[w.key]; return !t||t.status==='new'; })).forEach(push);
    pool.filter(function(w){ var t=tracked[w.key]; return t&&t.status==='mastered'; }).forEach(push);
    return q;
  }
  function startSRS(){
    srs.started=true;
    var sel=$('[data-srs-topic]'); if(!sel.options.length) topicOptions(sel,true);
    srs.topic=sel.value||'due';
    srs.queue=buildQueue(srs.topic); srs.i=0; srs.done=0; srs.session=[]; srs.counted=false; srs.doneCounted=false;
    renderCard();
  }
  function statusLabel(k){ var t=null; S.all().forEach(function(w){ if(w.key===k) t=w; }); if(!t||t.status==='new') return 'New'; return {due:'Due',learning:'Learning',mastered:'Mastered'}[t.status]||'New'; }
  function renderCard(){
    var box=$('[data-srs-box]');
    if(srs.i>=srs.queue.length){
      if(srs.counted&&srs.done&&!srs.doneCounted){ srs.doneCounted=true; track('practice_srs_done'); }
      box.innerHTML='<div class="pr-done"><p class="pr-big">'+(srs.done?'Round finished. Baie goed!':'No cards here yet.')+'</p>'+
        '<p class="muted">'+(srs.done?'You reviewed '+srs.done+' card'+(srs.done===1?'':'s')+'. ':'')+'Cards you mark <b>Again</b> come back tomorrow, or sooner if you missed them in a lesson.</p>'+
        '<div class="pr-acts"><button class="btn rose" type="button" data-srs-restart>Start another round</button><a class="btn soft" href="/dashboard/">See your dashboard</a></div></div>';
      $('[data-srs-restart]',box).addEventListener('click',startSRS);
      paintStats(); return;
    }
    var w=srs.queue[srs.i]; srs.flipped=false;
    var hasAudio=!!(w.pack&&w.clip);
    box.innerHTML='<div class="prac-top"><span>Card '+(srs.i+1)+' of '+srs.queue.length+'</span><span class="prac-bar" aria-hidden="true"><i style="width:'+(srs.i/srs.queue.length*100)+'%"></i></span></div>'+
      '<div class="fc" data-fc>'+
      '<button type="button" class="fc-card" data-flip aria-pressed="false">'+
      '<span class="fc-tag">'+esc(statusLabel(w.key))+(w.topic?' · '+esc(w.topic):'')+'</span>'+
      '<span class="fc-af" lang="af">'+esc(w.af)+'</span>'+
      '<span class="fc-en" data-fc-en hidden>'+esc(w.en)+'</span>'+
      '<span class="fc-hint" data-fc-hint>Tap to flip</span></button></div>'+
      '<div class="pr-audio">'+(hasAudio?'<button class="prac-listen" type="button" data-fc-play>'+PLAY+' Hear Hettie</button>':'<span class="muted fine">No audio clip for this word.</span>')+'<span class="fine muted" data-audio-note role="status"></span></div>'+
      '<div class="fc-grades" data-grades hidden role="group" aria-label="How well did you know it?">'+
      '<button type="button" class="fc-grade again" data-rate-srs="again"><b>Again</b><span>1 day</span></button>'+
      '<button type="button" class="fc-grade good" data-rate-srs="good"><b>Good</b><span>3 days+</span></button>'+
      '<button type="button" class="fc-grade easy" data-rate-srs="easy"><b>Easy</b><span>7 days+</span></button></div>'+
      '<p class="prac-fb" data-fc-fb role="status" aria-live="polite"></p>';
    var flip=$('[data-flip]',box);
    flip.addEventListener('click',function(){
      if(!srs.counted){ srs.counted=true; track('practice_srs_start'); }
      srs.flipped=!srs.flipped;
      $('[data-fc-en]',box).hidden=!srs.flipped; $('[data-fc-hint]',box).textContent=srs.flipped?'Tap to hide':'Tap to flip';
      flip.setAttribute('aria-pressed',srs.flipped?'true':'false');
      flip.classList.toggle('flipped',srs.flipped);
      $('[data-grades]',box).hidden=false;
    });
    var pb=$('[data-fc-play]',box); if(pb) pb.addEventListener('click',function(){ play(w.pack,w.clip,$('[data-audio-note]',box)); });
    $$('[data-rate-srs]',box).forEach(function(b){
      b.addEventListener('click',function(){
        var r=b.getAttribute('data-rate-srs');
        var rec=S.rate(w.key,r,{af:w.af,en:w.en,slug:w.slug,id:w.id});
        srs.done++;
        var fb=$('[data-fc-fb]',box);
        srs.i++;
        renderCard();
        var f2=$('[data-fc-fb]',$('[data-srs-box]'));
        if(f2&&rec){ f2.textContent=(r==='again'?'Again: ':'Next review in '+fmtDays(rec.intervalDays)+'. ')+(r==='again'?'back in 1 day.':'')+' '; f2.textContent=f2.textContent.trim(); }
        var nx=$('[data-flip]',$('[data-srs-box]'))||$('[data-srs-restart]',$('[data-srs-box]')); if(nx) nx.focus({preventScroll:true});
      });
    });
  }
  $('[data-srs-topic]').addEventListener('change',startSRS);

  /* ---------- listening drill ---------- */
  var listen={started:false,topic:'all',q:null,n:0,right:0};
  function startListen(){
    listen.started=true;
    var sel=$('[data-listen-topic]'); if(!sel.options.length) topicOptions(sel,false);
    listen.topic=sel.value||'all';
    nextListen();
  }
  function nextListen(){
    var pool=WORDS.filter(function(w){ return w.clip&&(listen.topic==='all'||w.slug===listen.topic); });
    var box=$('[data-listen-box]');
    if(pool.length<4){ box.innerHTML='<p class="muted">Not enough audio words in this topic. Choose another topic.</p>'; return; }
    // prefer due words
    var dueKeys={}; S.due().forEach(function(w){ dueKeys[w.key]=1; });
    var duePool=pool.filter(function(w){ return dueKeys[w.key]; });
    var it=(duePool.length&&Math.random()<0.6)?shuffle(duePool)[0]:shuffle(pool)[0];
    var same=shuffle(pool.filter(function(x){ return x!==it&&x.slug===it.slug&&x.af!==it.af; }));
    var others=same.concat(shuffle(pool.filter(function(x){ return x!==it&&x.slug!==it.slug&&x.af!==it.af; })));
    var opts=shuffle([it].concat(others.slice(0,3)));
    listen.q={it:it,opts:opts};
    box.innerHTML='<div class="prac-top"><span>Listening drill'+(listen.n?' · '+listen.right+' of '+listen.n+' right this session':'')+'</span></div>'+
      '<p class="prac-q">Listen and pick the word</p><p class="prac-hint">Tap play, then choose what Hettie said.</p>'+
      '<div class="pr-audio"><button class="prac-listen" type="button" data-l-play>'+PLAY+' Play the word</button><span class="fine muted" data-audio-note role="status"></span></div>'+
      '<div class="opts pr-opts4" role="group" aria-label="Answers">'+opts.map(function(o,i){ return '<button class="opt" type="button" data-i="'+i+'" lang="af">'+esc(o.af)+'</button>'; }).join('')+'</div>'+
      '<p class="prac-fb" role="status" aria-live="polite"></p>';
    $('[data-l-play]',box).addEventListener('click',function(){ if(!listen.counted){ listen.counted=true; track('practice_listen_start'); } play(it.pack,it.clip,$('[data-audio-note]',box)); });
    $$('.opt',box).forEach(function(b){
      b.addEventListener('click',function(){
        var o=opts[+b.getAttribute('data-i')], ok=o===it, fb=$('.prac-fb',box);
        $$('.opt',box).forEach(function(x){ x.disabled=true; if(opts[+x.getAttribute('data-i')]===it) x.classList.add('right'); });
        listen.n++; if(ok) listen.right++;
        if(!listen.counted){ listen.counted=true; track('practice_listen_start'); }
        if(listen.n===5&&!listen.doneCounted){ listen.doneCounted=true; track('practice_listen_done'); }
        S.recordAnswer(it.slug,it,ok);
        if(ok){ fb.className='prac-fb ok'; fb.innerHTML='<span class="fb-ic" aria-hidden="true">✓</span> Mooi so! Hettie said <span lang="af">'+esc(it.af)+'</span> ('+esc(it.en)+').'; }
        else { b.classList.add('wrong'); fb.className='prac-fb no'; fb.innerHTML='<span class="fb-ic" aria-hidden="true">✗</span> Not quite: Hettie said <b lang="af">'+esc(it.af)+'</b> ('+esc(it.en)+'). It’s now due for review.'; }
        play(it.pack,it.clip,null);
        var n=document.createElement('button'); n.type='button'; n.className='btn prac-next'; n.textContent='Next word';
        n.addEventListener('click',function(){ nextListen(); var f=$('[data-l-play]',box); if(f) f.focus({preventScroll:true}); });
        box.appendChild(n); n.focus({preventScroll:true});
        paintStats();
      });
    });
  }
  $('[data-listen-topic]').addEventListener('change',function(){ listen.topic=this.value; nextListen(); });

  /* ---------- daily challenge ---------- */
  var chal={started:false,qs:[],k:0,score:0,answers:[]};
  function buildChallenge(){
    var day=S.dayKey(), rand=S.rng(S.seedFrom('kleinspan-challenge-'+day));
    var sh=function(a){ return S.seededShuffle(a,rand); };
    var vocab=sh(WORDS), audio=sh(WORDS.filter(function(w){ return w.clip; }));
    var gram=sh(DATA.grammar||[]);
    var qs=[];
    function meaning(w){
      var pool=vocab.filter(function(x){ return x.en!==w.en&&x.slug===w.slug; });
      if(pool.length<3) pool=pool.concat(vocab.filter(function(x){ return x.en!==w.en&&x.slug!==w.slug; }));
      var opts=sh([w.en].concat(pool.slice(0,3).map(function(x){ return x.en; })));
      return {type:'vocab',w:w,prompt:'What does <span lang="af">'+esc(w.af)+'</span> mean?',opts:opts,answer:w.en,afOpts:false};
    }
    function listening(w){
      var pool=audio.filter(function(x){ return x!==w&&x.af!==w.af&&x.slug===w.slug; });
      if(pool.length<3) pool=pool.concat(audio.filter(function(x){ return x!==w&&x.af!==w.af&&x.slug!==w.slug; }));
      var opts=sh([w.af].concat(pool.slice(0,3).map(function(x){ return x.af; })));
      return {type:'listen',w:w,prompt:'Listen and pick the word Hettie says.',opts:opts,answer:w.af,afOpts:true,pack:w.pack,clip:w.clip};
    }
    function grammar(g){
      return {type:'grammar',prompt:esc(g.q),opts:sh([g.a].concat(g.o)),answer:g.a,afOpts:true,why:g.why,pack:g.pack,clip:g.clip,src:g.src};
    }
    qs.push(meaning(vocab[0]));
    qs.push(listening(audio[0]));
    qs.push(grammar(gram[0]));
    qs.push(meaning(vocab[1]));
    qs.push(listening(audio[1]));
    return {day:day,qs:sh(qs)};
  }
  function startChallenge(){
    chal.started=true;
    var box=$('[data-challenge-box]'), today=S.challengeToday();
    if(today&&today.done){ renderChallengeDone(today,true); return; }
    var b=buildChallenge(); chal.day=b.day; chal.qs=b.qs; chal.k=0; chal.score=0; chal.answers=[];
    box.innerHTML='<div class="ch-intro"><p class="pr-big">Ready for today’s challenge?</p><p class="muted">5 questions · takes about two minutes · finish it to earn today’s badge and keep your streak.</p>'+
      '<button class="btn rose" type="button" data-ch-start>Start today’s challenge</button></div>';
    $('[data-ch-start]',box).addEventListener('click',function(){ track('practice_challenge_start'); renderChallenge(); });
  }
  function renderChallenge(){
    var box=$('[data-challenge-box]');
    if(chal.k>=chal.qs.length){
      var res=S.challengeComplete(chal.score,chal.qs.length);
      renderChallengeDone(res,false); paintStats(); return;
    }
    var q=chal.qs[chal.k];
    var kind={vocab:'Word meaning',listen:'Listening',grammar:'Grammar'}[q.type];
    var audioBtn=q.clip?'<div class="pr-audio"><button class="prac-listen" type="button" data-ch-play>'+PLAY+' '+(q.type==='listen'?'Play the word':'Hear the answer after you choose')+'</button>'+
      '<span class="seg pr-rate pr-rate-inline" role="radiogroup" aria-label="Playback speed"><button type="button" role="radio" aria-checked="'+(rate===1)+'" data-rate="1"><span class="rx" aria-hidden="true">1.0×</span>Normal</button><button type="button" role="radio" aria-checked="'+(rate!==1)+'" data-rate="0.75"><span class="rx" aria-hidden="true">0.75×</span>Slow</button></span>'+
      '<span class="fine muted" data-audio-note role="status"></span></div>':'';
    if(q.type==='listen') audioBtn=audioBtn.replace('Hear the answer after you choose','');
    box.innerHTML='<div class="prac-top"><span>Question '+(chal.k+1)+' of '+chal.qs.length+' · '+kind+'</span><span class="prac-bar" aria-hidden="true"><i style="width:'+(chal.k/chal.qs.length*100)+'%"></i></span></div>'+
      '<p class="prac-q">'+q.prompt+'</p>'+(q.type==='listen'?audioBtn.replace('Hear the answer after you choose',''):'')+
      '<div class="opts pr-opts4" role="group" aria-label="Answers">'+q.opts.map(function(o,i){ return '<button class="opt" type="button" data-i="'+i+'"'+(q.afOpts?' lang="af"':'')+'>'+esc(o)+'</button>'; }).join('')+'</div>'+
      '<p class="prac-fb" role="status" aria-live="polite"></p>';
    $$('.pr-rate-inline [data-rate]',box).forEach(function(b){ b.addEventListener('click',function(){ setRate(+b.getAttribute('data-rate')); }); });
    var pb=$('[data-ch-play]',box); if(pb&&q.type==='listen') pb.addEventListener('click',function(){ play(q.pack,q.clip,$('[data-audio-note]',box)); });
    $$('.opt',box).forEach(function(b){
      b.addEventListener('click',function(){
        var o=q.opts[+b.getAttribute('data-i')], ok=o===q.answer, fb=$('.prac-fb',box);
        $$('.opt',box).forEach(function(x){ x.disabled=true; if(q.opts[+x.getAttribute('data-i')]===q.answer) x.classList.add('right'); });
        if(ok) chal.score++;
        chal.answers.push({type:q.type,ok:ok});
        if(q.w) S.recordAnswer(q.w.slug,q.w,ok);
        if(ok){ fb.className='prac-fb ok'; fb.innerHTML='<span class="fb-ic" aria-hidden="true">✓</span> Mooi so!'+(q.w?' <span lang="af">'+esc(q.w.af)+'</span> means '+esc(q.w.en)+'.':''); }
        else { b.classList.add('wrong'); fb.className='prac-fb no'; fb.innerHTML='<span class="fb-ic" aria-hidden="true">✗</span> Not quite: the answer is <b'+(q.afOpts?' lang="af"':'')+'>'+esc(q.answer)+'</b>.'; }
        if(q.why) fb.innerHTML+=' <span class="ch-why">'+esc(q.why)+'</span>';
        if(q.clip&&q.type!=='listen'){ var hb=document.createElement('button'); hb.type='button'; hb.className='prac-listen ch-hear'; hb.innerHTML=PLAY+' Hear Hettie'; hb.addEventListener('click',function(){ play(q.pack,q.clip,null); }); fb.appendChild(document.createElement('br')); fb.appendChild(hb); }
        if(q.clip) play(q.pack,q.clip,null);
        var n=document.createElement('button'); n.type='button'; n.className='btn prac-next'; n.textContent=chal.k+1<chal.qs.length?'Next question':'See your result';
        n.addEventListener('click',function(){ chal.k++; renderChallenge(); var f=$('button',box); if(f) f.focus({preventScroll:true}); });
        box.appendChild(n); n.focus({preventScroll:true});
      });
    });
  }
  function renderChallengeDone(res,already){
    if(!already&&!chal.doneCounted){ chal.doneCounted=true; track('practice_challenge_done'); }
    var box=$('[data-challenge-box]'), total=res.total||5, sc=res.score||0;
    var msg=sc===total?'Perfect score!':sc>=total-2?'Lekker! Solid work today.':'Good effort. Review the words you missed with the flashcards.';
    box.innerHTML='<div class="pr-done ch-done"><p class="ch-badge" data-ch-badge><span aria-hidden="true">★</span> Daily Challenge badge earned</p>'+
      '<p class="pr-big" data-ch-score>'+sc+' of '+total+' right</p><p class="muted">'+(already?'You’ve already finished today’s challenge. ':'')+msg+' A new challenge unlocks tomorrow.</p>'+
      '<p class="muted fine">Daily Challenge badges so far: '+S.badges()+'</p>'+
      '<div class="pr-acts"><a class="btn rose" href="/dashboard/">See your dashboard</a><button class="btn soft" type="button" data-ch-cards>Review flashcards</button></div></div>';
    $('[data-ch-cards]',box).addEventListener('click',function(){ history.replaceState(null,'','#srs'); showMode('srs'); startSRS(); });
  }

  /* ---------- boot ---------- */
  loadData().then(function(){
    paintStats();
    if(!srs.started) startSRS();
    if(!listen.started) startListen();
    if(!chal.started) startChallenge();
    showMode(modeFromHash());
  }).catch(function(){
    $$('[data-srs-box],[data-listen-box],[data-challenge-box]').forEach(function(b){ b.innerHTML='<p class="muted">Sorry, the practice words didn’t load. Please refresh the page.</p>'; });
  });
  window.addEventListener('storage',paintStats);
  window.addEventListener('ks:daily-synced',function(){
    paintStats();
    if(DATA&&chal.started&&chal.k===0&&!chal.answers.length) startChallenge();
  });
})();

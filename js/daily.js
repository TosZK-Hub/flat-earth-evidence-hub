/* Daily Afrikaans with Hettie: page behaviour for /, /les/, /lesse/ and /plus/ (v2: jump bar, progress, share, preview unlock, momentum, handoff).
   Uses the same Kleinspan Worker as /learn/ (read-only /me check, /billing/checkout, /billing/portal).
   No tracking IDs, no cookies. Session token is only read from the ks.session entry /learn/ already stores. */
(function(){
  'use strict';
  var API='https://kleinspan-api.holowise.workers.dev';
  var $=function(s,r){return (r||document).querySelector(s)}, $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
  var PLAY='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>';
  var STOP='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="2"/></svg>';
  var fmt=function(t){t=Math.max(0,Math.floor(t||0));return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')};

  /* ---------- account (read-only, shared with /learn/) ---------- */
  function session(){try{var s=JSON.parse(localStorage.getItem('ks.session')||'null');return s&&s.token?s:null}catch(e){return null}}
  function cachedPlus(){var s=session();return !!(s&&s.ent&&s.ent.plus)}
  var meP=null;
  function me(){
    var s=session(); if(!s) return Promise.resolve(null);
    if(meP) return meP;
    meP=fetch(API+'/me',{headers:{'Authorization':'Bearer '+s.token},credentials:'omit',cache:'no-store'})
      .then(function(r){if(r.status===401){try{localStorage.removeItem('ks.session')}catch(e){} return {signedOut:true,expired:true}} if(!r.ok) throw 0; return r.json()})
      .then(function(j){ if(!j||j.signedOut) return {signedIn:false,expired:!!(j&&j.expired)}; var a=j.account||{}; return {signedIn:true,email:a.email||'',plus:!!(a.entitlement&&a.entitlement.plus)} })
      .catch(function(){ return {signedIn:true,offline:true,plus:cachedPlus(),email:(s&&s.email)||''} });
    return meP;
  }
  function api(method,path,body){
    var s=session(), h={'Content-Type':'application/json'}; if(s) h.Authorization='Bearer '+s.token;
    return fetch(API+path,{method:method,headers:h,body:body?JSON.stringify(body):undefined,credentials:'omit',cache:'no-store'})
      .then(function(r){return r.json().catch(function(){return {}}).then(function(j){if(!r.ok){var e=new Error(j.error||'error');e.code=j.error||'error';e.status=r.status;throw e}return j})});
  }

  /* ---------- media packs (audio, car ride and reel ship as base64 JSON; Family Club assets load via authenticated Worker) ---------- */
  var cache={};
  var lessonData=null; try{lessonData=JSON.parse(($('#lesson-data')||{}).textContent||'null')}catch(e){}
  function clubAssetURL(slug,asset){ return API+'/club-assets/'+encodeURIComponent(slug)+'/'+encodeURIComponent(asset); }
  function fetchClubJSON(slug,asset){
    var s=session(); if(!s) return Promise.reject(Object.assign(new Error('signed_out'),{status:401,code:'signed_out'}));
    return fetch(clubAssetURL(slug,asset),{headers:{'Authorization':'Bearer '+s.token},credentials:'omit',cache:'no-store'})
      .then(function(r){ if(!r.ok){ var e=new Error('club_asset_'+r.status); e.status=r.status; throw e; } return r.json(); });
  }
  function getJSON(url){
    if(!cache[url]){
      var p=(typeof url==='string'&&url.indexOf('club:')===0&&lessonData&&lessonData.slug)
        ? fetchClubJSON(lessonData.slug,url.slice(5))
        : fetch(url).then(function(r){if(!r.ok)throw new Error('load');return r.json()});
      cache[url]=p.catch(function(e){delete cache[url];throw e});
    }
    return cache[url];
  }
  function toBlob(b64,type){ var s=atob(b64), n=s.length, u=new Uint8Array(n); for(var i=0;i<n;i++)u[i]=s.charCodeAt(i); return new Blob([u],{type:type}); }
  var blobs={};
  function blobURL(url){ if(!blobs[url]) blobs[url]=getJSON(url).then(function(j){return URL.createObjectURL(toBlob(j.b64,j.type))}).catch(function(e){delete blobs[url];throw e}); return blobs[url]; }
  function clipSrc(id){
    if(lessonData.packExt&&id.indexOf('x_')===0){
      return getJSON(lessonData.pack).then(function(p){
        if(p&&p.clips&&p.clips[id]) return 'data:'+(p.type||'audio/mpeg')+';base64,'+p.clips[id];
        return getJSON(lessonData.packExt).then(function(px){ var b=px&&px.clips&&px.clips[id]; if(!b) throw new Error('clip'); return 'data:'+(px.type||'audio/mpeg')+';base64,'+b; });
      });
    }
    return getJSON(lessonData.pack).then(function(p){ var b=p.clips[id]; if(!b) throw new Error('clip'); return 'data:'+(p.type||'audio/mpeg')+';base64,'+b; });
  }
  if(lessonData&&lessonData.pack){ var warm=function(){getJSON(lessonData.pack).catch(function(){})}; if('requestIdleCallback' in window) requestIdleCallback(warm,{timeout:2500}); else setTimeout(warm,1200); }

  /* ---------- tap-to-hear ---------- */
  var sayAu=new Audio(), cur=null, rate=1;
  function rateUI(on){ $$('.seg').forEach(function(g){ g.classList.toggle('is-playing',!!on); }); }
  function stopSay(){ rateUI(false); if(cur){cur.classList.remove('playing');var p=$('.pbtn',cur);if(p)p.innerHTML=PLAY;cur.setAttribute('aria-pressed','false')} cur=null; try{sayAu.pause()}catch(e){} }
  function pauseOthers(except){ $$('video,audio').forEach(function(m){if(m!==except&&!m.paused)m.pause()}); if(except!==sayAu) stopSay(); }
  sayAu.addEventListener('ended',stopSay);
  function bindSay(root){
    $$('.say',root).forEach(function(b){
      if(b._b) return; b._b=1; if(b.hasAttribute('aria-label')&&$('.txt',b)) b.removeAttribute('aria-label');
      b.addEventListener('click',function(){
        if(b.hasAttribute('data-locked')&&!isMember){ lockedTap(); return; }
        var same=cur===b; stopSay(); if(same) return;
        pauseOthers(sayAu);
        cur=b; b.classList.add('playing'); b.setAttribute('aria-pressed','true'); rateUI(true); var p=$('.pbtn',b); if(p)p.innerHTML=STOP;
        clipSrc(b.getAttribute('data-clip')).then(function(src){
          if(cur!==b) return;
          sayAu.src=src; sayAu.playbackRate=rate; try{sayAu.preservesPitch=true}catch(e){}
          var pr=sayAu.play(); if(pr&&pr.catch) pr.catch(stopSay);
        }).catch(stopSay);
      });
    });
  }
  $$('.seg [data-rate]').forEach(function(b){
    if(!b.querySelector('.rx')){ var rt=+b.getAttribute('data-rate'); var sp=document.createElement('span'); sp.className='rx'; sp.setAttribute('aria-hidden','true'); sp.textContent=(rt===1?'1.0':String(rt))+'×'; b.appendChild(document.createTextNode(' ')); b.appendChild(sp); }
    b.addEventListener('click',function(){ rate=+b.getAttribute('data-rate'); $$('.seg [data-rate]').forEach(function(x){x.setAttribute('aria-checked',x===b?'true':'false')}); sayAu.playbackRate=rate; });
  });

  /* ---------- reel ---------- */
  var reelFig=$('.reel'), reel=reelFig&&$('video',reelFig);
  if(reel){
    var rp=$('.reel-play',reelFig);
    var rcap=$('figcaption',reelFig), rcap0=rcap?rcap.textContent:'';
    rp&&rp.addEventListener('click',function(){
      pauseOthers(reel); rp.disabled=true; if(rcap) rcap.textContent='Loading the reel…';
      blobURL(reel.getAttribute('data-src')).then(function(u){
        if(reel.src!==u) reel.src=u; reel.controls=true; if(rcap) rcap.textContent=rcap0;
        var p=reel.play(); if(p&&p.catch) p.catch(function(){ reelFig.classList.add('playing'); if(rcap) rcap.textContent='Tap play to start the reel.'; });
      }).catch(function(){ rp.disabled=false; if(rcap) rcap.textContent='Sorry, the reel didn’t load. Tap to try again.'; });
    });
    reel.addEventListener('play',function(){reelFig.classList.add('playing'); pauseOthers(reel); pmark('watch');});
  }

  /* ---------- weak words (missed practice items, localStorage only, read by /dashboard/) ---------- */
  var WK='ks.daily.weak';
  function wkey(slug,it){ return slug+'|'+(it.id||it.af); }
  function wget(){ try{ var w=JSON.parse(localStorage.getItem(WK)||'{}'); return w&&typeof w==='object'&&!Array.isArray(w)?w:{} }catch(e){ return {} } }
  function wsave(w){ try{ localStorage.setItem(WK,JSON.stringify(w)) }catch(x){} }
  function wmiss(slug,it){ if(!slug||!it) return; var w=wget(), k=wkey(slug,it), e=w[k]||{af:it.af,en:it.en,slug:slug,id:it.id||'',miss:0}; e.miss=(e.miss||0)+1; e.t=Date.now(); w[k]=e; wsave(w); }
  /* Batch 3: feed every lesson answer into the spaced repetition engine (js/srs.js), if loaded. */
  function srsAnswer(slug,it,ok){ try{ var S=window.KleinspanSRS; if(S&&S.recordAnswer) S.recordAnswer(slug,it,ok); }catch(e){} }
  function wright(slug,it){ if(!slug||!it) return; var w=wget(), k=wkey(slug,it); if(w[k]){ delete w[k]; wsave(w); } }
  function dayKey(d){ d=d||new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
  var DK='ks.daily.days';
  function dget(){ try{ var d=JSON.parse(localStorage.getItem(DK)||'{}'); return d&&typeof d==='object'?d:{} }catch(e){ return {} } }
  function dadd(field,n,slug){
    var d=dget(), k=dayKey(), e=d[k]||{};
    if(field==='lessons'){ e.lessons=e.lessons||[]; if(slug&&e.lessons.indexOf(slug)<0) e.lessons.push(slug); }
    else e[field]=(e[field]||0)+n;
    d[k]=e;
    var ks=Object.keys(d).sort(); while(ks.length>120){ delete d[ks.shift()]; }
    try{ localStorage.setItem(DK,JSON.stringify(d)) }catch(x){}
  }

  /* ---------- practice ---------- */
  function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=a[i];a[i]=a[j];a[j]=t}return a}
  function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function initPractice(root){
    var box=$('[data-practice]',root); if(!box||box._b) return; box._b=1;
    var data; try{data=JSON.parse($('#lesson-data').textContent)}catch(e){return}
    var ext=box.hasAttribute('data-pool-ext'), items=ext?data.items.concat(data.ext||[]):data.items, hettie=data.hettie, NQ=ext?8:6;
    var qAu=new Audio();
    function build(){
      var picks=shuffle(items).slice(0,Math.min(NQ,items.length));
      return picks.map(function(it,i){
        var others=shuffle(items.filter(function(x){return x!==it})).slice(0,2);
        var listen=i%2===0;
        return {it:it,listen:listen,opts:shuffle([it].concat(others))};
      });
    }
    var qs, k, score, missed=[], reviewing=false;
    var PSLUG=(data&&data.slug)||'';
    function start(){reviewing=false;qs=build();k=0;score=0;missed=[];render()}
    function review(list){
      reviewing=true;
      qs=shuffle(list).map(function(it,i){ var others=shuffle(items.filter(function(x){return x!==it})).slice(0,2); return {it:it,listen:i%2===0,opts:shuffle([it].concat(others))}; });
      k=0;score=0;missed=[];render();
    }
    function playWord(it){ pauseOthers(qAu); clipSrc(it.id).then(function(src){ qAu.src=src; qAu.playbackRate=rate; var p=qAu.play(); if(p&&p.catch)p.catch(function(){}); }).catch(function(){}); }
    function render(){
      if(k>=qs.length) return done();
      var q=qs[k], it=q.it;
      var head='<div class="prac-top"><span>'+(reviewing?'Revision · ':'')+'Question '+(k+1)+' of '+qs.length+'</span><span class="prac-bar" aria-hidden="true"><i style="width:'+(k/qs.length*100)+'%"></i></span></div>';
      var body=q.listen
        ? '<p class="prac-q">Listen and pick the word</p><p class="prac-hint">Tap play, then choose what Hettie said.</p><button class="prac-listen" type="button" data-hear>'+PLAY+' Play the word</button>'
        : '<p class="prac-q">What does <span lang="af">'+esc(it.af)+'</span> mean?</p><p class="prac-hint">Pick the English.</p>';
      var opts='<div class="opts" role="group" aria-label="Answers">'+q.opts.map(function(o,i){return '<button class="opt" type="button" data-i="'+i+'"'+(q.listen?' lang="af"':'')+'>'+esc(q.listen?o.af:o.en)+'</button>'}).join('')+'</div>';
      box.innerHTML=head+body+opts+'<p class="prac-fb" role="status" aria-live="polite"></p>';
      var h=$('[data-hear]',box); if(h){h.addEventListener('click',function(){playWord(it)});}
      $$('.opt',box).forEach(function(b){
        b.addEventListener('click',function(){
          var o=q.opts[+b.getAttribute('data-i')], ok=o===it, fb=$('.prac-fb',box);
          $$('.opt',box).forEach(function(x){x.disabled=true; if(q.opts[+x.getAttribute('data-i')]===it) x.classList.add('right')});
          if(ok){score++;wright(PSLUG,it);srsAnswer(PSLUG,it,true);dadd('words',1);fb.className='prac-fb ok';fb.innerHTML='<span class="fb-ic" aria-hidden="true">✓</span> Mooi so! <span lang="af">'+esc(it.af)+'</span> means '+esc(it.en)+'.'}
          else{b.classList.add('wrong');if(missed.indexOf(it)<0)missed.push(it);wmiss(PSLUG,it);srsAnswer(PSLUG,it,false);fb.className='prac-fb no';fb.innerHTML='<span class="fb-ic" aria-hidden="true">✗</span> Not quite: it’s <b lang="af">'+esc(it.af)+'</b> ('+esc(it.en)+').'; if(q.listen) playWord(it);}
          if(!q.listen) playWord(it);
          var n=document.createElement('button'); n.type='button'; n.className='btn prac-next'; n.textContent=k+1<qs.length?'Next question':'See how you did';
          n.addEventListener('click',function(){k++;render();var f=$('button',box);if(f)f.focus()}); box.appendChild(n); n.focus({preventScroll:true});
        });
      });
    }
    function done(){
      var msg=score===qs.length?'Perfect score. Baie goed!':score>=qs.length-2?'Nearly there. One more round?':'Good start. Play the words again and have another go.';
      var rev=missed.length?'<button class="btn rose" type="button" data-revise>Revise missed words ('+missed.length+')</button>':'';
      var mlist=missed.length?'<ul class="prac-missed" aria-label="Words to revise">'+missed.map(function(m){return '<li><b lang="af">'+esc(m.af)+'</b> <span>'+esc(m.en)+'</span></li>'}).join('')+'</ul><p class="prac-hint fine">Saved to your <a href="/dashboard/#weak">dashboard</a> until you get them right.</p>':'';
      box.innerHTML='<div class="prac-done"><img src="'+esc(hettie)+'" alt="" width="110" height="110"><p class="prac-q">'+score+' of '+qs.length+' right</p><p class="prac-hint">'+msg+'</p>'+mlist+'<div class="prac-acts">'+rev+'<button class="btn'+(missed.length?' soft':'')+'" type="button" data-again>Try again with new questions</button></div></div>';
      $('[data-again]',box).addEventListener('click',start);
      var rb=$('[data-revise]',box); if(rb){ var mm=missed.slice(); rb.addEventListener('click',function(){ review(mm); var f=$('button',box); if(f) f.focus({preventScroll:true}); }); }
      if(!ext){ pmark('practice'); showMomentum(box,'practice'); }
    }
    start();
  }

  /* ---------- car-ride player ---------- */
  function initCar(root){
    var c=$('[data-car]',root); if(!c||c._b) return; c._b=1;
    var au=$('audio',c), btn=$('.car-play',c), seek=$('input[type=range]',c), now=$('[data-now]',c), dur=$('[data-dur]',c), chaps=$$('.chapters button',c);
    var src=c.getAttribute('data-src'), dlb=$('[data-dl]',c), note=$('[data-carnote]',c);
    function ready(){ if(au.getAttribute('src')) return Promise.resolve(); if(note) note.textContent='Loading the audio…'; return blobURL(src).then(function(u){ au.src=u; if(note) note.textContent=''; }).catch(function(e){ if(note) note.textContent='Sorry, the audio didn’t load. Try again.'; throw e; }); }
    function go(t){ ready().then(function(){ if(t!=null){ var set=function(){au.currentTime=t}; if(au.readyState>=1) set(); else au.addEventListener('loadedmetadata',set,{once:true}); } pauseOthers(au); var p=au.play(); if(p&&p.catch)p.catch(function(){ if(note) note.textContent='Tap play again to start.'; }); }).catch(function(){}); }
    btn.addEventListener('click',function(){ if(au.paused) go(null); else au.pause(); });
    if('IntersectionObserver' in window){ var io=new IntersectionObserver(function(es){ if(es.some(function(e){return e.isIntersecting})){ io.disconnect(); getJSON(src).catch(function(){}); } },{rootMargin:'200px'}); io.observe(c); }
    dlb&&dlb.addEventListener('click',function(){ dlb.disabled=true; pmark('car'); getJSON(src).then(function(j){ var a=document.createElement('a'); a.href=URL.createObjectURL(toBlob(j.b64,j.type)); a.download=j.name||'car-ride.mp3'; document.body.appendChild(a); a.click(); setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},4000); }).catch(function(){ if(note) note.textContent='Sorry, the download didn’t start. Try again.'; }).then(function(){dlb.disabled=false}); });
    au.addEventListener('play',function(){pauseOthers(au);pmark('car');btn.classList.add('on');btn.setAttribute('aria-label','Pause car-ride audio')});
    au.addEventListener('pause',function(){btn.classList.remove('on');btn.setAttribute('aria-label','Play car-ride audio')});
    function meta(){ if(au.getAttribute('src')&&isFinite(au.duration)&&au.duration>0){seek.max=au.duration;dur.textContent=fmt(au.duration)} }
    au.addEventListener('loadedmetadata',meta); meta();
    au.addEventListener('timeupdate',function(){ seek.value=au.currentTime; now.textContent=fmt(au.currentTime);
      var i=-1; chaps.forEach(function(x,j){ if(au.currentTime>=+x.getAttribute('data-t')-0.05) i=j }); chaps.forEach(function(x,j){x.classList.toggle('cur',j===i&&au.currentTime>0)}) });
    seek.addEventListener('input',function(){ if(au.getAttribute('src')) au.currentTime=+seek.value; else go(+seek.value); });
    chaps.forEach(function(x){x.addEventListener('click',function(){ go(+x.getAttribute('data-t')); })});
  }
  function initAll(root){bindSay(root);initPractice(root);initCar(root)}
  initAll(document);


  /* ---------- toast ---------- */
  var toastEl=$('[data-toast]'), toastT;
  function toast(msg,btnLabel,onBtn,ms){
    if(!toastEl) return; clearTimeout(toastT);
    toastEl.innerHTML=''; var s=document.createElement('span'); s.textContent=msg; toastEl.appendChild(s);
    if(btnLabel){ var b=document.createElement('button'); b.type='button'; b.textContent=btnLabel; b.addEventListener('click',function(){ toastEl.hidden=true; onBtn&&onBtn(); }); toastEl.appendChild(b); }
    toastEl.hidden=false; toastT=setTimeout(function(){toastEl.hidden=true},ms||3200);
  }

  /* ---------- local progress (localStorage only, never sent anywhere) ---------- */
  var PK='ks.daily.progress', STEPS=['watch','practice','car','sheet'];
  var lessonsIdx=null; try{lessonsIdx=JSON.parse(($('#ks-lessons')||{}).textContent||'null')}catch(e){}
  var SLUG=lessonData&&lessonData.slug;
  function pget(){ try{ var p=JSON.parse(localStorage.getItem(PK)||'{}'); return p&&typeof p==='object'?p:{} }catch(e){ return {} } }
  function stepsOf(s){ var l=lessonsIdx&&s&&lessonsIdx.l[s]; return (l&&l.st)||STEPS }
  function pcount(e,s){ var n=0; stepsOf(s).forEach(function(k){ if(e&&e[k]) n++ }); return n }
  function pmark(k){
    if(!SLUG) return; var p=pget(), e=p[SLUG]||{}; if(e[k]) return;
    var before=pcount(e,SLUG), NS=stepsOf(SLUG).length; e[k]=Date.now(); p[SLUG]=e;
    try{ localStorage.setItem(PK,JSON.stringify(p)) }catch(x){}
    paintJump();
    dadd('steps',1);
    if(before<NS&&pcount(e,SLUG)===NS){ dadd('lessons',1,SLUG); setTimeout(function(){ toast('Lesson complete! Baie goed.'+(nextTitle()?' Next up: '+nextTitle():''), nextTitle()?'Next lesson':null, function(){ location.href='/les/'+nextSlug()+'/' }, 6000) },900); }
  }
  function nextSlug(){ if(!lessonsIdx||!SLUG) return null; var o=lessonsIdx.order, i=o.indexOf(SLUG); return o[(i+1)%o.length] }
  function nextTitle(){ var n=nextSlug(); return n&&lessonsIdx.l[n]?lessonsIdx.l[n].t:'' }
  if(SLUG){ try{ localStorage.setItem('ks.daily.last',SLUG) }catch(e){} }

  /* ---------- Batch 3: practice hub link under the lesson practice ---------- */
  (function(){
    if(!SLUG) return; var box=$('[data-practice]'); if(!box||box.hasAttribute('data-pool-ext')||box.parentNode.querySelector('[data-practice-cta]')) return;
    var p=document.createElement('p'); p.className='practice-cta'; p.setAttribute('data-practice-cta','');
    p.innerHTML='Keep these words fresh: <a href="/practice/#srs">review them with flashcards</a>, try the <a href="/practice/#listen">listening drill</a>, or take <a href="/practice/#challenge">today’s 5-question challenge</a>.';
    box.parentNode.insertBefore(p,box.nextSibling);
  })();

  /* ---------- Paywall split v2: starter worksheets are Family Club (Plus) downloads via signed Worker URL ---------- */
  var starterPlus=false;
  function starterLinks(){ return $$('a[data-club-asset="starter-worksheet.pdf"]'); }
  function showStarterGate(a){
    var sec=(a&&a.closest('.sheet'))||$('#sheet'); if(!sec) return;
    var g=$('[data-starter-gate]',sec);
    if(!g){
      g=document.createElement('div'); g.className='starter-gate'; g.setAttribute('data-starter-gate',''); g.setAttribute('role','status'); g.setAttribute('aria-live','polite');
      g.innerHTML='<p><b>Printable worksheets are part of Family Club.</b></p><p class="starter-gate-btns"><a class="btn rose" href="/plus/">Unlock printable worksheets with Family Club (7 days free)</a>'+(session()?'':' <a class="btn soft" href="/learn/#/login" data-signin>Already a member? Sign in</a>')+'</p>';
      var btn=$('a.btn[data-club-asset="starter-worksheet.pdf"]',sec);
      if(btn&&btn.parentNode) btn.parentNode.insertBefore(g,btn.nextSibling); else sec.appendChild(g);
    }
    g.hidden=false;
    try{ g.scrollIntoView({block:'nearest',behavior:'smooth'}); }catch(x){}
  }
  function paintStarter(isPlus){
    starterPlus=!!isPlus;
    starterLinks().forEach(function(a){
      if(starterPlus){ a.removeAttribute('data-starter-locked'); if(a.classList.contains('btn')&&a.hasAttribute('data-starter-label')) a.innerHTML=a.getAttribute('data-starter-label'); }
      else {
        a.setAttribute('data-starter-locked','');
        if(a.classList.contains('btn')){ if(!a.hasAttribute('data-starter-label')) a.setAttribute('data-starter-label',a.innerHTML); a.innerHTML='<span aria-hidden="true">&#128274;</span> Unlock the worksheet (PDF)'; }
      }
    });
    if(starterPlus) $$('[data-starter-gate]').forEach(function(g){ g.hidden=true; });
    else if(starterLinks().length){ var sec=starterLinks()[0].closest('.sheet'); if(sec&&!$('[data-starter-gate]',sec)){ showStarterGate(starterLinks()[0]); } }
  }
  if(starterLinks().length){
    paintStarter(cachedPlus());
    if(session()) me().then(function(m){ paintStarter(!!(m&&m.plus)); });
  }

  // worksheet: tick and celebrate on any worksheet link (also works inside the unlocked Family Club template)
  document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[data-sheet]'); if(!a) return;
    pmark('sheet'); var sec=a.closest('.sheet'); if(sec) showMomentum(sec,'sheet');
  });
  document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[data-club-asset]'); if(!a||!SLUG) return;
    e.preventDefault();
    var asset=a.getAttribute('data-club-asset');
    if(asset==='starter-worksheet.pdf'&&!starterPlus){ showStarterGate(a); return; }
    if(!session()){ toast('Sign in with Family Club to download this worksheet.'); return; }
    if(a._busy) return; a._busy=1; a.setAttribute('aria-busy','true');
    api('POST','/club-assets/'+encodeURIComponent(SLUG)+'/'+encodeURIComponent(asset)+'/sign',{})
      .then(function(j){
        if(!j||!j.url||j.url.indexOf(API+'/club-assets/dl/')!==0) throw new Error('bad_url');
        pmark('sheet');
        location.href=j.url;
      })
      .catch(function(err){
        toast((err&&err.status===403)?'Family Club membership is required for this worksheet.':'Could not start the download. Please try again.');
      })
      .then(function(){ a._busy=0; a.removeAttribute('aria-busy'); });
  });
  function paintCards(){
    var p=pget(), started=0, done=0;
    $$('[data-lesson][data-slug]').forEach(function(c){
      var cs=c.getAttribute('data-slug'), L4=stepsOf(cs).length, n=pcount(p[cs],cs), t=$('[data-ptick]',c); if(!t) return;
      if(n===L4){ t.hidden=false; t.className='ptick done'; t.textContent='✓ Done' }
      else if(n>0){ t.hidden=false; t.className='ptick'; t.textContent='Started · '+n+'/'+L4 }
      else t.hidden=true;
    });
    if(lessonsIdx){ lessonsIdx.order.forEach(function(s){ var n=pcount(p[s],s); if(n>0) started++; if(n===stepsOf(s).length) done++; }); }
    $$('[data-prog-summary]').forEach(function(el){
      if(!started){ el.hidden=true; return }
      el.hidden=false; el.textContent='✓ Your progress: '+started+' of '+lessonsIdx.order.length+' lessons started'+(done?', '+done+' done':'');
    });
    var r=$('[data-resume]');
    if(r&&lessonsIdx){
      var last=null; try{ last=localStorage.getItem('ks.daily.last') }catch(e){}
      if(last&&lessonsIdx.l[last]){
        var n=pcount(p[last],last), target=last, label;
        if(n===stepsOf(last).length){ var o=lessonsIdx.order; target=null; for(var i=1;i<=o.length;i++){ var c=o[(o.indexOf(last)+i)%o.length]; if(pcount(p[c],c)<stepsOf(c).length){ target=c; break } } }
        if(target){
          var L=lessonsIdx.l[target];
          label=target===last?'Welcome back! Pick up where you left off: ':'Welcome back! Next for you: ';
          r.innerHTML=''; r.appendChild(document.createTextNode(label));
          var a=document.createElement('a'); a.href='/les/'+target+'/'; a.lang='af'; a.textContent=L.t; r.appendChild(a);
          var extra=target===last?(n?' ('+n+' of '+stepsOf(last).length+' steps done)':''):(L.a==='club'?' (Family Club)':' (free)');
          r.appendChild(document.createTextNode(extra)); r.hidden=false;
        }
      }
    }
  }
  paintCards();

  /* ---------- lesson jump bar: active section + ticks ---------- */
  var jump=$('[data-jump]'), jumpIn=jump&&$('.jump-in',jump);
  function paintJump(){
    if(!jump) return; var e=pget()[SLUG]||{};
    $$('a[data-k]',jump).forEach(function(a){ var k=a.getAttribute('data-k'); a.classList.toggle('done',!!e[k]); });
  }
  if(jump){
    paintJump();
    var links=$$('a[data-k]',jump), ticking=false, lastActive=null;
    function targetFor(k){ if($('[data-club-lock]')&&(k==='practice'||k==='car'||k==='sheet')) return k==='practice'?document.getElementById('unlock'):null; return document.getElementById(k) }
    function onScroll(){
      ticking=false; var off=(jump.getBoundingClientRect().bottom||0)+60, act=null;
      links.forEach(function(a){ var t=targetFor(a.getAttribute('data-k')); if(t&&t.getBoundingClientRect().top<=off) act=a; });
      if((window.innerHeight+window.scrollY)>=document.documentElement.scrollHeight-4&&!act) act=links[links.length-1];
      if(act!==lastActive){
        links.forEach(function(a){ a.classList.toggle('active',a===act); if(a===act) a.setAttribute('aria-current','location'); else a.removeAttribute('aria-current'); });
        lastActive=act;
        if(act&&jumpIn){ var l=act.offsetLeft-16; if(l<jumpIn.scrollLeft||act.offsetLeft+act.offsetWidth>jumpIn.scrollLeft+jumpIn.clientWidth) jumpIn.scrollTo({left:Math.max(0,l),behavior:'smooth'}); }
      }
    }
    window.addEventListener('scroll',function(){ if(!ticking){ ticking=true; requestAnimationFrame(onScroll) } },{passive:true});
    if(jumpIn){ var endChk=function(){ jumpIn.classList.toggle('at-end',jumpIn.scrollLeft+jumpIn.clientWidth>=jumpIn.scrollWidth-4) }; jumpIn.addEventListener('scroll',endChk,{passive:true}); endChk(); }
    onScroll();
  }

  /* ---------- share (Web Share API, clipboard fallback) ---------- */
  function copyText(t){
    if(navigator.clipboard&&window.isSecureContext) return navigator.clipboard.writeText(t);
    return new Promise(function(res,rej){ var ta=document.createElement('textarea'); ta.value=t; ta.setAttribute('readonly',''); ta.style.position='fixed'; ta.style.opacity='0'; document.body.appendChild(ta); ta.select(); try{ document.execCommand('copy')?res():rej() }catch(e){ rej(e) } ta.remove(); });
  }
  document.addEventListener('click',function(e){
    var b=e.target.closest&&e.target.closest('[data-share]'); if(!b) return;
    var url=location.origin+location.pathname, title=document.title, text=(lessonData&&lessonData.share)||'Daily Afrikaans with Hettie';
    if(navigator.share){ navigator.share({title:title,text:text,url:url}).catch(function(){}); return; }
    copyText(url).then(function(){ toast('Link copied! Paste it into WhatsApp or Messenger.') },function(){ toast('Copy this link: '+url,null,null,7000) });
  });

  /* ---------- membership state ---------- */
  var isMember=false;
  function setMember(on){
    isMember=!!on; document.documentElement.classList.toggle('is-member',isMember);
    if(isMember){
      $$('.say[data-locked]').forEach(function(b){ b.removeAttribute('data-locked'); b.classList.remove('locked'); var p=$('.pbtn',b); if(p) p.innerHTML=PLAY; b.setAttribute('aria-label',(b.getAttribute('aria-label')||'').replace(' (Family Club)','')); });
      $$('.phrase.locked').forEach(function(x){ x.classList.remove('locked') });
      if(jump) $$('a.locked',jump).forEach(function(a){ a.classList.remove('locked') });
    }
  }
  function lockedTap(){
    toast('That word is part of Family Club.','Unlock with 7 days free',function(){ var u=document.getElementById('unlock'); if(u) u.scrollIntoView({behavior:'smooth'}); },5000);
  }

  /* ---------- momentum card after practice / worksheet ---------- */
  function showMomentum(anchor,why){
    var tpl=$('#momentum-tpl'); if(!tpl||!anchor||anchor._m) return; anchor._m=1;
    var holder=document.createElement('div'); holder.appendChild(tpl.content.cloneNode(true));
    var card=$('[data-momentum-card]',holder);
    $('[data-m-kicker]',card).textContent=why==='sheet'?'Worksheet on its way · Lekker!':'Practice done · Mooi so!';
    var e=pget()[SLUG]||{}; if(pcount(e,SLUG)===stepsOf(SLUG).length) $('[data-m-h]',card).textContent='Lesson complete! Ready for the next one?';
    if(isMember){ var mc=$('.m-club',card); if(mc) mc.remove(); }
    anchor.parentNode.insertBefore(card,anchor.nextSibling);
  }

  /* ---------- New Year 2027 pricing (staged): deal window 1 Jan 2027 00:00 AEST to 14 Jan 2027 23:59:59 AEST ---------- */
  var NY_START=Date.parse('2027-01-01T00:00:00+10:00'), NY_END=Date.parse('2027-01-14T23:59:59+10:00');
  function ksNyDeal(t){ t=typeof t==='number'?t:Date.now(); return t>=NY_START && t<=NY_END; }
  function ksNyLifetime(t){ t=typeof t==='number'?t:Date.now(); return t<=NY_END; }
  (function(){
    var deal=ksNyDeal(), life=ksNyLifetime();
    var set=function(sel,html){ $$(sel).forEach(function(el){ el.innerHTML=html; }); };
    var banner=$('[data-ny-banner]');
    if(banner) banner.hidden=!deal;
    var lt=$('[data-plan-card="lifetime"]');
    if(lt) lt.hidden=!life;
    var plans=$('[data-plans]'); if(plans) plans.classList.toggle('three',life);
    if(deal){
      set('[data-price-line]','New Year Deal: A$39 for your first year, then A$59 a year · 7 days free for first-time members · cancel any time');
      set('[data-year-tag]','New Year Deal · featured');
      set('[data-year-h]','Annual Flash');
      set('[data-year-price]','A$39 <small>for year 1</small>');
      set('[data-year-note]','A$3.25 a month for your first year, then renews at A$59 a year. 7 days free for first-time members.');
      set('[data-year-btn]','Start free trial · A$39 for year 1');
      set('[data-month-h]','Monthly Intro');
      set('[data-month-price]','A$2 <small>for month 1</small>');
      set('[data-month-note]','A$2 charged immediately for Month 1 (no free trial), then A$9.99/month until you cancel.');set('[data-plans-note]','7-day free trial applies to the Annual Flash plan for first-time members. The A$2 Monthly Intro and A$99 Founding Lifetime Pass are charged immediately with no free trial. Prices in Australian dollars.');
      set('[data-month-btn]','Start · A$2 for month 1');
      set('[data-sticky-price]','A$39 first year, A$2 first month, or A$99 lifetime');
    }
  })();

  /* ---------- checkout (same Worker calls as /learn/) + signed-out handoff ---------- */
  var errMsg=function(e){ return e&&e.code==='offline'?'You look offline. Check your connection and try again.':(e&&e.status===401)?'Your sign-in has expired. Sign in again in the course, then come back here.':'Sorry, checkout didn’t open. Please try again in a moment.' };
  var ho=$('#handoff'), hoPlan='year';
  function goSignup(plan){ plan=plan==='month'?'month':plan==='lifetime'?'lifetime':'year'; try{ sessionStorage.setItem('ks.pendPlan',plan); localStorage.setItem('ks.daily.return',location.pathname) }catch(e){} location.href='/learn/#/signup?plan='+plan; }
  function openHandoff(plan){
    hoPlan=plan;
    if(!ho||typeof ho.showModal!=='function'){ goSignup(plan); return; }
    var p=$('[data-ho-plan]',ho); if(p) p.textContent=plan==='year'?(ksNyDeal()?'yearly New Year deal (A$39 for year 1, then A$59 a year)':'yearly plan (A$59 a year)'):plan==='lifetime'?'Founding Lifetime Pass (A$99 once)':'monthly plan ('+(ksNyDeal()?'A$2 charged today for month 1, no free trial, then A$9.99 a month':'A$9.99 a month')+')'; var hc=$('[data-ho-charge]',ho); if(hc) hc.textContent=(plan==='lifetime'||(plan==='month'&&ksNyDeal()))?'Stripe’s secure checkout opens. Charged immediately with no free trial.':'Stripe’s secure checkout opens. First-time members get 7 days free, and you won’t be charged if you cancel before the 7 days are up.';
    try{ ho.showModal() }catch(e){ goSignup(plan); return; }
    var g=$('[data-ho-go]',ho); if(g) g.focus();
  }
  if(ho){
    $$('[data-ho-close]',ho).forEach(function(b){ b.addEventListener('click',function(){ ho.close() }) });
    var g=$('[data-ho-go]',ho); g&&g.addEventListener('click',function(){ goSignup(hoPlan) });
    ho.addEventListener('click',function(e){ if(e.target===ho) ho.close() });
  }
  function startCheckout(plan,btn,errEl){
    var setErr=function(m){ if(errEl) errEl.textContent=m||'' }; setErr('');
    if(!session()){ if(document.querySelector('[data-plus-page]')){ goSignup(plan); return; } openHandoff(plan); return; }
    btn.disabled=true; var old=btn.textContent; btn.textContent='Opening secure checkout…';
    api('POST','/billing/checkout',{interval:plan}).then(function(j){
      if(/^https:\/\/checkout\.stripe\.com\//.test(j.url||'')) location.href=j.url; else throw new Error('billing_error');
    }).catch(function(e){ setErr(errMsg(e)); btn.disabled=false; btn.textContent=old; });
  }
  /* Yearly saving, computed from the prices shown on the plan cards (2 Jan 2027) */
  $$('[data-planpick]').forEach(function(fs){
    var y=$('.po.best .po-price',fs), mo=$('.po:not(.best) .po-price',fs), tag=$('.po.best .po-tag',fs);
    if(!y||!mo||!tag) return;
    var yp=parseFloat(y.textContent.replace(/[^\d.]/g,'')), mp=parseFloat(mo.textContent.replace(/[^\d.]/g,''));
    if(!(yp>0&&mp>0)) return;
    var pct=Math.round((1-yp/(mp*12))*100);
    if(pct>0&&pct<100) tag.textContent=tag.textContent.replace(/save \d+%/, 'save '+pct+'%');
  });
  $$('[data-planpick]').forEach(function(fs){
    var box=fs.parentNode, btn=$('[data-checkout]',box), note=$('[data-cta-note]',box), err=$('[data-buyerr]',box);
    var sel=function(){ var c=$('input:checked',fs); return c?c.value:'year' };
    fs.addEventListener('change',function(){ if(note) note.textContent=sel()==='year'?(ksNyDeal()?'After 7 days it’s A$39 for your first year, then A$59 a year, unless you cancel before then.':'After 7 days it’s A$59 a year, unless you cancel before then.'):(ksNyDeal()?'A$2 charged immediately for month 1 (no free trial), then A$9.99 a month until you cancel.':'After 7 days it’s A$9.99 a month, unless you cancel before then.'); });
    btn&&btn.addEventListener('click',function(){ startCheckout(sel(),btn,err) });
  });

  /* ---------- Family Club lessons: preview, then unlock for members ---------- */
  var slot=$('[data-club-slot]'), lock=$('[data-club-lock]');
  if(lock&&slot){
    var tpl=$('#club-content'), st=$('.lock-status',lock);
    var unlock=function(){ if(!slot.parentNode) return; var frag=tpl.content.cloneNode(true); var holder=document.createElement('div'); holder.className='club-unlocked'; holder.appendChild(frag); slot.parentNode.replaceChild(holder,slot); initAll(holder); setMember(true); paintJump(); if(location.hash&&/^#(practice|car|sheet)$/.test(location.hash)){ var t=document.getElementById(location.hash.slice(1)); t&&t.scrollIntoView(); } };
    if(session()){
      if(st) st.textContent='Checking your Family Club membership…';
      me().then(function(m){
        if(m&&m.plus) return unlock();
        if(!st) return;
        if(m&&m.signedIn) st.textContent='You’re signed in'+(m.email?' as '+m.email:'')+', but Family Club isn’t active on this account yet. Start your free week above.';
        else st.innerHTML=(m&&m.expired?'Your sign-in on this device has expired. ':'Already a member? ')+'<a href="/learn/#/login" data-signin>Sign in to your account</a> — you’ll come straight back here and this lesson will unlock automatically.';
      });
    }
  } else if(session()){
    me().then(function(m){ if(m&&m.plus) setMember(true) });
  }

  /* ---------- archive filters ---------- */
  var fl=$('[data-filters]');
  if(fl){
    var cards=$$('.grid [data-lesson]'), countEl=$('[data-count]');
    fl.addEventListener('click',function(e){
      var b=e.target.closest('button[data-f]'); if(!b) return;
      $$('button',fl).forEach(function(x){x.setAttribute('aria-pressed',x===b?'true':'false')});
      var f=b.getAttribute('data-f'), n=0;
      cards.forEach(function(c){ var show=f==='all'||(f==='free'&&c.getAttribute('data-access')==='free')||(f==='club'&&c.getAttribute('data-access')==='club')||c.getAttribute('data-tag')===f; c.hidden=!show; if(show)n++; });
      if(countEl) countEl.textContent=n+(n===1?' lesson':' lessons');
    });
  }

  /* ---------- Family Club page: checkout, billing, sticky mobile CTA ---------- */
  var plusPage=$('[data-plus-page]');
  if(plusPage){
    var errEl=$('[data-buyerr]'), stEl=$('[data-acct]');
    $$('[data-plan]').forEach(function(b){ b.addEventListener('click',function(){ startCheckout(b.getAttribute('data-plan'),b,errEl) }); });
    $$('[data-portal]').forEach(function(b){
      b.addEventListener('click',function(){
        if(errEl) errEl.textContent=''; b.disabled=true;
        api('POST','/billing/portal',{}).then(function(j){ if(/^https:\/\/billing\.stripe\.com\//.test(j.url||'')) location.href=j.url; else throw 0; })
          .catch(function(e){ if(errEl) errEl.textContent='Sorry, the billing page didn’t open. Please try again in a moment.'; b.disabled=false; });
      });
    });
    var sc=$('[data-sticky-cta]'), heroEl=$('[data-plus-hero]'), plansEl=$('#plans');
    if(sc&&'IntersectionObserver' in window){
      sc.hidden=false; var vis={hero:true,plans:false};
      var upd=function(){ sc.classList.toggle('show',!vis.hero&&!vis.plans&&!isMember) };
      var io2=new IntersectionObserver(function(es){ es.forEach(function(e){ if(e.target===heroEl) vis.hero=e.isIntersecting; else vis.plans=e.isIntersecting; }); upd(); },{threshold:0});
      heroEl&&io2.observe(heroEl); plansEl&&io2.observe($('.plans',plansEl)||plansEl);
    }
    if(session()){
      me().then(function(m){
        if(!m||!m.signedIn){ if(m&&m.expired&&stEl) stEl.innerHTML='Your sign-in on this device has expired. <a href="/learn/#/login" data-signin>Sign in again</a> to restore Family Club.'; updateAcctBtn(false,false); return; }
        if(m.plus){ setMember(true); plusPage.classList.add('is-member'); $$('[data-member]').forEach(function(x){x.hidden=false}); $$('[data-nonmember]').forEach(function(x){x.hidden=true}); if(sc) sc.classList.remove('show'); }
        if(stEl) stEl.textContent=m.plus?'You’re signed in'+(m.email?' as '+m.email:'')+' and Family Club is active. Thanks for supporting Kleinspan.':'You’re signed in'+(m.email?' as '+m.email:'')+'. Pick a plan below to start Family Club.';
      });
    }
  }

  /* ---------- anonymous funnel counts (20 Dec 2026): daily lessons + packs ----------
     Same pattern as the cta_click count in site.js: POST only an allow-listed event name to /event.
     No cookies, no IDs, no personal data. Fire-and-forget; failures are ignored. */
  var EVOK={daily_view:1,daily_play:1,daily_practice:1,worksheet_dl:1,daily_next_lesson:1,daily_to_email:1,daily_to_pack:1,sample_dl:1,pack_click:1};
  function track(name){
    if(!EVOK[name]) return;
    try{ fetch(API+'/event',{method:'POST',body:'{"e":"'+name+'"}',headers:{'Content-Type':'text/plain'},keepalive:true,credentials:'omit'}).catch(function(){}); }catch(x){}
  }
  var isDailyLesson=!!SLUG && /^\/les\/[^\/]+\/?$/.test(location.pathname);
  var isPacks=/^\/pakke\/?$/.test(location.pathname);
  var sent={};
  function trackOnce(name){ if(sent[name]) return; sent[name]=1; track(name); }
  if(isDailyLesson){
    trackOnce('daily_view');
    // first audio: a tap-to-hear word, the reel, a practice "play the word", or the car-ride audio
    document.addEventListener('play',function(e){ if(e.target && e.target!==sayAu) trackOnce('daily_play'); },true);
    document.addEventListener('click',function(e){
      var t=e.target.closest&&e.target.closest('.say, .prac-listen, .reel-play, .car-play'); if(!t) return;
      if(t.matches('.say')&&t.hasAttribute('data-locked')&&!isMember) return;
      trackOnce('daily_play');
    },true);
    sayAu.addEventListener('play',function(){ trackOnce('daily_play'); });
    // practice finished (the free practice round shows the score screen)
    var prac=$('[data-practice]:not([data-pool-ext])');
    if(prac&&'MutationObserver' in window){ var mo=new MutationObserver(function(){ if($('.prac-done',prac)) trackOnce('daily_practice'); }); mo.observe(prac,{childList:true,subtree:true}); }
    document.addEventListener('click',function(e){
      var a=e.target.closest&&e.target.closest('a[href]'); if(!a) return;
      var h=a.getAttribute('href')||'';
      if(/\/les\/[^\/]+\/[^\/]*worksheet\.pdf(\?|#|$)/.test(h)) track('worksheet_dl');
    },true);
  }
  document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[data-ev]'); if(!a) return;
    track(a.getAttribute('data-ev'));
  },true);
  if(isPacks){
    document.addEventListener('click',function(e){
      var a=e.target.closest&&e.target.closest('a[href]'); if(!a) return;
      if(a.hasAttribute('data-buy-pack')) track('pack_click');
      else if(/\/pakke\/hettie-handbook-free-sample\.pdf(\?|#|$)/.test(a.getAttribute('href')||'')) track('sample_dl');
    },true);
  }

  /* ---------- learning time (lesson pages only, localStorage only, for the dashboard daily goal) ---------- */
  if(SLUG){
    var lastAct=Date.now(), pend=0;
    ['pointerdown','keydown','scroll','touchstart'].forEach(function(ev){ window.addEventListener(ev,function(){ lastAct=Date.now(); },{passive:true}); });
    setInterval(function(){
      if(document.visibilityState!=='visible'||Date.now()-lastAct>120000) return;
      pend+=5; if(pend>=15){ dadd('sec',pend); pend=0; }
    },5000);
    window.addEventListener('pagehide',function(){ if(pend){ dadd('sec',pend); pend=0; } });
  }

  /* ---------- header Sign in / Account pill + return URL for [data-signin] ---------- */
  var acctBtn=null;
  function updateAcctBtn(signedIn,plus){
    if(!acctBtn) return;
    if(signedIn){
      acctBtn.href='/learn/#/settings';
      acctBtn.removeAttribute('data-signin');
      acctBtn.textContent=plus?'Club ✓':'Account';
      acctBtn.classList.toggle('is-club',!!plus);
      acctBtn.setAttribute('aria-label',plus?'Family Club account':'Your Kleinspan account');
    } else {
      acctBtn.href='/learn/#/login';
      acctBtn.setAttribute('data-signin','');
      acctBtn.textContent='Sign in';
      acctBtn.classList.remove('is-club');
      acctBtn.setAttribute('aria-label','Sign in to Kleinspan');
    }
  }
  (function(){
    var tb=$('#theme-toggle'); if(!tb||!tb.parentNode||$('.acct-btn',tb.parentNode)) return;
    acctBtn=document.createElement('a'); acctBtn.className='acct-btn';
    tb.parentNode.insertBefore(acctBtn,tb);
    var s=session();
    updateAcctBtn(!!s,cachedPlus());
    if(s){ me().then(function(m){ if(m) updateAcctBtn(!!m.signedIn,!!m.plus); }); }
  })();
  document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[data-signin]'); if(!a) return;
    try{ localStorage.setItem('ks.daily.return',location.pathname+(location.hash||'')) }catch(x){}
  });
})();

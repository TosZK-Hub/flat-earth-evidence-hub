/* Daily Afrikaans with Hettie: page behaviour for /, /les/, /lesse/ and /plus/.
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
      .then(function(r){if(r.status===401) return {signedOut:true}; if(!r.ok) throw 0; return r.json()})
      .then(function(j){ if(!j||j.signedOut) return {signedIn:false}; var a=j.account||{}; return {signedIn:true,email:a.email||'',plus:!!(a.entitlement&&a.entitlement.plus)} })
      .catch(function(){ return {signedIn:true,offline:true,plus:cachedPlus(),email:(s&&s.email)||''} });
    return meP;
  }
  function api(method,path,body){
    var s=session(), h={'Content-Type':'application/json'}; if(s) h.Authorization='Bearer '+s.token;
    return fetch(API+path,{method:method,headers:h,body:body?JSON.stringify(body):undefined,credentials:'omit',cache:'no-store'})
      .then(function(r){return r.json().catch(function(){return {}}).then(function(j){if(!r.ok){var e=new Error(j.error||'error');e.code=j.error||'error';e.status=r.status;throw e}return j})});
  }

  /* ---------- media packs (audio, car ride and reel ship as base64 JSON, like /learn/ audio) ---------- */
  var cache={};
  function getJSON(url){ if(!cache[url]) cache[url]=fetch(url).then(function(r){if(!r.ok)throw new Error('load');return r.json()}).catch(function(e){delete cache[url];throw e}); return cache[url]; }
  function toBlob(b64,type){ var s=atob(b64), n=s.length, u=new Uint8Array(n); for(var i=0;i<n;i++)u[i]=s.charCodeAt(i); return new Blob([u],{type:type}); }
  var blobs={};
  function blobURL(url){ if(!blobs[url]) blobs[url]=getJSON(url).then(function(j){return URL.createObjectURL(toBlob(j.b64,j.type))}).catch(function(e){delete blobs[url];throw e}); return blobs[url]; }
  var lessonData=null; try{lessonData=JSON.parse(($('#lesson-data')||{}).textContent||'null')}catch(e){}
  function clipSrc(id){ return getJSON(lessonData.pack).then(function(p){ var b=p.clips[id]; if(!b) throw new Error('clip'); return 'data:'+(p.type||'audio/mpeg')+';base64,'+b; }); }
  if(lessonData&&lessonData.pack){ var warm=function(){getJSON(lessonData.pack).catch(function(){})}; if('requestIdleCallback' in window) requestIdleCallback(warm,{timeout:2500}); else setTimeout(warm,1200); }

  /* ---------- tap-to-hear ---------- */
  var sayAu=new Audio(), cur=null, rate=1;
  function stopSay(){ if(cur){cur.classList.remove('playing');var p=$('.pbtn',cur);if(p)p.innerHTML=PLAY;cur.setAttribute('aria-pressed','false')} cur=null; try{sayAu.pause()}catch(e){} }
  function pauseOthers(except){ $$('video,audio').forEach(function(m){if(m!==except&&!m.paused)m.pause()}); if(except!==sayAu) stopSay(); }
  sayAu.addEventListener('ended',stopSay);
  function bindSay(root){
    $$('.say',root).forEach(function(b){
      if(b._b) return; b._b=1;
      b.addEventListener('click',function(){
        var same=cur===b; stopSay(); if(same) return;
        pauseOthers(sayAu);
        cur=b; b.classList.add('playing'); b.setAttribute('aria-pressed','true'); var p=$('.pbtn',b); if(p)p.innerHTML=STOP;
        clipSrc(b.getAttribute('data-clip')).then(function(src){
          if(cur!==b) return;
          sayAu.src=src; sayAu.playbackRate=rate; try{sayAu.preservesPitch=true}catch(e){}
          var pr=sayAu.play(); if(pr&&pr.catch) pr.catch(stopSay);
        }).catch(stopSay);
      });
    });
  }
  $$('.seg [data-rate]').forEach(function(b){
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
    reel.addEventListener('play',function(){reelFig.classList.add('playing'); pauseOthers(reel)});
  }

  /* ---------- practice ---------- */
  function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=a[i];a[i]=a[j];a[j]=t}return a}
  function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function initPractice(root){
    var box=$('[data-practice]',root); if(!box||box._b) return; box._b=1;
    var data; try{data=JSON.parse($('#lesson-data').textContent)}catch(e){return}
    var items=data.items, hettie=data.hettie;
    var qAu=new Audio();
    function build(){
      var picks=shuffle(items).slice(0,Math.min(6,items.length));
      return picks.map(function(it,i){
        var others=shuffle(items.filter(function(x){return x!==it})).slice(0,2);
        var listen=i%2===0;
        return {it:it,listen:listen,opts:shuffle([it].concat(others))};
      });
    }
    var qs, k, score;
    function start(){qs=build();k=0;score=0;render()}
    function playWord(it){ pauseOthers(qAu); clipSrc(it.id).then(function(src){ qAu.src=src; qAu.playbackRate=rate; var p=qAu.play(); if(p&&p.catch)p.catch(function(){}); }).catch(function(){}); }
    function render(){
      if(k>=qs.length) return done();
      var q=qs[k], it=q.it;
      var head='<div class="prac-top"><span>Question '+(k+1)+' of '+qs.length+'</span><span class="prac-bar" aria-hidden="true"><i style="width:'+(k/qs.length*100)+'%"></i></span></div>';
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
          if(ok){score++;fb.className='prac-fb ok';fb.textContent='Mooi so! '+it.af+' means '+it.en+'.'}
          else{b.classList.add('wrong');fb.className='prac-fb no';fb.textContent='Not quite: it’s '+it.af+' ('+it.en+').'}
          if(!q.listen) playWord(it);
          var n=document.createElement('button'); n.type='button'; n.className='btn prac-next'; n.textContent=k+1<qs.length?'Next question':'See how you did';
          n.addEventListener('click',function(){k++;render();var f=$('button',box);if(f)f.focus()}); box.appendChild(n); n.focus({preventScroll:true});
        });
      });
    }
    function done(){
      var msg=score===qs.length?'Perfect score. Baie goed!':score>=qs.length-2?'Nearly there. One more round?':'Good start. Play the words again and have another go.';
      box.innerHTML='<div class="prac-done"><img src="'+hettie+'" alt="" width="110" height="110"><p class="prac-q">'+score+' of '+qs.length+' right</p><p class="prac-hint">'+msg+'</p><button class="btn" type="button" data-again>Try again with new questions</button></div>';
      $('[data-again]',box).addEventListener('click',start);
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
    dlb&&dlb.addEventListener('click',function(){ dlb.disabled=true; getJSON(src).then(function(j){ var a=document.createElement('a'); a.href=URL.createObjectURL(toBlob(j.b64,j.type)); a.download=j.name||'car-ride.mp3'; document.body.appendChild(a); a.click(); setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},4000); }).catch(function(){ if(note) note.textContent='Sorry, the download didn’t start. Try again.'; }).then(function(){dlb.disabled=false}); });
    au.addEventListener('play',function(){pauseOthers(au);btn.classList.add('on');btn.setAttribute('aria-label','Pause car-ride audio')});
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

  /* ---------- Family Club lessons: unlock for members ---------- */
  var lock=$('[data-club-lock]');
  if(lock){
    var tpl=$('#club-content'), st=$('.lock-status',lock);
    var unlock=function(){ if(!lock.parentNode) return; var frag=tpl.content.cloneNode(true); var holder=document.createElement('div'); holder.appendChild(frag); lock.parentNode.replaceChild(holder,lock); initAll(holder); };
    if(session()){
      if(st) st.textContent='Checking your Family Club membership…';
      me().then(function(m){
        if(m&&m.plus) return unlock();
        if(!st) return;
        if(m&&m.signedIn) st.textContent='You’re signed in'+(m.email?' as '+m.email:'')+', but Family Club isn’t active on this account yet.';
        else st.textContent='';
      });
    }
  }

  /* ---------- archive filters ---------- */
  var fl=$('[data-filters]');
  if(fl){
    var cards=$$('[data-lesson]'), countEl=$('[data-count]');
    fl.addEventListener('click',function(e){
      var b=e.target.closest('button[data-f]'); if(!b) return;
      $$('button',fl).forEach(function(x){x.setAttribute('aria-pressed',x===b?'true':'false')});
      var f=b.getAttribute('data-f'), n=0;
      cards.forEach(function(c){ var show=f==='all'||(f==='free'&&c.getAttribute('data-access')==='free')||(f==='club'&&c.getAttribute('data-access')==='club')||c.getAttribute('data-tag')===f; c.hidden=!show; if(show)n++; });
      if(countEl) countEl.textContent=n+(n===1?' lesson':' lessons');
    });
  }

  /* ---------- Family Club page: checkout and billing (same calls as /learn/) ---------- */
  var plusPage=$('[data-plus-page]');
  if(plusPage){
    var stEl=$('[data-acct]'), errEl=$('[data-buyerr]');
    var setErr=function(m){ if(errEl) errEl.textContent=m||'' };
    var errMsg=function(e){ return e&&e.code==='offline'?'You look offline. Check your connection and try again.':(e&&e.status===401)?'Your sign-in has expired. Sign in again in the course, then come back here.':'Sorry, checkout didn’t open. Please try again in a moment.' };
    $$('[data-plan]').forEach(function(b){
      b.addEventListener('click',function(){
        var plan=b.getAttribute('data-plan'); setErr('');
        if(!session()){ try{sessionStorage.setItem('ks.pendPlan',plan)}catch(e){} location.href='/learn/#/plus'; return; }
        b.disabled=true; var old=b.textContent; b.textContent='Opening secure checkout…';
        api('POST','/billing/checkout',{interval:plan}).then(function(j){
          if(/^https:\/\/checkout\.stripe\.com\//.test(j.url||'')) location.href=j.url; else throw new Error('billing_error');
        }).catch(function(e){ setErr(errMsg(e)); b.disabled=false; b.textContent=old; });
      });
    });
    $$('[data-portal]').forEach(function(b){
      b.addEventListener('click',function(){
        setErr(''); b.disabled=true;
        api('POST','/billing/portal',{}).then(function(j){ if(/^https:\/\/billing\.stripe\.com\//.test(j.url||'')) location.href=j.url; else throw 0; })
          .catch(function(e){ setErr('Sorry, the billing page didn’t open. Please try again in a moment.'); b.disabled=false; });
      });
    });
    if(session()){
      me().then(function(m){
        if(!m||!m.signedIn){ return; }
        if(m.plus){ plusPage.classList.add('is-member'); $$('[data-member]').forEach(function(x){x.hidden=false}); $$('[data-nonmember]').forEach(function(x){x.hidden=true}); }
        if(stEl) stEl.textContent=m.plus?'You’re signed in'+(m.email?' as '+m.email:'')+' and Family Club is active. Thanks for supporting Kleinspan.':'You’re signed in'+(m.email?' as '+m.email:'')+'. Pick a plan below to start Family Club.';
      });
    }
  }
})();

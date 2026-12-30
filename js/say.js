/* Kleinspan phrase guides: play buttons. button.say[data-say="<pack>.json#<clip>"]; a pack is {clip: base64 mp3} for one page,
   fetched once on first hover, focus or tap, then played through one shared Audio element.
   Paywall split v2: on /phrases/<guide>.html the first 3 clips are free; clip 4 onward needs Family Club (Plus).
   Phrase text stays fully public. Plus status comes from the /me check on the shared ks.session (same as daily.js). */
(function(){
  var packs={}, a=null, cur=null;
  var FREE_CLIPS=3;
  var API='https://kleinspan-api.holowise.workers.dev';
  var gated=/^\/phrases\/(?!index\.html$)[^\/]+\.html$/.test(location.pathname);
  var plus=false, order=[];
  function pack(u){ return packs[u]||(packs[u]=fetch(u).then(function(r){ if(!r.ok) throw r.status; return r.json(); }).catch(function(e){ delete packs[u]; throw e; })); }
  function parts(b){ var s=(b.getAttribute('data-say')||'').split('#'); return [s[0], s[1]]; }
  function stop(){ if(cur){ cur.classList.remove('on'); cur.setAttribute('aria-pressed','false'); } cur=null; }
  function warm(e){ var b=e.target.closest&&e.target.closest('button.say'); if(b && !isLocked(b)) pack(parts(b)[0]).catch(function(){}); }
  document.addEventListener('pointerover',warm,{passive:true}); document.addEventListener('focusin',warm); document.addEventListener('touchstart',warm,{passive:true});

  function isLocked(b){ if(!gated||plus) return false; var i=order.indexOf(b); return i>=FREE_CLIPS; }
  function session(){ try{ var s=JSON.parse(localStorage.getItem('ks.session')||'null'); return s&&s.token?s:null; }catch(e){ return null; } }
  function cachedPlus(){ var s=session(); return !!(s&&s.ent&&s.ent.plus); }

  var LOCK='<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M7 10V8a5 5 0 0 1 10 0v2h1a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h1Zm2 0h6V8a3 3 0 0 0-6 0v2Z"/></svg>';
  var gate=null;
  function showGate(b){
    if(!gate){
      gate=document.createElement('div'); gate.className='say-gate'; gate.id='say-gate'; gate.setAttribute('role','status'); gate.setAttribute('aria-live','polite');
      gate.innerHTML='<p><b>This clip is part of Family Club.</b> Unlock all Hettie audio &amp; pronunciation on every guide — try Family Club free for 7 days.</p><p class="say-gate-btns"><a class="say-gate-cta" href="/plus/">See Family Club</a> <a class="say-gate-alt" href="/learn/#/login" data-signin>Already a member? Sign in</a></p>';
      var st=document.createElement('style');
      st.textContent='button.say.say-locked{opacity:.8;border-style:dashed}'+        '.say-gate{margin:14px 0;padding:14px 16px;border:2px solid var(--ks-protea-deep,#A63A55);border-radius:14px;background:var(--card,transparent);max-width:100%}.say-gate p{margin:0 0 8px}.say-gate p:last-child{margin:0}.say-gate-btns{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:center}.say-gate-cta{display:inline-block;padding:9px 16px;border-radius:999px;background:var(--ks-protea-deep,#A63A55);color:#fff!important;font-weight:700;text-decoration:none}.say-gate-alt{font-weight:600}';
      document.head.appendChild(st);
    }
    var host=b.closest('table')||b.closest('.tbl')||b;
    var anchor=(host.closest&&host.closest('.tbl'))||host;
    if(gate.previousElementSibling!==anchor || !gate.parentNode) anchor.parentNode.insertBefore(gate,anchor.nextSibling);
    gate.hidden=false;
    b.setAttribute('aria-describedby','say-gate');
  }
  function paintLocks(){
    order.forEach(function(b,i){
      if(!gated||plus||i<FREE_CLIPS){
        if(b.classList.contains('say-locked')){ b.classList.remove('say-locked'); b.innerHTML=b.getAttribute('data-say-icon')||b.innerHTML; var o=b.getAttribute('data-say-label'); if(o) b.setAttribute('aria-label',o); b.removeAttribute('data-locked'); }
        return;
      }
      if(!b.hasAttribute('data-say-icon')){ b.setAttribute('data-say-icon',b.innerHTML); b.setAttribute('data-say-label',b.getAttribute('aria-label')||''); }
      b.classList.add('say-locked'); b.setAttribute('data-locked','plus');
      b.innerHTML=LOCK;
      b.setAttribute('aria-label',(b.getAttribute('data-say-label')||'Play')+' (Family Club)');
    });
    if(plus&&gate) gate.hidden=true;
  }
  function initGate(){
    if(!gated) return;
    order=Array.prototype.slice.call(document.querySelectorAll('button.say[data-say]'));
    if(cachedPlus()) plus=true;
    paintLocks();
    var s=session();
    if(!s) return;
    fetch(API+'/me',{headers:{'Authorization':'Bearer '+s.token},credentials:'omit',cache:'no-store'})
      .then(function(r){ if(r.status===401) return null; if(!r.ok) throw 0; return r.json(); })
      .then(function(j){ if(!j){ plus=false; paintLocks(); return; } var acc=j.account||{}; plus=!!(acc.entitlement&&acc.entitlement.plus); paintLocks(); })
      .catch(function(){ /* offline: keep cached status */ });
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',initGate); else initGate();

  document.addEventListener('click',function(e){
    var b=e.target.closest&&e.target.closest('button.say'); if(!b) return;
    if(isLocked(b)){ e.preventDefault(); if(a){ a.pause(); } stop(); showGate(b); return; }
    if(!a){ a=new Audio(); a.addEventListener('ended',stop); a.addEventListener('error',stop); }
    var same=cur===b; a.pause(); stop(); if(same) return;
    var p=parts(b); cur=b; b.classList.add('on'); b.setAttribute('aria-pressed','true');
    pack(p[0]).then(function(d){
      if(cur!==b) return;
      if(!d[p[1]]) { stop(); return; }
      a.src='data:audio/mpeg;base64,'+d[p[1]]; a.currentTime=0;
      var q=a.play(); if(q&&q.catch) q.catch(stop);
    }).catch(function(){ if(cur===b) stop(); });
  });
})();

(function(){
  var root=document.documentElement, KEY='ks-theme';
  var SUN='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  var MOON='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
  function isDark(){return root.getAttribute('data-theme')==='dark';}
  document.addEventListener('DOMContentLoaded',function(){
    var tb=document.getElementById('theme-toggle');
    function label(){ if(tb){tb.innerHTML=isDark()?SUN:MOON; tb.setAttribute('aria-label',isDark()?'Switch to light mode':'Switch to dark mode');}}
    label();

    // Header Sign in / Account pill (matches daily.js)
    if(tb&&tb.parentNode&&!tb.parentNode.querySelector('.acct-btn')){
      var s=null; try{var raw=JSON.parse(localStorage.getItem('ks.session')||'null'); if(raw&&raw.token) s=raw;}catch(x){}
      var ab=document.createElement('a'); ab.className='acct-btn'+(s&&s.ent&&s.ent.plus?' is-club':'');
      ab.href=s?'/learn/#/settings':'/learn/#/login';
      ab.textContent=s?(s.ent&&s.ent.plus?'Club ✓':'Account'):'Sign in';
      ab.setAttribute('aria-label',s?(s.ent&&s.ent.plus?'Family Club account':'Your Kleinspan account'):'Sign in to Kleinspan');
      if(!s){ ab.addEventListener('click',function(){ try{localStorage.setItem('ks.daily.return',location.pathname+(location.hash||''));}catch(x){} }); }
      tb.parentNode.insertBefore(ab,tb);
    }
    tb&&tb.addEventListener('click',function(){var n=isDark()?'light':'dark';root.setAttribute('data-theme',n);try{localStorage.setItem(KEY,n)}catch(e){};label();});
    var mb=document.getElementById('menu-toggle'), nav=document.getElementById('nav');
    mb&&mb.addEventListener('click',function(){var o=nav.classList.toggle('open');mb.setAttribute('aria-expanded',o);});
    var C=window.KLEINSPAN||{};
    document.querySelectorAll('[data-contact]').forEach(function(el){
      if(C.contactEmail){el.innerHTML='';var a=document.createElement('a');a.href='mailto:'+C.contactEmail;a.textContent=C.contactEmail;el.appendChild(a);}
    });
    var y=document.getElementById('yr'); if(y) y.textContent=new Date().getFullYear();
    // cookieless Cloudflare Web Analytics, only when a site token is set in config.js
    if(C.analyticsToken && /^[a-f0-9]{32}$/.test(C.analyticsToken)){var b=document.createElement('script');b.defer=true;b.src='https://static.cloudflareinsights.com/beacon.min.js';b.setAttribute('data-cf-beacon',JSON.stringify({token:C.analyticsToken}));document.head.appendChild(b);}
    // Luister na Hettie: play her lesson-1 intro on tap (loaded only when asked for)
    var hp=document.getElementById('hettie-play');
    if(hp){
      var st=document.getElementById('hettie-play-state'), au=null, idle=st.textContent;
      var PLAY='<svg viewBox="0 0 20 20"><path d="M7 5.5v9l7.5-4.5z" fill="currentColor"/></svg>', STOP='<svg viewBox="0 0 20 20"><rect x="6" y="6" width="8" height="8" rx="1.5" fill="currentColor"/></svg>';
      var icon=hp.querySelector('.play');
      function set(on,msg){hp.setAttribute('aria-pressed',on?'true':'false');icon.innerHTML=on?STOP:PLAY;st.textContent=msg||idle;}
      hp.addEventListener('click',function(){
        if(au&&!au.paused){au.pause();au.currentTime=0;set(false);return;}
        set(true,'Loading…');
        var go=function(){au.currentTime=0;var p=au.play();if(p&&p.catch)p.catch(function(){set(false,'Tap again to play');});set(true,'Playing, tap to stop');};
        if(au) return go();
        fetch(hp.getAttribute('data-src')).then(function(r){if(!r.ok)throw 0;return r.json();}).then(function(d){
          au=new Audio('data:'+(d.type||'audio/mpeg')+';base64,'+d.b64);
          au.addEventListener('ended',function(){set(false,'Tap to hear it again');});
          go();
        }).catch(function(){au=null;set(false,'Sorry, the audio didn’t load. Try again.');});
      });
    }
    // launch list sign-up: email + consent go to the Kleinspan Worker (stored in D1). Nothing is sent automatically.
    document.querySelectorAll('form[data-lead]').forEach(function(f){
      f.addEventListener('submit',function(e){
        e.preventDefault();
        var em=f.querySelector('input[name=email]'), ok=f.querySelector('input[name=consent]'), hp=f.querySelector('input[name=website]'), msg=f.querySelector('.lead-msg'), btn=f.querySelector('button[type=submit]');
        var v=(em.value||'').trim();
        if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)){msg.textContent='Please enter a valid email address.';em.setAttribute('aria-invalid','true');em.focus();return;}
        em.removeAttribute('aria-invalid');
        if(!ok.checked){msg.textContent='Please tick the box to agree to Kleinspan emails.';ok.focus();return;}
        btn.disabled=true; msg.textContent='Adding you…';
        fetch('https://kleinspan-api.holowise.workers.dev/lead',{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({email:v,consent:true,src:f.getAttribute('data-lead'),website:hp?hp.value:''}),credentials:'omit'})
          .then(function(r){return r.json().catch(function(){return {};}).then(function(j){if(!r.ok)throw j;return j;});})
          .then(function(){f.reset();msg.textContent='Dankie! You’re on the list. We’ll email you when new guides and lessons go live.';})
          .catch(function(j){msg.textContent=(j&&j.error==='slow_down')?'Too many tries. Please wait a minute and try again.':'Sorry, that didn’t work. Please try again in a moment.';})
          .then(function(){btn.disabled=false;});
      });
    });
    // email list: printable + opt-in Woord van die Week (Kleinspan Worker /subscribe, stored in D1). Nothing is emailed automatically; the printable downloads right here.
    document.querySelectorAll('form[data-sub]').forEach(function(f){
      var t0=Date.now(), done=f.querySelector('.sub-done'), msg=f.querySelector('.lead-msg');
      var src=f.getAttribute('data-sub'), q=/[?&]src=([a-z0-9-]{1,20})/.exec(location.search); if(q) src=(src+'-'+q[1]).slice(0,60);
      var inlaw=f.getAttribute('data-gift')==='inlaw';
      function show(again){ f.classList.add('is-done'); if(done){done.hidden=false;} msg.textContent=inlaw?(again?'You’re already signed up. Here’s your free 1-page In-Law cheat sheet:':'Dankie! You’re signed up. Your free 1-page In-Law cheat sheet is ready:'):(again?'You’re already signed up. Here’s your printable again:':'Dankie! You’re signed up. Your printable is ready:'); }
      try{ if(localStorage.getItem('ks-sub')==='1') show(true); }catch(x){}
      f.addEventListener('submit',function(e){
        e.preventDefault();
        var em=f.querySelector('input[name=email]'), ok=f.querySelector('input[name=consent]'), hp=f.querySelector('input[name=website]'), btn=f.querySelector('button[type=submit]');
        var v=(em.value||'').trim();
        if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)){msg.textContent='Please enter a valid email address.';em.setAttribute('aria-invalid','true');em.focus();return;}
        em.removeAttribute('aria-invalid');
        if(!ok.checked){msg.textContent=inlaw?'Please tick the box to get Woord van die Week and the free cheat sheet.':'Please tick the box to get Woord van die Week and the printable.';ok.focus();return;}
        btn.disabled=true; msg.textContent='Signing you up…';
        fetch('https://kleinspan-api.holowise.workers.dev/subscribe',{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({email:v,consent:true,src:src,website:hp?hp.value:'',ms:Date.now()-t0}),credentials:'omit'})
          .then(function(r){return r.json().catch(function(){return {};}).then(function(j){if(!r.ok)throw j;return j;});})
          .then(function(){f.reset();try{localStorage.setItem('ks-sub','1');}catch(x){} show(false); var a=done&&done.querySelector('a'); if(a) a.focus();})
          .catch(function(j){msg.textContent=(j&&j.error==='slow_down')?'Too many tries. Please wait a minute and try again.':(j&&j.error==='bad_email')?'Please check your email address.':'Sorry, that didn’t work. Please try again in a moment.';})
          .then(function(){btn.disabled=false;});
      });
    });
    // anonymous funnel count: a click into the course. Sends only the event name. No cookies, no IDs.
    document.addEventListener('click',function(e){
      var a=e.target.closest&&e.target.closest('a[href]'); if(!a) return;
      if(!/^(\/|\.\.\/)?learn\/(#.*)?$/.test(a.getAttribute('href'))) return;
      try{fetch('https://kleinspan-api.holowise.workers.dev/event',{method:'POST',body:'{"e":"cta_click"}',headers:{'Content-Type':'text/plain'},keepalive:true,credentials:'omit'}).catch(function(){});}catch(x){}
    });
  });
})();

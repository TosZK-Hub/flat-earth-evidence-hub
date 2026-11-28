(function(){
  var root=document.documentElement, KEY='ks-theme';
  var SUN='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  var MOON='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
  function isDark(){return root.getAttribute('data-theme')==='dark';}
  document.addEventListener('DOMContentLoaded',function(){
    var tb=document.getElementById('theme-toggle');
    function label(){ if(tb){tb.innerHTML=isDark()?SUN:MOON; tb.setAttribute('aria-label',isDark()?'Switch to light mode':'Switch to dark mode');}}
    label();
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
    // anonymous funnel count: a click into the course. Sends only the event name. No cookies, no IDs.
    document.addEventListener('click',function(e){
      var a=e.target.closest&&e.target.closest('a[href]'); if(!a) return;
      if(!/^(\/|\.\.\/)?learn\/(#.*)?$/.test(a.getAttribute('href'))) return;
      try{fetch('https://kleinspan-api.holowise.workers.dev/event',{method:'POST',body:'{"e":"cta_click"}',headers:{'Content-Type':'text/plain'},keepalive:true,credentials:'omit'}).catch(function(){});}catch(x){}
    });
  });
})();

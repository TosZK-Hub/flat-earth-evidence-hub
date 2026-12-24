/* Kleinspan lesson calendar (/kalender/).
   Family Club check reuses the same logic as /les/* (js/daily.js): the ks.session entry that /learn/ stores,
   plus a read-only GET /me on the Kleinspan Worker. Progress ticks read ks.daily.progress (local only). */
(function(){
  'use strict';
  var API='https://kleinspan-api.holowise.workers.dev';
  var $=function(s,r){return (r||document).querySelector(s)}, $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
  var root=$('[data-cal]'); if(!root) return;

  /* ---------- account (same as js/daily.js) ---------- */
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

  /* ---------- anonymous funnel events (same fire-and-forget Worker endpoint as daily.js) ---------- */
  var EVOK={calendar_view:1,calendar_open_lesson:1,calendar_locked_click:1};
  function track(name){ if(!EVOK[name]) return; try{ fetch(API+'/event',{method:'POST',body:'{"e":"'+name+'"}',headers:{'Content-Type':'text/plain'},keepalive:true,credentials:'omit'}).catch(function(){}); }catch(x){} }

  /* ---------- progress (same keys as the lesson pages) ---------- */
  var PK='ks.daily.progress', STEPS=['watch','practice','car','sheet'];
  var lessonsIdx=null; try{lessonsIdx=JSON.parse(($('#ks-lessons')||{}).textContent||'null')}catch(e){}
  function pget(){ try{ var p=JSON.parse(localStorage.getItem(PK)||'{}'); return p&&typeof p==='object'?p:{} }catch(e){ return {} } }
  function stepsOf(s){ var l=lessonsIdx&&s&&lessonsIdx.l[s]; return (l&&l.st)||STEPS }
  function pcount(e,s){ var n=0; stepsOf(s).forEach(function(k){ if(e&&e[k]) n++ }); return n }
  function prog(slug){ var p=pget(), n=pcount(p[slug],slug), last=null; try{ last=localStorage.getItem('ks.daily.last') }catch(e){}
    if(n>=stepsOf(slug).length) return 'done'; if(n>0||last===slug) return 'started'; return ''; }

  /* ---------- dates in Australia/Brisbane ---------- */
  function todayAEST(){
    try{ var p=new Intl.DateTimeFormat('en-CA',{timeZone:'Australia/Brisbane',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()), o={};
      p.forEach(function(x){o[x.type]=x.value}); if(o.year&&o.month&&o.day) return o.year+'-'+o.month+'-'+o.day; }catch(e){}
    var d=new Date(Date.now()+10*3600e3); return d.toISOString().slice(0,10);
  }
  var MON=['January','February','March','April','May','June','July','August','September','October','November','December'];
  var DOW=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  function parts(iso){ var a=iso.split('-'); return {y:+a[0],m:+a[1],d:+a[2]} }
  function iso(y,m,d){ return y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0') }
  function nice(s){ var p=parts(s); var wd=new Date(Date.UTC(p.y,p.m-1,p.d)).getUTCDay(); return DOW[wd]+' '+p.d+' '+MON[p.m-1]+' '+p.y }
  function shortD(s){ var p=parts(s); return p.d+' '+MON[p.m-1].slice(0,3) }
  function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}

  /* ---------- state ---------- */
  var lessons=[], byDate={}, today=todayAEST(), todayLessonDate=null, latestDate=null, firstDate=null;
  var isClub=false, acct=null, view=null, selected=null;
  var grid=$('[data-cal-grid]',root), title=$('[data-cal-title]',root), detail=$('[data-cal-detail]',root), status=$('[data-cal-status]'), list=$('[data-cal-list]');
  var prevB=$('[data-cal-prev]',root), nextB=$('[data-cal-next]',root), todayB=$('[data-cal-today]',root);

  function kindOf(date){
    // returns 'future' | 'today' | 'past' | 'none'
    if(date>today) return 'future';
    var ls=byDate[date];
    if(!ls) return 'none';
    if(date===todayLessonDate) return 'today';
    return 'past';
  }

  function render(){
    var y=view.y, m=view.m;
    title.textContent=MON[m-1]+' '+y;
    var first=new Date(Date.UTC(y,m-1,1)), lead=(first.getUTCDay()+6)%7, dim=new Date(Date.UTC(y,m,0)).getUTCDate();
    var h='';
    for(var i=0;i<lead;i++) h+='<div class="cal-cell is-empty" aria-hidden="true"></div>';
    for(var d=1;d<=dim;d++){
      var ds=iso(y,m,d), k=kindOf(ds), ls=byDate[ds]||[], cls='cal-cell', inner='<span class="dn"><span>'+d+'</span>', label=nice(ds), attrs='';
      if(k==='future'){
        cls+=' is-future'; inner+='</span><span class="cs">Coming soon</span>';
        attrs=' disabled aria-disabled="true"'; label+=': coming soon';
      } else if(k==='none'){
        cls+=' is-nolesson'; inner+='</span>'; attrs=' data-kind="none"'; label+=': no lesson published';
      } else {
        var names=ls.map(function(l){return l.title}).join(' + ');
        var doneAll=isClub&&ls.every(function(l){return prog(l.slug)==='done'});
        if(k==='today'){ cls+=' is-today'; inner+=(doneAll?'<span class="tk" aria-hidden="true">✓</span>':'')+'</span>'; label+=': today’s lesson, free for everyone: '+names; }
        else { cls+=' is-past'+(isClub?'':' is-locked'); inner+=(doneAll?'<span class="tk" aria-hidden="true">✓</span>':(!isClub?'<span class="lk" aria-hidden="true">🔒</span>':''))+'</span>'; label+=(isClub?': ':' (Family Club archive): ')+names; }
        inner+='<span class="lt" lang="af">'+esc(names)+'</span><span class="dot" aria-hidden="true"></span>';
        attrs=' data-kind="'+k+'"';
        if(ls.length>1) label+=' ('+ls.length+' lessons)';
      }
      if(ds===selected) cls+=' is-sel';
      h+='<button type="button" class="'+cls+'" data-date="'+ds+'"'+attrs+' aria-label="'+esc(label)+'"'+(ds===selected?' aria-pressed="true"':'')+'>'+inner+'</button>';
    }
    grid.innerHTML=h;
    var minM=firstDate?parts(firstDate):parts(today);
    prevB.disabled=(y<minM.y)||(y===minM.y&&m<=minM.m);
    var tp=parts(today); nextB.disabled=(y>tp.y)||(y===tp.y&&m>=tp.m);
  }

  function lessonBlock(l,open){
    var pr=isClub?prog(l.slug):'';
    var b='<div class="lesson"><div class="cal-badges">';
    if(l.date===todayLessonDate) b+='<span class="cal-badge today">Today · Free</span>';
    else b+='<span class="cal-badge club">'+(open?'Family Club archive':'🔒 Family Club archive')+'</span>';
    if(l.access==='club') b+='<span class="cal-badge club">Family Club lesson</span>';
    if(l.has_extended) b+='<span class="cal-badge club">Club extended edition</span>';
    if(pr==='done') b+='<span class="cal-badge done">✓ Completed</span>'; else if(pr==='started') b+='<span class="cal-badge done">Started</span>';
    b+='</div><h2 lang="af">'+esc(l.title)+'</h2><p class="cal-en">'+esc(l.en)+'</p>';
    if(open) b+='<div class="btns"><a class="btn rose" href="'+esc(l.url)+'" data-cal-open="'+esc(l.slug)+'">Open lesson →</a></div>';
    return b+'</div>';
  }

  function unlockCard(expired){
    return '<div class="cal-unlock"><p><b>Past lessons live in the Family Club calendar.</b></p>'+
      '<p>The full daily lesson calendar and archive are part of Kleinspan Family Club. Members can tap any past date to jump straight to that day’s lesson and see their progress ticks.</p>'+
      '<div class="btns"><a class="btn rose" href="/plus/">Try Family Club free for 7 days</a></div>'+
      '<p class="cal-signin">'+(expired?'Your sign-in on this device has expired. ':'Already a member? ')+'<a href="/learn/#/login" data-signin>Sign in to your account</a> to unlock the calendar straight away.</p></div>';
  }

  function showDetail(ds,focus){
    selected=ds; var k=kindOf(ds), ls=byDate[ds]||[], h='<p class="cal-date">'+esc(nice(ds))+'</p>';
    if(k==='future'){ h+='<div class="cal-badges"><span class="cal-badge soon">Coming soon</span></div><h2>Coming soon</h2><p class="cal-en">This day’s lesson isn’t out yet. A new lesson with Hettie arrives every morning.</p>'; }
    else if(k==='none'){ h+='<h2>No lesson on this day</h2><p class="cal-en">No daily lesson was published on this date.</p>'+(todayLessonDate?'<div class="btns"><button class="btn soft" type="button" data-cal-pick="'+todayLessonDate+'">See today’s lesson</button></div>':''); }
    else if(k==='today'){ ls.forEach(function(l){ h+=lessonBlock(l,true) }); }
    else if(isClub){ ls.forEach(function(l){ h+=lessonBlock(l,true) }); }
    else { ls.forEach(function(l){ h+=lessonBlock(l,false) }); h+=unlockCard(acct&&acct.expired); if(acct&&acct.signedIn&&!acct.plus) h+='<p class="cal-signin">You’re signed in'+(acct.email?' as '+esc(acct.email):'')+', but Family Club isn’t active on this account yet.</p>'; }
    detail.innerHTML=h;
    render();
    if(focus){ detail.setAttribute('tabindex','-1'); detail.focus({preventScroll:true}); if(window.innerWidth<720) detail.scrollIntoView({behavior:'smooth',block:'nearest'}); }
  }

  function renderList(){
    if(!list) return;
    var arr=lessons.filter(function(l){return l.date<=today && (!latestDate||l.date<=latestDate)}).slice().sort(function(a,b){return a.date<b.date?1:a.date>b.date?-1:0});
    list.innerHTML=arr.map(function(l){
      var isT=l.date===todayLessonDate, open=isT||isClub, pr=isClub?prog(l.slug):'';
      return '<li><span class="ld">'+esc(shortD(l.date))+'</span><span class="lt2"><b lang="af">'+esc(l.title)+(pr==='done'?' <span class="cal-badge done">✓ Completed</span>':'')+'</b><small>'+esc(l.en)+(isT?' · Today · Free':(isClub?' · Family Club archive':' · 🔒 Family Club archive'))+'</small></span>'+
        (open?'<a href="'+esc(l.url)+'" data-cal-open="'+esc(l.slug)+'">Open lesson →</a>':'<button type="button" class="lnk" data-cal-pick="'+l.date+'">See details</button>')+'</li>';
    }).join('');
  }

  function renderStatus(){
    if(!status) return;
    if(isClub){ status.textContent='Family Club ✓ · every past lesson is open for you'; status.classList.add('is-club'); }
    else { status.innerHTML='Preview · today’s lesson is free. Past dates are for Family Club · <a href="/plus/">Try 7 days free</a>'; status.classList.remove('is-club'); }
  }

  grid.addEventListener('click',function(e){
    var b=e.target.closest('button[data-date]'); if(!b||b.disabled) return;
    var ds=b.getAttribute('data-date'), k=b.getAttribute('data-kind');
    if(k==='past'&&!isClub) track('calendar_locked_click');
    showDetail(ds,true);
  });
  document.addEventListener('click',function(e){
    var p=e.target.closest&&e.target.closest('[data-cal-pick]');
    if(p){ var ds=p.getAttribute('data-cal-pick'); var pp=parts(ds); view={y:pp.y,m:pp.m}; if(kindOf(ds)==='past'&&!isClub) track('calendar_locked_click'); showDetail(ds,true); var c=$('#calendar'); if(c&&window.innerWidth<720) c.scrollIntoView({behavior:'smooth'}); return; }
    var o=e.target.closest&&e.target.closest('[data-cal-open]'); if(o) track('calendar_open_lesson');
  });
  prevB.addEventListener('click',function(){ view.m--; if(view.m<1){view.m=12;view.y--} render(); });
  nextB.addEventListener('click',function(){ view.m++; if(view.m>12){view.m=1;view.y++} render(); });
  todayB.addEventListener('click',function(){ var t=parts(todayLessonDate||today); view={y:t.y,m:t.m}; showDetail(todayLessonDate||today,false); });

  function start(data){
    lessons=(data&&data.lessons||[]).filter(function(l){return l&&/^\d{4}-\d{2}-\d{2}$/.test(l.date)&&l.slug});
    lessons.forEach(function(l){ (byDate[l.date]=byDate[l.date]||[]).push(l); if(!firstDate||l.date<firstDate) firstDate=l.date; if(l.date<=today&&(!latestDate||l.date>latestDate)) latestDate=l.date; });
    todayLessonDate=latestDate;
    var t=parts(todayLessonDate||today); view={y:t.y,m:t.m};
    renderStatus(); renderList(); showDetail(todayLessonDate||today,false);
    track('calendar_view');
    if(session()){
      if(cachedPlus()){ isClub=true; renderStatus(); renderList(); showDetail(selected,false); }
      me().then(function(m){ acct=m; var on=!!(m&&m.plus); if(on!==isClub){ isClub=on; } renderStatus(); renderList(); showDetail(selected,false); });
    }
  }
  fetch('/lessons-calendar.json',{cache:'no-cache'}).then(function(r){ if(!r.ok) throw 0; return r.json() }).then(start).catch(function(){
    detail.innerHTML='<p>Sorry, the calendar didn’t load. <a href="/lesse/">Browse all lessons</a> instead.</p>';
  });
  window.addEventListener('storage',function(e){ if(e.key===PK||e.key==='ks.daily.last'){ renderList(); showDetail(selected,false); } });
})();

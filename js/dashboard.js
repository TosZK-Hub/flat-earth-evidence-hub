/* Kleinspan learning dashboard (/dashboard/). Static, $0 cost.
   Reads only real stored data (localStorage + Stage 2 per-child daily-sync when signed in):
   ks.daily.progress, ks.daily.weak, ks.daily.days, ks.daily.last, ks.srs.v1, ks.challenge.v1,
   ks.dash.goal, ks.session (/me entitlement & child profiles), and /learn/ progress (ks.active + ks.ev.<profile>). */
(function(){
  'use strict';
  var API='https://kleinspan-api.holowise.workers.dev';
  var $=function(s,r){return (r||document).querySelector(s)}, $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function ls(k,fb){ try{ var v=JSON.parse(localStorage.getItem(k)||'null'); return v==null?fb:v }catch(e){ return fb } }
  function rawLS(k){ try{ return localStorage.getItem(k) }catch(e){ return null } }
  function setLS(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)) }catch(e){} }
  function dayKey(d){ d=d||new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
  function shiftDay(key,n){ var p=key.split('-'); var d=new Date(+p[0],+p[1]-1,+p[2]+n); return dayKey(d); }

  var idx=null; try{ idx=JSON.parse(($('#ks-lessons')||{}).textContent||'null') }catch(e){}
  var DEF=['watch','practice','car','sheet'];
  function stepsOf(s){ var l=idx&&idx.l&&idx.l[s]; return (l&&l.st)||DEF }
  function progress(){ var p=ls('ks.daily.progress',{}); return p&&typeof p==='object'?p:{} }
  function pcount(e,s){ var n=0; stepsOf(s).forEach(function(k){ if(e&&e[k]) n++ }); return n }
  function isDone(s){ var e=progress()[s]; return !!e&&pcount(e,s)>=stepsOf(s).length }

  function activeProfileId(){
    var a=ls('ks.active',null);
    if(typeof a==='string'&&a) return a;
    var r=rawLS('ks.active');
    return (r&&r!=='null')?r:'guest';
  }
  function session(){ try{ var s=JSON.parse(localStorage.getItem('ks.session')||'null'); return s&&s.token?s:null }catch(e){ return null } }

  var meState={ email:'', children:[], isClub:false };
  (function initMeFromSession(){
    var s=session();
    if(!s) return;
    meState.email=(s.email||(s.account&&s.account.email)||'');
    meState.children=Array.isArray(s.children)?s.children:[];
    meState.isClub=!!(s.ent&&s.ent.plus);
  })();

  function activeChildObj(){
    var aid=activeProfileId();
    for(var i=0;i<meState.children.length;i++){
      if(meState.children[i]&&meState.children[i].id===aid) return meState.children[i];
    }
    return meState.children[0]||null;
  }

  /* activity days */
  function activeDays(){
    var days={}, d=ls('ks.daily.days',{})||{};
    Object.keys(d).forEach(function(k){ var e=d[k]||{}; if((e.steps||0)>0||(e.words||0)>0||(e.sec||0)>0||(e.practice||0)>0||(e.lessons&&e.lessons.length)) days[k]=1; });
    var p=progress();
    Object.keys(p).forEach(function(s){ var e=p[s]||{}; Object.keys(e).forEach(function(k){ if(typeof e[k]==='number'&&e[k]>1e12) days[dayKey(new Date(e[k]))]=1; }); });
    return days;
  }
  function streak(){
    var days=activeDays(), t=dayKey(), n=0, cur=days[t]?t:shiftDay(t,-1);
    while(days[cur]){ n++; cur=shiftDay(cur,-1); }
    return {n:n, today:!!days[t]};
  }

  /* ---------- course progress (/learn/, distinct from daily) ---------- */
  function courseItemCount(){
    var active=activeProfileId();
    var ev=ls('ks.ev.'+active,[]);
    if((!Array.isArray(ev)||!ev.length)&&active!=='guest'&&!session()) ev=ls('ks.ev.guest',[]);
    if(!Array.isArray(ev)||!ev.length) return 0;
    var ids={};
    ev.forEach(function(m){ if(Array.isArray(m)&&typeof m[1]==='string') ids[m[1]]=1; });
    return Object.keys(ids).length;
  }

  // Completed course lessons for the active profile (review rounds 'rv' and streak freezes 'fz' don't count).
  function courseLessonCount(){
    var active=activeProfileId();
    var ev=ls('ks.ev.'+active,[]);
    if((!Array.isArray(ev)||!ev.length)&&active!=='guest'&&!session()) ev=ls('ks.ev.guest',[]);
    if(!Array.isArray(ev)) return 0;
    var ids={};
    ev.forEach(function(m){ if(Array.isArray(m)&&typeof m[1]==='string'&&m[1]!=='rv'&&m[1]!=='fz') ids[m[1]]=1; });
    return Object.keys(ids).length;
  }

  function paintCourse(){
    var n=courseItemCount();
    var ch=activeChildObj();
    var who=ch&&ch.name?(' for '+esc(ch.name)):'';
    var card=$('[data-course-card]');
    var line=$('[data-course]');
    if(card){
      if(n>0){
        card.innerHTML='<p class="course-stat">'+n+' <small>course item'+(n===1?'':'s')+' recorded'+who+'</small></p>'+
          '<p class="course-meta">Tracked separately from your daily lessons. Beginner Unit 1 and Graad 1 Unit 1 are free; Family Club unlocks Beginner to Graad 12 (modelled on CAPS FAL).</p>'+
          '<a class="btn soft" href="/learn/">Continue full course</a>';
      } else {
        card.innerHTML='<p class="course-stat">0 <small>course items started'+who+'</small></p>'+
          '<p class="course-meta">Start with Beginner Unit 1 (<span lang="af">Hallo!</span>, 7 lessons) or Graad 1 Unit 1 — free with no account. Tracked separately from daily lessons.</p>'+
          '<a class="btn soft" href="/learn/">Start Beginner Unit 1</a>';
      }
    }
    if(line){
      if(n>0){
        line.hidden=false;
        line.innerHTML='Full course (/learn/): '+n+' course item'+(n===1?'':'s')+' recorded'+who+'. <a href="/learn/">Continue the course</a>.';
      } else {
        line.hidden=true;
      }
    }
  }

  /* ---------- account saving status + multi-child profile switcher ---------- */
  function paintAccountBar(){
    var s=session();
    var txt=$('[data-sync-txt]'), acts=$('[data-sync-acts]'), pbar=$('[data-profile-bar]');
    var ch=activeChildObj();
    if(pbar){
      if(s && meState.children.length>1){
        pbar.hidden=false;
        var aid=ch?ch.id:activeProfileId();
        pbar.innerHTML='<span class="profile-lbl">Active learner:</span>'+meState.children.map(function(c){
          var active=c.id===aid;
          return '<button type="button" class="profile-pill" data-switch-child="'+esc(c.id)+'" aria-pressed="'+(active?'true':'false')+'">'+esc(c.name||'Learner')+'</button>';
        }).join('');
        $$('[data-switch-child]',pbar).forEach(function(btn){
          btn.addEventListener('click',function(){
            var cid=btn.getAttribute('data-switch-child');
            if(!cid) return;
            var DS=window.KLEINSPAN_DAILY_SYNC;
            setLS('ks.active',cid);
            if(DS&&typeof DS.switchChild==='function'){
              btn.disabled=true;
              Promise.resolve(DS.switchChild(cid)).then(function(){ repaintAll(); }).catch(function(){ repaintAll(); });
            } else {
              setLS('ks.active',cid);
              repaintAll();
            }
          });
        });
      } else {
        pbar.hidden=true;
        pbar.innerHTML='';
      }
    }
    if(txt&&acts){
      if(s){
        var who=ch&&ch.name?' for <strong>'+esc(ch.name)+'</strong>':'';
        var em=meState.email?' ('+esc(meState.email)+')':'';
        txt.innerHTML='<strong>Synced to your account'+em+'</strong>'+who+'. Daily lessons, goal, flashcards and course progress sync across devices.';
        var portalBtn=meState.isClub?'<button type="button" class="btn soft dash-export-btn" data-manage-sub>Manage subscription</button>':'';
        acts.innerHTML=portalBtn+'<button type="button" class="btn soft dash-export-btn" data-export-json>Download my data (JSON)</button>';
        var mb=$('[data-manage-sub]',acts);
        if(mb) mb.addEventListener('click',function(){
          var sess=session(); if(!sess||!sess.token){ location.href='/learn/#/account'; return; }
          mb.disabled=true; mb.textContent='Opening…';
          var api=(window.KLEINSPAN_API||'https://kleinspan-api.holowise.workers.dev').replace(new RegExp("/+$"), '');
          fetch(api+'/billing/portal',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+sess.token},body:'{}'})
            .then(function(r){ return r.ok?r.json():Promise.reject(new Error('portal')); })
            .then(function(d){ if(d&&String(d.url||'').indexOf('https://billing.stripe.com/')===0){ location.href=d.url; } else { location.href='/learn/#/account'; } })
            .catch(function(){ location.href='/learn/#/account'; });
        });
        var eb=$('[data-export-json]',acts);
        if(eb) eb.addEventListener('click',function(){
          var DS=window.KLEINSPAN_DAILY_SYNC;
          if(DS&&typeof DS.downloadExport==='function'){
            eb.disabled=true; eb.textContent='Preparing…';
            Promise.resolve(DS.downloadExport()).then(function(){ eb.textContent='Downloaded'; setTimeout(function(){ eb.textContent='Download my data (JSON)'; eb.disabled=false; },2000); }).catch(function(){ eb.textContent='Try again'; eb.disabled=false; });
          }
        });
      } else {
        txt.innerHTML='<strong>Saved on this device only.</strong> Sign in with a free Kleinspan account to sync daily lessons, goal, flashcards and course progress across devices.';
        acts.innerHTML='<a class="btn soft dash-export-btn" href="/learn/#/login" data-signin>Sign in</a>';
      }
    }
  }

  /* ---------- streak + goal ---------- */
  var GOALS={lessons:{n:1,unit:'lesson'},words:{n:5,unit:'words'},minutes:{n:10,unit:'min'}};
  function goalKind(){ var g=ls('ks.dash.goal',null); return g&&GOALS[g.kind]?g.kind:'lessons'; }
  function goalValue(kind){
    var d=(ls('ks.daily.days',{})||{})[dayKey()]||{};
    if(kind==='words') return d.words||0;
    if(kind==='minutes') return Math.floor((d.sec||0)/60);
    if(d.lessons&&d.lessons.length) return d.lessons.length;
    var p=progress(), n=0, t=dayKey();
    Object.keys(p).forEach(function(s){ var e=p[s]||{}; if(pcount(e,s)>=stepsOf(s).length){ var last=Math.max.apply(null,Object.keys(e).map(function(k){return typeof e[k]==='number'?e[k]:0})); if(last&&dayKey(new Date(last))===t) n++; } });
    return n;
  }
  function paintGoal(){
    var kind=goalKind(), g=GOALS[kind], v=goalValue(kind), frac=Math.min(1,v/g.n);
    var fg=$('[data-ring-fg]'), C=2*Math.PI*52;
    if(fg){ fg.style.strokeDasharray=C.toFixed(1); fg.style.strokeDashoffset=(C*(1-frac)).toFixed(1); }
    $('[data-goal-num]').textContent=Math.min(v,g.n)+'/'+g.n;
    $('[data-goal-unit]').textContent=g.unit;
    var ring=$('[data-ring]'); ring.setAttribute('aria-label','Daily goal: '+v+' of '+g.n+' '+g.unit+(frac>=1?', goal reached':'') );
    ring.classList.toggle('met',frac>=1);
    $$('input[name=goal]').forEach(function(i){ i.checked=i.value===kind; });
    var s=streak();
    $('[data-streak]').textContent=s.n;
    $('[data-streak-lbl]').textContent=s.n===1?'day streak':'day streak';
    $('[data-streak-note]').textContent=s.n===0?'Finish a lesson step today to start a streak.':s.today?(frac>=1?'Today’s goal is done. Lekker!':'Today counts. Keep it going tomorrow.'):'Learn something today to keep your streak.';
  }
  $$('input[name=goal]').forEach(function(i){ i.addEventListener('change',function(){ if(i.checked){ setLS('ks.dash.goal',{kind:i.value,u:Date.now()}); paintGoal(); } }); });

  /* ---------- lessons, recommendation ---------- */
  var lessons=[];
  function fmtDate(s){ if(!s) return ''; var p=s.split('-'); var M=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']; return (+p[2])+' '+M[+p[1]-1]; }
  function recommend(){
    if(!lessons.length) return null;
    var today=lessons[lessons.length-1];
    if(!isDone(today.slug)) return {l:today,why:'Today’s lesson'};
    for(var i=lessons.length-2;i>=0;i--){ if(!isDone(lessons[i].slug)) return {l:lessons[i],why:'Next lesson you haven’t finished'}; }
    return {l:today,why:'All caught up. Replay today’s lesson'};
  }
  function paintLessons(){
    var p=progress(), done=0, started=0;
    var ul=$('[data-lesson-list]'); ul.innerHTML='';
    lessons.slice().reverse().forEach(function(l){
      var e=p[l.slug], n=pcount(e,l.slug), tot=stepsOf(l.slug).length, st=n>=tot?'done':n>0?'started':'new';
      if(st==='done') done++; if(n>0) started++;
      var li=document.createElement('li'); li.className='dl-'+st; li.setAttribute('data-slug',l.slug);
      li.innerHTML='<span class="dl-tick" aria-hidden="true">'+(st==='done'?'✓':st==='started'?'◐':'○')+'</span>'+
        '<a href="'+esc(l.url||('/les/'+l.slug+'/'))+'"><b lang="af">'+esc(l.title)+'</b> <span class="muted">'+esc(l.en||'')+'</span></a>'+
        '<span class="dl-meta">'+fmtDate(l.date)+(l.access==='club'?' · <span class="pill club">Club</span>':'')+'</span>'+
        '<span class="sr-only">'+(st==='done'?'Completed':st==='started'?'Started, '+n+' of '+tot+' steps':'Not started')+'</span>';
      ul.appendChild(li);
    });
    $('[data-lesson-sum]').textContent=done+' of '+lessons.length+' lessons completed'+(started>done?' · '+(started-done)+' in progress':'');
    var r=recommend(), box=$('[data-next]');
    if(r){
      var l=r.l;
      box.innerHTML='<p class="kicker">'+esc(r.why)+'</p><p class="next-t" lang="af">'+esc(l.title)+'</p><p class="muted">'+esc(l.en||'')+(l.access==='club'?' · Family Club lesson':' · Free')+'</p>'+
        '<a class="btn rose" href="'+esc(l.url||('/les/'+l.slug+'/'))+'" data-next-link data-slug="'+esc(l.slug)+'">'+(isDone(l.slug)?'Open lesson':'Start lesson')+'</a>';
    } else box.innerHTML='<p class="muted">Lesson list unavailable. <a href="/lesse/">Browse all lessons</a>.</p>';
  }

  /* ---------- Top hero: One clear next step + useful empty state ---------- */
  function paintHero(){
    var kEl=$('[data-hero-kicker]'), tEl=$('[data-hero-title]'), dEl=$('[data-hero-desc]'), aEl=$('[data-hero-acts]');
    if(!kEl||!tEl||!dEl||!aEl) return;
    var p=progress(), startedDaily=0, doneDaily=0;
    Object.keys(p).forEach(function(s){ var n=pcount(p[s],s); if(n>0) startedDaily++; if(n>=stepsOf(s).length) doneDaily++; });
    var rSrs=srsStats(), due=rSrs?rSrs.s.due:0, tracked=rSrs?rSrs.s.tracked:0;
    var wk=weak().length;
    var cItems=courseItemCount();
    var rec=recommend();
    var todaySlug=(rec&&rec.l&&rec.l.slug)||'kuier';
    var todayUrl='/les/'+todaySlug+'/';

    // Check unfinished last daily lesson
    var lastRaw=ls('ks.daily.last',null);
    var lastSlug=(lastRaw&&typeof lastRaw==='object')?lastRaw.slug:(typeof lastRaw==='string'?lastRaw:rawLS('ks.daily.last'));
    var inProg=null;
    if(lastSlug&&idx&&idx.l&&idx.l[lastSlug]&&!isDone(lastSlug)&&pcount(p[lastSlug],lastSlug)>0){
      inProg={slug:lastSlug, title:idx.l[lastSlug].t, n:pcount(p[lastSlug],lastSlug), tot:stepsOf(lastSlug).length};
    }

    // Signed in with no saved lesson yet (2 Jan 2027): send them straight to the free Beginner first lesson.
    var courseDone=courseLessonCount();
    if(session() && courseDone===0 && doneDaily===0){
      kEl.textContent='Start here';
      tEl.removeAttribute('lang');
      tEl.textContent='Start your first lesson';
      dEl.textContent='You haven’t saved a lesson yet. Begin with the free Beginner lesson “Hallo en totsiens”: Hettie explains it first, then you practise. A few minutes, and you can stop any time.';
      aEl.innerHTML='<a class="btn rose" href="/learn/#/begin" data-first-lesson>Start your first lesson</a>'+(startedDaily>0?'<a class="btn soft" href="'+esc(todayUrl)+'">Continue today’s lesson</a>':'<a class="btn soft" href="'+esc(todayUrl)+'">Or try today’s free lesson</a>');
      return;
    }

    var isEmpty=(startedDaily===0 && tracked===0 && wk===0 && cItems===0);
    if(isEmpty){
      kEl.textContent='Start here';
      tEl.removeAttribute('lang');
      tEl.textContent='Ready to start your Afrikaans?';
      dEl.textContent='Pick one short lesson to begin — no sign-in needed. Your streak, words learnt and revision schedule will appear here as you go.';
      aEl.innerHTML='<a class="btn rose" href="'+esc(todayUrl)+'">Start today’s free lesson</a><a class="btn soft" href="/learn/">Open Beginner Unit 1 (free)</a>';
      return;
    }

    if(inProg){
      kEl.textContent='Your next step · Pick up where you left off';
      tEl.setAttribute('lang','af');
      tEl.textContent=inProg.title;
      dEl.textContent=inProg.n+' of '+inProg.tot+' steps done in this daily lesson.'+(due?' You also have '+due+' flashcard'+(due===1?'':'s')+' due for review.':'');
      aEl.innerHTML='<a class="btn rose" href="/les/'+esc(inProg.slug)+'/">Continue lesson</a>'+(due?'<a class="btn soft" href="/practice/#srs">Review flashcards ('+due+')</a>':'<a class="btn soft" href="/learn/">Open full course</a>');
    } else if(due>0){
      kEl.textContent='Your next step · Words due';
      tEl.removeAttribute('lang');
      tEl.textContent=due+' flashcard'+(due===1?' is':'s are')+' ready to review';
      dEl.textContent='A quick two-minute review keeps your practised Afrikaans words fresh.';
      aEl.innerHTML='<a class="btn rose" href="/practice/#srs">Start Review ('+due+' due)</a><a class="btn soft" href="'+esc(todayUrl)+'">Open today’s lesson</a>';
    } else if(wk>0){
      kEl.textContent='Your next step · Quick revision';
      tEl.removeAttribute('lang');
      tEl.textContent=wk+' weak word'+(wk===1?'':'s')+' to clear';
      dEl.textContent='Get each missed word right once and it clears from your revision list.';
      aEl.innerHTML='<a class="btn rose" href="#weak">Revise weak words ('+wk+')</a><a class="btn soft" href="'+esc(todayUrl)+'">Open today’s lesson</a>';
    } else if(cItems>0 && doneDaily===0){
      kEl.textContent='Your next step · Full course';
      tEl.removeAttribute('lang');
      tEl.textContent='Continue your full course';
      dEl.textContent='You have '+cItems+' course item'+(cItems===1?'':'s')+' recorded. Pick up in the course or try today’s free daily lesson.';
      aEl.innerHTML='<a class="btn rose" href="/learn/">Continue full course</a><a class="btn soft" href="'+esc(todayUrl)+'">Try today’s lesson</a>';
    } else if(rec){
      kEl.textContent='Your next step · '+rec.why;
      tEl.setAttribute('lang','af');
      tEl.textContent=rec.l.title;
      dEl.textContent=(rec.l.en||'')+(rec.l.access==='club'?' · Family Club lesson':' · Free daily lesson');
      aEl.innerHTML='<a class="btn rose" href="'+esc(rec.l.url||todayUrl)+'">'+(isDone(rec.l.slug)?'Replay lesson':'Start lesson')+'</a><a class="btn soft" href="/practice/#challenge">Daily 5-question challenge</a>';
    }
  }

  /* ---------- Real-data Milestones (no invented counts or peer comparisons) ---------- */
  function paintMilestones(){
    var ul=$('[data-mile-list]'), sum=$('[data-mile-sum]');
    if(!ul) return;
    var p=progress(), anyStep=false, doneCount=0;
    Object.keys(p).forEach(function(s){ var n=pcount(p[s],s); if(n>0) anyStep=true; if(n>=stepsOf(s).length) doneCount++; });
    var st=streak().n;
    var rSrs=srsStats(), tracked=rSrs?rSrs.s.tracked:0;
    var cItems=courseItemCount();
    var items=[
      { label:'First lesson step completed', ok: anyStep || cItems>0 },
      { label:'First daily lesson finished', ok: doneCount>=1 },
      { label:'3-day learning streak', ok: st>=3 },
      { label:'10 words tracked in Practice Hub', ok: tracked>=10 },
      { label:'Full course (/learn/) started', ok: cItems>=1 }
    ];
    var earned=items.filter(function(x){ return x.ok }).length;
    if(sum) sum.textContent=earned?(earned+' of '+items.length+' milestones unlocked from your saved progress.'):'Start your first lesson to unlock your first milestone.';
    ul.innerHTML=items.map(function(x){
      return '<li class="mile-item'+(x.ok?' is-done':'')+'"><span class="mile-tick" aria-hidden="true">'+(x.ok?'✓':'·')+'</span><span>'+esc(x.label)+'</span></li>';
    }).join('');
  }

  /* ---------- membership (read-only /me) ---------- */
  function paintMember(state){
    var box=$('[data-member]'); if(!box) return;
    if(state==='club') box.innerHTML='<p class="mem-badge is-club">Kleinspan Family Club <span aria-hidden="true">✓</span> active</p><p class="muted">Every lesson, printable worksheet, car-ride MP3 and course unit is unlocked.</p><a class="btn soft" href="/kalender/">Open the lesson calendar</a>';
    else if(state==='signed') box.innerHTML='<p class="mem-badge">Free account</p><p class="muted">Today’s lesson is free every day. Kleinspan Family Club adds the full course, printable worksheets and car-ride MP3s.</p><a class="btn rose" href="/plus/">Try Family Club free</a>';
    else box.innerHTML='<p class="mem-badge">Free</p><p class="muted">Today’s lesson is free every day, no sign-in. Kleinspan Family Club adds the full course, printable worksheets and car-ride MP3s.</p><div class="mem-acts"><a class="btn rose" href="/plus/">Try Family Club free</a> <a href="/learn/#/login" data-signin>Sign in</a></div>';
  }
  function refreshMember(){
    var s=session();
    if(!s){ paintMember('free'); return; }
    paintMember(meState.isClub?'club':'signed');
    fetch(API+'/me',{headers:{'Authorization':'Bearer '+s.token},credentials:'omit',cache:'no-store'})
      .then(function(r){ if(r.status===401){ paintMember('free'); return null } return r.ok?r.json():null })
      .then(function(j){
        if(!j) return;
        var a=j.account||{};
        meState.email=a.email||meState.email;
        if(Array.isArray(j.children)) meState.children=j.children;
        meState.isClub=!!(a.entitlement&&a.entitlement.plus);
        paintMember(meState.isClub?'club':'signed');
        paintAccountBar();
        paintCourse();
      })
      .catch(function(){});
  }

  /* ---------- weak words + mini drill ---------- */
  function weak(){ var w=ls('ks.daily.weak',{}); if(!w||typeof w!=='object'||Array.isArray(w)) return []; return Object.keys(w).map(function(k){ var e=w[k]||{}; e._k=k; return e; }).filter(function(e){ return e.af&&e.en; }).sort(function(a,b){ return (b.miss||0)-(a.miss||0)||(b.t||0)-(a.t||0); }); }
  function clearWeak(k){ var w=ls('ks.daily.weak',{}); if(w&&w[k]){ delete w[k]; setLS('ks.daily.weak',w); } }
  function shuffle(a){ a=a.slice(); for(var i=a.length-1;i>0;i--){ var j=Math.floor(Math.random()*(i+1)); var t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
  function paintWeak(){
    var list=weak(), box=$('[data-weak]'); if(!box) return;
    if(!list.length){ box.innerHTML='<p class="weak-empty" data-weak-empty>No weak words right now. Mooi so! Miss a word in a lesson practice and it will show up here.</p>'; $('[data-drill]').hidden=true; return; }
    box.innerHTML='<ul class="weak-list" data-weak-list>'+list.slice(0,12).map(function(e){ return '<li data-k="'+esc(e._k)+'"><b lang="af">'+esc(e.af)+'</b> <span>'+esc(e.en)+'</span>'+(e.miss>1?' <small class="muted">missed '+e.miss+'×</small>':'')+'</li>'; }).join('')+'</ul>'+
      (list.length>12?'<p class="muted fine">Showing 12 of '+list.length+'.</p>':'')+
      '<button class="btn rose" type="button" data-review>Review weak words ('+list.length+')</button>';
    $('[data-review]',box).addEventListener('click',startDrill);
  }
  var drill=null;
  function startDrill(){
    var pool=weak(); if(!pool.length) return;
    drill={qs:shuffle(pool).slice(0,8),k:0,right:0,all:pool};
    $('[data-drill]').hidden=false; renderDrill();
    $('[data-drill]').scrollIntoView({behavior:'smooth',block:'nearest'});
  }
  function renderDrill(){
    var d=$('[data-drill]');
    if(drill.k>=drill.qs.length){
      d.innerHTML='<div class="drill-done"><p class="prac-q">'+drill.right+' of '+drill.qs.length+' right</p><p class="prac-hint">'+(weak().length?'Words you got right are cleared. The rest stay here for next time.':'All cleared. Baie goed!')+'</p><button class="btn soft" type="button" data-drill-close>Close revision</button></div>';
      $('[data-drill-close]',d).addEventListener('click',function(){ d.hidden=true; repaintAll(); });
      paintWeakKeepDrill();
      return;
    }
    var q=drill.qs[drill.k];
    var others=shuffle(drill.all.filter(function(x){ return x.en!==q.en; }));
    var seen={}; others=others.filter(function(x){ if(seen[x.en]) return false; seen[x.en]=1; return true; }).slice(0,2);
    if(others.length<2){
      lessons.forEach(function(l){ if(others.length<2&&l.en&&l.en!==q.en&&!others.some(function(o){return o.en===l.en})) others.push({en:l.en}); });
    }
    var opts=shuffle([q].concat(others));
    d.innerHTML='<div class="prac-top"><span>Revision '+(drill.k+1)+' of '+drill.qs.length+'</span></div>'+
      '<p class="prac-q">What does <span lang="af">'+esc(q.af)+'</span> mean?</p>'+
      '<div class="opts" role="group" aria-label="Answers">'+opts.map(function(o,i){ return '<button class="opt" type="button" data-i="'+i+'">'+esc(o.en)+'</button>'; }).join('')+'</div>'+
      '<p class="prac-fb" role="status" aria-live="polite"></p>';
    $$('.opt',d).forEach(function(b){
      b.addEventListener('click',function(){
        var o=opts[+b.getAttribute('data-i')], ok=o.en===q.en, fb=$('.prac-fb',d);
        $$('.opt',d).forEach(function(x){ x.disabled=true; if(opts[+x.getAttribute('data-i')].en===q.en) x.classList.add('right'); });
        if(ok){ drill.right++; try{ if(window.KleinspanSRS) window.KleinspanSRS.recordAnswer(q.slug||String(q._k).split('|')[0],q,true); }catch(e){} clearWeak(q._k); fb.className='prac-fb ok'; fb.textContent='Mooi so! Cleared from your weak words.'; }
        else { b.classList.add('wrong'); try{ if(window.KleinspanSRS) window.KleinspanSRS.recordAnswer(q.slug||String(q._k).split('|')[0],q,false); }catch(e){} fb.className='prac-fb no'; fb.textContent='Not quite: '+q.af+' means '+q.en+'.'; }
        var n=document.createElement('button'); n.type='button'; n.className='btn prac-next'; n.textContent=drill.k+1<drill.qs.length?'Next word':'See results';
        n.addEventListener('click',function(){ drill.k++; renderDrill(); }); d.appendChild(n); n.focus({preventScroll:true});
      });
    });
  }
  function paintWeakKeepDrill(){
    var list=weak(), box=$('[data-weak]');
    if(!list.length){ box.innerHTML='<p class="weak-empty" data-weak-empty>No weak words right now. Mooi so!</p>'; return; }
    box.innerHTML='<ul class="weak-list" data-weak-list>'+list.slice(0,12).map(function(e){ return '<li data-k="'+esc(e._k)+'"><b lang="af">'+esc(e.af)+'</b> <span>'+esc(e.en)+'</span></li>'; }).join('')+'</ul>';
  }

  /* ---------- vocabulary mastery, daily challenge, progress summary ---------- */
  function srsStats(){ var S=window.KleinspanSRS; if(!S) return null; try{ return {s:S.stats(), all:S.all()}; }catch(e){ return null; } }
  function paintSRS(){
    var box=$('[data-srs-counts]'); if(!box) return;
    var r=srsStats();
    if(!r){ box.innerHTML='<p class="muted">Review stats are unavailable right now.</p>'; return; }
    var s=r.s;
    box.innerHTML='<div class="srs-count due"><b data-srs-due>'+s.due+'</b><span>Due today</span></div>'+
      '<div class="srs-count learning"><b data-srs-learning>'+s.learning+'</b><span>Learning</span></div>'+
      '<div class="srs-count mastered"><b data-srs-mastered>'+s.mastered+'</b><span>Mastered</span></div>';
    var denom=s.tracked||0, pct=denom?Math.round(s.mastered/denom*100):0;
    var fill=$('[data-srs-fill]'); if(fill) fill.style.width=pct+'%';
    var bar=$('[data-srs-bar]'); if(bar) bar.setAttribute('aria-label','Mastery: '+s.mastered+' of '+denom+' practised words mastered');
    var note=$('[data-srs-note]');
    if(note) note.textContent=denom?(s.mastered+' of '+denom+' practised words mastered ('+pct+'%). A word counts as mastered once its review gap reaches 21 days.'):'Answer a few lesson practice questions or review flashcards to start tracking words.';
    var cta=$('[data-start-review]'); if(cta) cta.textContent=s.due?'Start Review ('+s.due+' due)':'Start Review';
  }
  function paintChallenge(){
    var box=$('[data-challenge-card]'); if(!box) return;
    var S=window.KleinspanSRS, t=null, badges=0;
    try{ if(S){ t=S.challengeToday(); badges=S.badges(); } }catch(e){}
    if(t&&t.done){
      box.innerHTML='<p class="ch-status is-done" data-ch-status><span class="ch-star" aria-hidden="true">★</span> Completed today · <b data-ch-score>'+esc(t.score)+'/'+esc(t.total)+'</b></p>'+
        '<p class="muted">Daily Challenge badge earned. A new set of 5 questions unlocks tomorrow.</p>'+
        '<a class="btn soft" href="/practice/#challenge" data-ch-link>See today’s result</a>';
    } else {
      box.innerHTML='<p class="ch-status" data-ch-status>Ready</p>'+
        '<p class="muted">Five quick questions: words, listening, and word order or <span lang="af">nie … nie</span>. Finishing it counts towards your streak.</p>'+
        '<a class="btn rose" href="/practice/#challenge" data-ch-link>Start today’s challenge</a>';
    }
    if(badges) box.innerHTML+='<p class="fine muted">Daily Challenge badges earned: '+badges+'</p>';
  }
  function lessonsCompleted(){
    var n=0; lessons.forEach(function(l){ if(isDone(l.slug)) n++; }); return n;
  }
  function summaryText(){
    var st=streak(), r=srsStats(), done=lessonsCompleted(), total=lessons.length, cItems=courseItemCount();
    var lines=['Kleinspan progress summary',''];
    var d=new Date(); lines.push('Date: '+d.toLocaleDateString('en-AU',{day:'numeric',month:'long',year:'numeric'}));
    var ch=activeChildObj(); if(ch&&ch.name) lines.push('Learner: '+ch.name);
    lines.push('Streak: '+st.n+' day'+(st.n===1?'':'s')+(st.today?' (active today)':''));
    lines.push('Daily lessons completed: '+done+(total?' of '+total:''));
    lines.push('Full course items recorded: '+cItems);
    if(r){
      lines.push('Words mastered: '+r.s.mastered);
      lines.push('Words learning: '+r.s.learning);
      lines.push('Words due for review: '+r.s.due);
    }
    var S=window.KleinspanSRS, t=null; try{ t=S&&S.challengeToday(); }catch(e){}
    lines.push('Daily challenge today: '+(t&&t.done?'completed, '+t.score+'/'+t.total:'not done yet'));
    var wk=weak();
    lines.push('');
    if(wk.length){ lines.push('Words to revise:'); wk.slice(0,20).forEach(function(e){ lines.push('- '+e.af+' = '+e.en); }); }
    else lines.push('Words to revise: none right now.');
    lines.push('');
    lines.push((session()?'Synced to your Kleinspan account':'Saved on this device')+' at leer.allesafrikaans.com/dashboard/');
    return lines.join('\n');
  }
  function showSummary(){ var pre=$('[data-summary-text]'); if(pre){ pre.textContent=summaryText(); } return summaryText(); }
  var cp=$('[data-summary-copy]');
  if(cp) cp.addEventListener('click',function(){
    var txt=showSummary(), st=$('[data-summary-status]');
    function ok(){ if(st) st.textContent='Summary copied. Paste it into a message or email.'; }
    function fallback(){ var pre=$('[data-summary-text]'); if(pre){ pre.hidden=false; try{ var rg=document.createRange(); rg.selectNodeContents(pre); var sel=getSelection(); sel.removeAllRanges(); sel.addRange(rg); }catch(e){} } if(st) st.textContent='Copy didn’t work automatically. The summary is shown below so you can copy it.'; }
    if(navigator.clipboard&&navigator.clipboard.writeText){ navigator.clipboard.writeText(txt).then(ok,fallback); } else fallback();
  });
  var pp=$('[data-summary-print]');
  if(pp) pp.addEventListener('click',function(){
    showSummary();
    var area=$('[data-print-area]');
    if(!area){ area=document.createElement('div'); area.setAttribute('data-print-area',''); area.className='print-summary'; document.body.appendChild(area); }
    area.textContent=summaryText();
    document.body.classList.add('printing-summary');
    var clean=function(){ document.body.classList.remove('printing-summary'); window.removeEventListener('afterprint',clean); };
    window.addEventListener('afterprint',clean);
    try{ window.print(); }catch(e){ clean(); }
  });

  function repaintAll(){
    paintAccountBar();
    paintSRS();
    paintChallenge();
    paintGoal();
    paintWeak();
    paintCourse();
    if(lessons.length) paintLessons();
    paintHero();
    paintMilestones();
  }

  refreshMember();
  repaintAll();
  fetch('/lessons-calendar.json',{cache:'no-cache'}).then(function(r){ if(!r.ok) throw 0; return r.json(); })
    .then(function(j){ lessons=(j&&j.lessons||[]).filter(function(l){ return l&&l.slug; }).sort(function(a,b){ return a.date<b.date?-1:a.date>b.date?1:0; }); paintLessons(); paintHero(); paintMilestones(); })
    .catch(function(){ if(idx&&idx.order){ lessons=idx.order.slice().reverse().map(function(s){ var l=idx.l[s]||{}; return {slug:s,title:l.t||s,en:l.en||'',url:'/les/'+s+'/',date:'',access:l.a||'free'}; }); } paintLessons(); paintHero(); paintMilestones(); });
  window.addEventListener('storage',repaintAll);
  window.addEventListener('pageshow',repaintAll);
  window.addEventListener('ks:daily-synced',repaintAll);
})();

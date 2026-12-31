/* Kleinspan learning dashboard (/dashboard/). Static, $0 cost.
   Reads only what the site already stores on this device:
   ks.daily.progress (lesson steps), ks.daily.weak (missed practice words), ks.daily.days (daily activity),
   ks.daily.last, ks.session (read-only /me entitlement check), and /learn/ progress (ks.active + ks.ev.<profile>).
   Lesson list comes from /lessons-calendar.json; step counts from the #ks-lessons index already on the page. */
(function(){
  'use strict';
  var API='https://kleinspan-api.holowise.workers.dev';
  var $=function(s,r){return (r||document).querySelector(s)}, $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function ls(k,fb){ try{ var v=JSON.parse(localStorage.getItem(k)||'null'); return v==null?fb:v }catch(e){ return fb } }
  function setLS(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)) }catch(e){} }
  function dayKey(d){ d=d||new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
  function shiftDay(key,n){ var p=key.split('-'); var d=new Date(+p[0],+p[1]-1,+p[2]+n); return dayKey(d); }

  var idx=null; try{ idx=JSON.parse(($('#ks-lessons')||{}).textContent||'null') }catch(e){}
  var DEF=['watch','practice','car','sheet'];
  function stepsOf(s){ var l=idx&&idx.l&&idx.l[s]; return (l&&l.st)||DEF }
  function progress(){ var p=ls('ks.daily.progress',{}); return p&&typeof p==='object'?p:{} }
  function pcount(e,s){ var n=0; stepsOf(s).forEach(function(k){ if(e&&e[k]) n++ }); return n }
  function isDone(s){ var e=progress()[s]; return !!e&&pcount(e,s)>=stepsOf(s).length }

  /* activity days: ks.daily.days plus any day a lesson step was ticked (covers progress saved before this dashboard existed) */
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

  /* ---------- streak + goal ---------- */
  var GOALS={lessons:{n:1,unit:'lesson'},words:{n:5,unit:'words'},minutes:{n:10,unit:'min'}};
  function goalKind(){ var g=ls('ks.dash.goal',null); return g&&GOALS[g.kind]?g.kind:'lessons'; }
  function goalValue(kind){
    var d=(ls('ks.daily.days',{})||{})[dayKey()]||{};
    if(kind==='words') return d.words||0;
    if(kind==='minutes') return Math.floor((d.sec||0)/60);
    if(d.lessons&&d.lessons.length) return d.lessons.length;
    // fallback: lessons whose last step was ticked today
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
  $$('input[name=goal]').forEach(function(i){ i.addEventListener('change',function(){ if(i.checked){ setLS('ks.dash.goal',{kind:i.value}); paintGoal(); } }); });

  /* ---------- lessons, recommendation ---------- */
  var lessons=[];
  function fmtDate(s){ var p=s.split('-'); var M=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']; return (+p[2])+' '+M[+p[1]-1]; }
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

  /* ---------- full course progress (/learn/, read-only) ---------- */
  (function(){
    var active=ls('ks.active','guest')||'guest'; if(typeof active!=='string') active='guest';
    var ev=ls('ks.ev.'+active,[]); if(!Array.isArray(ev)||!ev.length){ if(active!=='guest') ev=ls('ks.ev.guest',[]); }
    if(!Array.isArray(ev)||!ev.length) return;
    var ids={}; ev.forEach(function(m){ if(Array.isArray(m)&&typeof m[1]==='string') ids[m[1]]=1; });
    var n=Object.keys(ids).length; if(!n) return;
    var el=$('[data-course]'); el.hidden=false;
    el.innerHTML='Full course (/learn/): activity recorded on '+n+' course item'+(n===1?'':'s')+' on this device. <a href="/learn/">Continue the course</a>.';
  })();

  /* ---------- membership (read-only /me) ---------- */
  function session(){ try{ var s=JSON.parse(localStorage.getItem('ks.session')||'null'); return s&&s.token?s:null }catch(e){ return null } }
  function paintMember(state){
    var box=$('[data-member]');
    if(state==='club') box.innerHTML='<p class="mem-badge is-club">Family Club <span aria-hidden="true">✓</span> active</p><p class="muted">Every lesson, car-ride MP3 and extended worksheet is unlocked.</p><a class="btn soft" href="/kalender/">Open the lesson calendar</a>';
    else if(state==='signed') box.innerHTML='<p class="mem-badge">Free account</p><p class="muted">Today’s lesson is free every day. Family Club adds the full archive, car-ride MP3s and extended editions.</p><a class="btn rose" href="/plus/">Try Family Club free</a>';
    else box.innerHTML='<p class="mem-badge">Free</p><p class="muted">Today’s lesson is free every day, no sign-in. Family Club adds the full archive, car-ride MP3s and extended editions.</p><div class="mem-acts"><a class="btn rose" href="/plus/">Try Family Club free</a> <a href="/learn/#/login" data-signin>Sign in</a></div>';
  }
  (function(){
    var s=session();
    if(!s){ paintMember('free'); return; }
    paintMember(s.ent&&s.ent.plus?'club':'signed');
    fetch(API+'/me',{headers:{'Authorization':'Bearer '+s.token},credentials:'omit',cache:'no-store'})
      .then(function(r){ if(r.status===401){ paintMember('free'); return null } return r.ok?r.json():null })
      .then(function(j){ if(!j) return; var a=j.account||{}; paintMember(a.entitlement&&a.entitlement.plus?'club':'signed'); })
      .catch(function(){});
  })();

  /* ---------- weak words + mini drill ---------- */
  function weak(){ var w=ls('ks.daily.weak',{}); if(!w||typeof w!=='object'||Array.isArray(w)) return []; return Object.keys(w).map(function(k){ var e=w[k]||{}; e._k=k; return e; }).filter(function(e){ return e.af&&e.en; }).sort(function(a,b){ return (b.miss||0)-(a.miss||0)||(b.t||0)-(a.t||0); }); }
  function clearWeak(k){ var w=ls('ks.daily.weak',{}); if(w&&w[k]){ delete w[k]; setLS('ks.daily.weak',w); } }
  function shuffle(a){ a=a.slice(); for(var i=a.length-1;i>0;i--){ var j=Math.floor(Math.random()*(i+1)); var t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
  function paintWeak(){
    var list=weak(), box=$('[data-weak]');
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
      $('[data-drill-close]',d).addEventListener('click',function(){ d.hidden=true; paintWeak(); });
      paintWeakKeepDrill();
      return;
    }
    var q=drill.qs[drill.k];
    var others=shuffle(drill.all.filter(function(x){ return x.en!==q.en; }));
    var seen={}; others=others.filter(function(x){ if(seen[x.en]) return false; seen[x.en]=1; return true; }).slice(0,2);
    if(others.length<2){ // top up from lesson index titles is not useful; use other weak words' English even if duplicated pool is small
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


  /* ---------- Batch 3: vocabulary mastery, daily challenge, progress summary ---------- */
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
    var st=streak(), r=srsStats(), done=lessonsCompleted(), total=lessons.length;
    var lines=['Kleinspan progress summary',''];
    var d=new Date(); lines.push('Date: '+d.toLocaleDateString('en-AU',{day:'numeric',month:'long',year:'numeric'}));
    lines.push('Streak: '+st.n+' day'+(st.n===1?'':'s')+(st.today?' (active today)':''));
    lines.push('Lessons completed: '+done+(total?' of '+total:''));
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
    lines.push('Saved on this device at leer.allesafrikaans.com/dashboard/');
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

  paintSRS();
  paintChallenge();
  paintGoal();
  paintWeak();
  fetch('/lessons-calendar.json',{cache:'no-cache'}).then(function(r){ if(!r.ok) throw 0; return r.json(); })
    .then(function(j){ lessons=(j&&j.lessons||[]).filter(function(l){ return l&&l.slug; }).sort(function(a,b){ return a.date<b.date?-1:a.date>b.date?1:0; }); paintLessons(); })
    .catch(function(){ if(idx&&idx.order){ lessons=idx.order.slice().reverse().map(function(s){ var l=idx.l[s]||{}; return {slug:s,title:l.t||s,en:l.en||'',url:'/les/'+s+'/',date:'',access:l.a||'free'}; }); } paintLessons(); });
  window.addEventListener('storage',function(){ paintGoal(); paintWeak(); paintSRS(); paintChallenge(); if(lessons.length) paintLessons(); });
  window.addEventListener('pageshow',function(){ paintSRS(); paintChallenge(); paintGoal(); });
})();

/* Re-paint dashboard if cloud sync pulls newer progress for the active child */
window.addEventListener('ks:daily-synced', function () { try { if (typeof paint === 'function') paint(); else if (typeof render === 'function') render(); } catch (e) {} });

/* Stage 3 homepage enhancements: returning-learner continue bar + New Year 2027 promo clock */
(function(){
  var $=function(s,r){return (r||document).querySelector(s)};
  function ls(k,def){try{var v=JSON.parse(localStorage.getItem(k)||'null');return v==null?def:v}catch(e){return def}}

  /* 1. Returning-learner Continue bar (real saved progress only: daily, full course, SRS due, or signed-in member) */
  function paintHomeResume(){
    var box=$('[data-home-resume]');
    if(!box) return;
    var lessonsIdx=null;
    try{lessonsIdx=JSON.parse(($('#ks-lessons')||{}).textContent||'null')}catch(e){}
    var dailyProg=ls('ks.daily.v1',{});
    var lastDaily=null;
    try{lastDaily=localStorage.getItem('ks.daily.last')}catch(e){}
    var srs=ls('ks.srs.v1',{});
    var now=Date.now(), due=0;
    if(srs&&typeof srs==='object'){
      Object.keys(srs).forEach(function(k){
        var c=srs[k];
        if(c&&typeof c.due==='number'&&c.due<=now) due++;
      });
    }
    var active='guest';
    try{active=localStorage.getItem('ks.active')||'guest'}catch(e){}
    var ev=ls('ks.ev.'+active,[]);
    if((!Array.isArray(ev)||!ev.length)&&active!=='guest') ev=ls('ks.ev.guest',[]);
    var courseIds={};
    if(Array.isArray(ev)) ev.forEach(function(m){if(Array.isArray(m)&&typeof m[1]==='string') courseIds[m[1]]=1});
    var courseCount=Object.keys(courseIds).length;

    var sess=ls('ks.session',null);
    var signedIn=!!(sess&&sess.token);
    var isClub=!!(signedIn&&sess.ent&&sess.ent.plus);

    // Check daily lesson target
    var dailyTarget=null, dailyResuming=false, dailyDoneSteps=0, dailyTotalSteps=3;
    if(lastDaily&&lessonsIdx&&lessonsIdx.l&&lessonsIdx.l[lastDaily]){
      var st=lessonsIdx.l[lastDaily].st||['watch','practice'];
      dailyTotalSteps=st.length;
      var entry=dailyProg[lastDaily]||{};
      st.forEach(function(k){if(entry[k]) dailyDoneSteps++});
      if(dailyDoneSteps<dailyTotalSteps){
        dailyTarget=lastDaily; dailyResuming=true;
      }else{
        var ord=lessonsIdx.order||[];
        var idx=ord.indexOf(lastDaily);
        for(var i=1;i<=ord.length;i++){
          var cand=ord[(idx+i)%ord.length];
          var cst=(lessonsIdx.l[cand]&&lessonsIdx.l[cand].st)||['watch','practice'];
          var ce=dailyProg[cand]||{}, cn=0;
          cst.forEach(function(k){if(ce[k]) cn++});
          if(cn<cst.length){dailyTarget=cand; break}
        }
      }
    }

    if(!dailyTarget && !courseCount && !due && !signedIn) return;

    box.innerHTML='';
    var p=document.createElement('p');
    p.className='home-resume-text';
    var acts=document.createElement('div');
    acts.className='home-resume-acts';
    var cta=document.createElement('a');
    cta.className='btn rose';

    if(dailyTarget){
      var L=lessonsIdx.l[dailyTarget];
      p.innerHTML='<strong>Welcome back</strong> — '+(dailyResuming?'continue ':'next lesson: ')+'<span lang="af"></span>'+(dailyResuming&&dailyDoneSteps?' ('+dailyDoneSteps+'/'+dailyTotalSteps+' steps done)':'')+(due?' · '+due+' flashcard'+(due===1?'':'s')+' due':'');
      var sp=p.querySelector('span[lang="af"]'); if(sp) sp.textContent=L.t;
      cta.href='/les/'+dailyTarget+'/';
      cta.textContent=dailyResuming?'Continue lesson':'Start next lesson';
    }else if(courseCount){
      p.innerHTML='<strong>Welcome back</strong> — you have progress on '+courseCount+' course item'+(courseCount===1?'':'s')+(due?' · '+due+' flashcard'+(due===1?'':'s')+' due':'')+'.';
      cta.href='/learn/';
      cta.textContent='Continue course';
    }else if(due){
      p.innerHTML='<strong>Welcome back</strong> — '+due+' flashcard'+(due===1?' is':'s are')+' ready to review.';
      cta.href='/practice/#srs';
      cta.textContent='Review flashcards';
    }else if(isClub){
      p.innerHTML='<strong>Welcome back, Family Club member</strong> — all lessons, worksheets and courses are unlocked.';
      cta.href='/learn/';
      cta.textContent='Open full course';
    }else{
      p.innerHTML='<strong>Welcome back</strong> — your account is signed in.';
      cta.href='/learn/';
      cta.textContent='Open full course';
    }

    acts.appendChild(cta);
    var dash=document.createElement('a');
    dash.className='home-resume-dash';
    dash.href='/dashboard/';
    dash.textContent='My dashboard';
    acts.appendChild(dash);
    box.appendChild(p);
    box.appendChild(acts);
    box.hidden=false;
  }

  /* 2. New Year 2027 promo clock (1 Jan 2027 00:00 AEST to 14 Jan 2027 23:59:59 AEST) */
  var NY_START=Date.parse('2027-01-01T00:00:00+10:00');
  var NY_END=Date.parse('2027-01-14T23:59:59+10:00');
  function paintHomePromo(){
    var t=Date.now();
    var deal=(t>=NY_START && t<=NY_END);
    var life=(t<=NY_END);
    var banner=$('[data-home-ny-banner]');
    if(banner) banner.hidden=!deal;
    var ltNote=$('[data-home-lifetime-note]');
    if(ltNote) ltNote.hidden=!life;

    var badge=$('[data-home-club-badge]');
    var price=$('[data-home-club-price]');
    var btn=$('[data-home-club-btn]');
    var note=$('[data-home-ladder-note]');

    if(deal){
      if(badge) badge.textContent='New Year Deal';
      if(price) price.innerHTML='A$39 <small>year 1 (then A$59/yr) · or A$2 month 1 (no trial) · A$99 Lifetime</small>';
      if(btn) btn.textContent='See New Year plans';
      if(note) note.textContent='Prices in Australian dollars. New Year Deal (1–14 Jan 2027): 7-day free trial applies to the A$39 Annual Flash plan for first-time members. The A$2 Monthly Intro (then A$9.99/mo) and A$99 Founding Lifetime Pass are charged immediately with no free trial.';
    }else if(life){
      if(badge) badge.textContent='7 days free';
      if(price) price.innerHTML='A$59 <small>a year, or A$9.99 a month</small>';
      if(btn) btn.textContent='Try Family Club free';
      if(note) note.textContent='Prices in Australian dollars. The 7-day free trial is for first-time Family Club members: cancel before it ends and you won’t be charged. The A$99 Founding Lifetime Pass (available until 14 Jan 2027) is charged immediately with no free trial.';
    }else{
      if(badge) badge.textContent='7 days free';
      if(price) price.innerHTML='A$59 <small>a year, or A$9.99 a month</small>';
      if(btn) btn.textContent='Try Family Club free';
      if(note) note.textContent='Prices in Australian dollars. The 7-day free trial is for first-time Family Club members: cancel before it ends and you won’t be charged.';
    }
  }

  function run(){
    paintHomeResume();
    paintHomePromo();
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',run);
  else run();
})();

/* Kleinspan spaced repetition engine (Batch 3). Static, $0 cost, localStorage only.
   ks.srs.v1 = { v:1, words:{ "<slug>|<id>": { af, en, slug, id, reps, intervalDays, ease, dueAt, correct, wrong, lapses, seen, last, rating } } }
   Keys match ks.daily.weak keys (slug|id) so lesson practice, the dashboard and /practice/ share one word identity.
   SM-2-lite: Again = 1 day (and due again this session), Good = max(3, interval x ease), Easy = max(7, interval x ease x 1.3).
   Status: new (never answered) | due (dueAt <= now) | mastered (interval >= 21 days) | learning (everything else). */
(function(){
  'use strict';
  var KEY='ks.srs.v1', WK='ks.daily.weak', CK='ks.challenge.v1', DK='ks.daily.days';
  var DAY=86400000, MIN_EASE=1.3, MAX_EASE=3.0, MASTER=21;
  function ls(k,fb){ try{ var v=JSON.parse(localStorage.getItem(k)||'null'); return v==null?fb:v }catch(e){ return fb } }
  function save(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)) }catch(e){} }
  function db(){ var d=ls(KEY,null); if(!d||typeof d!=='object'||!d.words||typeof d.words!=='object') d={v:1,words:{}}; return d; }
  function keyOf(slug,it){ return slug+'|'+((it&&(it.id||it.af))||''); }
  function fresh(w){ return { af:w.af||'', en:w.en||'', slug:w.slug||'', id:w.id||'', reps:0, intervalDays:0, ease:2.5, dueAt:0, correct:0, wrong:0, lapses:0, seen:0, last:0, rating:'' }; }
  function statusOf(w,now){ now=now||Date.now(); if(!w||!w.seen) return 'new'; if((w.dueAt||0)<=now) return 'due'; if((w.intervalDays||0)>=MASTER) return 'mastered'; return 'learning'; }
  function round1(n){ return Math.round(n*10)/10; }

  /* Apply a rating to a word record. opt.dueNow keeps an "Again" word due straight away (lesson misses). */
  function apply(w,rating,now,opt){
    opt=opt||{}; now=now||Date.now();
    w.seen=(w.seen||0)+1; w.last=now; w.rating=rating;
    if(rating==='again'){
      w.wrong=(w.wrong||0)+1; w.lapses=(w.lapses||0)+1; w.reps=0;
      w.ease=Math.max(MIN_EASE,round1((w.ease||2.5)-0.2));
      w.intervalDays=1; w.dueAt=opt.dueNow?now:now+DAY;
    } else if(rating==='easy'){
      w.correct=(w.correct||0)+1; w.reps=(w.reps||0)+1;
      w.ease=Math.min(MAX_EASE,round1((w.ease||2.5)+0.15));
      w.intervalDays=Math.max(7,Math.round((w.intervalDays||0)*(w.ease)*1.3));
      w.dueAt=now+w.intervalDays*DAY;
    } else {
      rating='good';
      w.correct=(w.correct||0)+1; w.reps=(w.reps||0)+1;
      w.intervalDays=Math.max(3,Math.round((w.intervalDays||0)*(w.ease||2.5)));
      w.dueAt=now+w.intervalDays*DAY;
    }
    return w;
  }

  /* Pull missed words from ks.daily.weak. A word missed in a lesson after its last SRS answer becomes due now. */
  function syncWeak(){
    var weak=ls(WK,{}), d=db(), changed=false;
    if(!weak||typeof weak!=='object'||Array.isArray(weak)) return d;
    Object.keys(weak).forEach(function(k){
      var e=weak[k]||{}; if(!e.af||!e.en) return;
      var w=d.words[k];
      if(!w){ w=fresh({af:e.af,en:e.en,slug:e.slug||k.split('|')[0],id:e.id||k.split('|').slice(1).join('|')}); d.words[k]=w; changed=true; }
      var t=e.t||Date.now();
      if(t>(w.last||0)){
        apply(w,'again',t,{dueNow:true});
        w.weakMiss=e.miss||1; changed=true;
      }
    });
    if(changed) save(KEY,d);
    return d;
  }

  function ensure(d,slug,it){
    var k=keyOf(slug,it), w=d.words[k];
    if(!w){ w=fresh({af:it.af,en:it.en,slug:slug,id:it.id||it.af}); d.words[k]=w; }
    if(it.af) w.af=it.af; if(it.en) w.en=it.en;
    return w;
  }
  /* Called by js/daily.js and the practice drills after each answer. */
  function recordAnswer(slug,it,correct){
    if(!slug||!it||!it.af) return null;
    var d=db(), w=ensure(d,slug,it), now=Date.now();
    apply(w,correct?'good':'again',now,{dueNow:!correct});
    save(KEY,d);
    if(correct) clearWeak(keyOf(slug,it));
    return w;
  }
  function clearWeak(k){ var weak=ls(WK,null); if(weak&&typeof weak==='object'&&weak[k]){ delete weak[k]; save(WK,weak); } }
  /* Flashcard self-grade: rating again|good|easy. */
  function rate(k,rating,meta){
    var d=db(), w=d.words[k];
    if(!w&&meta){ w=fresh(meta); w.slug=w.slug||k.split('|')[0]; d.words[k]=w; }
    if(!w) return null;
    apply(w,rating,Date.now(),{dueNow:false});
    save(KEY,d);
    if(rating!=='again') clearWeak(k);
    return w;
  }
  function all(){ var d=syncWeak(), out=[]; Object.keys(d.words).forEach(function(k){ var w=d.words[k]; if(!w||!w.af) return; var c={}; for(var p in w) c[p]=w[p]; c.key=k; c.status=statusOf(w); out.push(c); }); return out; }
  function stats(topic){
    var s={total:0,due:0,learning:0,mastered:0,new:0,tracked:0};
    all().forEach(function(w){ if(topic&&topic!=='all'&&w.slug!==topic) return; s.total++; s[w.status]++; if(w.status!=='new') s.tracked++; });
    return s;
  }
  function due(topic){ return all().filter(function(w){ return w.status==='due'&&(!topic||topic==='all'||w.slug===topic); }).sort(function(a,b){ return (a.dueAt||0)-(b.dueAt||0); }); }

  /* Brisbane date key (falls back to the device date if Intl time zones are unavailable). */
  function dayKey(d){
    d=d||new Date();
    try{ var s=new Intl.DateTimeFormat('en-CA',{timeZone:'Australia/Brisbane',year:'numeric',month:'2-digit',day:'2-digit'}).format(d); if(/^\d{4}-\d{2}-\d{2}$/.test(s)) return s; }catch(e){}
    return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  }
  function localDayKey(d){ d=d||new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
  function seedFrom(str){ var h=2166136261; for(var i=0;i<str.length;i++){ h^=str.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
  function rng(seed){ var a=seed>>>0; return function(){ a|=0; a=a+0x6D2B79F5|0; var t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
  function seededShuffle(arr,rand){ var a=arr.slice(); for(var i=a.length-1;i>0;i--){ var j=Math.floor(rand()*(i+1)); var t=a[i]; a[i]=a[j]; a[j]=t; } return a; }

  function challengeState(){ var c=ls(CK,null); if(!c||typeof c!=='object'||!c.days||typeof c.days!=='object') c={v:1,days:{}}; return c; }
  function challengeToday(){ var c=challengeState(), k=dayKey(); return c.days[k]||null; }
  /* Mark today's daily activity so the dashboard streak counts a completed challenge. */
  function markActive(){
    var d=ls(DK,{}), k=localDayKey(); if(!d||typeof d!=='object') d={};
    var e=d[k]||{}; e.practice=(e.practice||0)+1; d[k]=e;
    var ks=Object.keys(d).sort(); while(ks.length>120){ delete d[ks.shift()]; }
    save(DK,d);
  }
  function challengeComplete(score,total){
    var c=challengeState(), k=dayKey();
    var prev=c.days[k];
    if(!prev||!prev.done){ c.days[k]={done:true,score:score,total:total,t:Date.now(),badge:true}; }
    else if(score>prev.score){ prev.score=score; prev.total=total; }
    var ks=Object.keys(c.days).sort(); while(ks.length>120){ delete c.days[ks.shift()]; }
    save(CK,c); markActive();
    return c.days[k];
  }
  function badges(){ var c=challengeState(); return Object.keys(c.days).filter(function(k){ return c.days[k]&&c.days[k].done; }).length; }

  window.KleinspanSRS={
    KEY:KEY, keyOf:keyOf, syncWeak:syncWeak, recordAnswer:recordAnswer, rate:rate, all:all, stats:stats, due:due, statusOf:statusOf,
    dayKey:dayKey, seedFrom:seedFrom, rng:rng, seededShuffle:seededShuffle,
    challengeToday:challengeToday, challengeComplete:challengeComplete, challengeState:challengeState, badges:badges, markActive:markActive
  };
  syncWeak();
})();

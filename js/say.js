/* Kleinspan phrase guides: play buttons. button.say[data-say="<pack>.json#<clip>"]; a pack is {clip: base64 mp3} for one page,
   fetched once on first hover, focus or tap, then played through one shared Audio element. */
(function(){
  var packs={}, a=null, cur=null;
  function pack(u){ return packs[u]||(packs[u]=fetch(u).then(function(r){ if(!r.ok) throw r.status; return r.json(); }).catch(function(e){ delete packs[u]; throw e; })); }
  function parts(b){ var s=(b.getAttribute('data-say')||'').split('#'); return [s[0], s[1]]; }
  function stop(){ if(cur){ cur.classList.remove('on'); cur.setAttribute('aria-pressed','false'); } cur=null; }
  function warm(e){ var b=e.target.closest&&e.target.closest('button.say'); if(b) pack(parts(b)[0]).catch(function(){}); }
  document.addEventListener('pointerover',warm,{passive:true}); document.addEventListener('focusin',warm); document.addEventListener('touchstart',warm,{passive:true});
  document.addEventListener('click',function(e){
    var b=e.target.closest&&e.target.closest('button.say'); if(!b) return;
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

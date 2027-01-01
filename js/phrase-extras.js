/* Phrase pages (2 Jan 2027): New Year offer block clock + lightweight click counts for the Keep going / offer blocks.
   Offer clock: same window as the homepage and /plus/ (1 Jan 2027 00:00 AEST to 14 Jan 2027 23:59:59 AEST).
   The offer block is hidden in the HTML and only shown inside that window, so it disappears by itself after the deadline.
   Click counts use the site's existing anonymous /event counter (same pattern as cta_click in site.js): event name only, no cookies, no IDs. */
(function(){
  var NY_START=Date.parse('2027-01-01T00:00:00+10:00');
  var NY_END=Date.parse('2027-01-14T23:59:59+10:00');
  function paintPhrasePromo(){
    var t=Date.now();
    var deal=(t>=NY_START && t<=NY_END);
    var list=document.querySelectorAll('[data-phrase-ny]');
    for(var i=0;i<list.length;i++) list[i].hidden=!deal;
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',paintPhrasePromo);
  else paintPhrasePromo();

  /* The Worker only stores allow-listed event names, so each block click is counted as the existing
     cta_click (a click on a call to action). Lesson-link clicks are already counted by site.js. */
  document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[data-ks-ev]'); if(!a) return;
    var kind=a.getAttribute('data-ks-ev');
    if(kind==='keep-lesson') return;
    if(kind!=='keep-printable'&&kind!=='offer-plans') return;
    try{fetch('https://kleinspan-api.holowise.workers.dev/event',{method:'POST',body:'{"e":"cta_click"}',headers:{'Content-Type':'text/plain'},keepalive:true,credentials:'omit'}).catch(function(){});}catch(x){}
  },true);
})();

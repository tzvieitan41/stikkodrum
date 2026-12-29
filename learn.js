// "What to practice": the song's own groove, its other grooves and its fills, each as one bar of notation; a tap loops it, exactly
// on the bar lines. The bars are compared by their kicks, snares and time-keeping strokes: the bar that most other bars look like is
// the song's groove. Opened by the loop button; marking a part by hand is the last line of the list.
var LEARN=(function(){
  var NEAR=2, W={k:1, s:1, h:0.3};                       // two bars are the same groove up to two kicks or snares apart
  function scan(hits, M, nBeats){
    var down=M.down, n, nb=Math.floor((nBeats-1-down)/4), bars=[], i, j;
    for(n=0;n<nb;n++) bars.push({n:n, k:new Uint8Array(16), s:new Uint8Array(16), h:new Uint8Array(16), toms:0, crash:0, all:0, sn:0});
    hits.forEach(function(x){ var q=Math.round((M.fb(x.t)-down)*4), b=bars[Math.floor(q/16)], z=((q%16)+16)%16; if(!b) return; b.all++;
      if(x.d===0) b.k[z]=1; else if(x.d===1){ if(x.a!=='ghost' && !(x.v<0.3)){ b.s[z]=1; b.sn++; } } else if(x.d>=4&&x.d<=6) b.toms++; else if(x.d>=8) b.crash++; else b.h[z]=1; });
    function sum(a){ var s=0; for(var i=0;i<16;i++) s+=a[i]; return s; }
    function dist(a,b){ var s=0; for(var i=0;i<16;i++) s+=W.k*(a.k[i]!==b.k[i])+W.s*(a.s[i]!==b.s[i])+W.h*(a.h[i]!==b.h[i]); return s; }
    var beat=bars.filter(function(b){ return b.toms<2 && b.all>=4 && sum(b.k) && sum(b.s); }), left=beat.slice(), out=[], heads=[];
    while(out.length<3 && left.length>=(out.length?4:2)){
      var best=null, most=0;
      left.forEach(function(a){ var c=0; left.forEach(function(b){ var d=dist(a,b); if(d<=NEAR) c+=1-d/(4*NEAR); }); if(c>most+1e-9){ most=c; best=a; } });
      if(!best) break;
      var mine=left.filter(function(b){ return dist(best,b)<=NEAR; }); left=left.filter(function(b){ return dist(best,b)>NEAR; });
      if(out.length && mine.length<Math.max(4, 0.06*beat.length)) break;
      if(heads.some(function(h){ return dist(h,best)<NEAR+0.8; })) continue;
      heads.push(best); var has={}; mine.forEach(function(b){ has[b.n]=b; });
      // the clearest place to learn it from: two such bars in a row, close to the typical one, without a crash, early in the song
      var pick=null, low=1e9; mine.forEach(function(b){ var c=has[b.n+1], v=dist(best,b)+0.4*(b.crash+b.toms)+(c?dist(best,c)+0.4*(c.crash+c.toms):2.5)+0.01*b.n; if(v<low){ low=v; pick=b; } });
      out.push({kind:out.length?'more':'groove', n:pick.n, bars:has[pick.n+1]?2:1, show:pick.n, count:mine.length}); }
    // fills: two toms or more, or a snare much busier than the groove's; not when half the song is like that
    var usual=heads[0]?heads[0].sn:2, fills=bars.filter(function(b){ return b.toms>=2 || (heads[0] && b.sn>=usual+4); });
    if(fills.length<=0.4*bars.length || !out.length){
      fills.sort(function(a,b){ return (2*b.toms+b.sn)-(2*a.toms+a.sn) || a.n-b.n; });
      fills=fills.slice(0,5).sort(function(a,b){ return a.n-b.n; });
      fills.forEach(function(b){ var lead=b.n>0 && bars[b.n-1].all>=3 ? 1 : 0; out.push({kind:'fill', n:b.n-lead, bars:1+lead, show:b.n}); }); }
    return out;
  }
  // from bar n on, so many bars: in seconds, a moment before the first stroke
  function times(p, M){
    var B=S.beats, at=function(k){ var x=k<B.length ? B[k] : B[B.length-1]+(k-B.length+1)*M.period, best=x, d=0.07; S.hits.forEach(function(h){ var e=Math.abs(h.t-x); if(e<d){ d=e; best=h.t; } }); return Math.max(0, best-0.03); };
    return {a:at(M.down+4*p.n), b:Math.min(S.duration, at(M.down+4*(p.n+p.bars)))};
  }
  function draw(cv, n, M, w){
    var g=w>420?7:6, h=Math.round(15.8*g), z=Math.min(3, window.devicePixelRatio||1), c, i, x0=Math.round(3.4*g), yB=Math.round(8.6*g)+0.5, dy=yB-9.4*g;
    cv.width=w*z; cv.height=h*z; cv.style.height=h+'px'; c=cv.getContext('2d'); c.scale(z,z); c.strokeStyle='#8b8577'; c.lineWidth=1;
    for(i=0;i<5;i++){ c.beginPath(); c.moveTo(0,yB-i*g); c.lineTo(w,yB-i*g); c.stroke(); }
    c.fillStyle='#111'; c.fillRect(g*0.9,yB-3*g,g*0.45,2*g); c.fillRect(g*1.7,yB-3*g,g*0.45,2*g); c.fillRect(w-1.5,yB-4*g,1.5,4*g);
    NOTA.printBar(c, {g:g, x:x0+g, y:dy, w:(w-x0-2*g)/4, k0:M.down+4*n, hands:true, handSize:1.6, colors:true});
  }
  function self(){ close(); markLoop(); }
  function close(){ $('learnSheet').hidden=true; $('learnList').textContent=''; }
  function open(){
    if(S.mode!=='buffer' || !(S.beats||[]).length || !S.hits.length) return false;
    var was=NOTA.model(); if(!was) return false;
    NOTA.prep(S.beats, S.hits, was.down, was.period, []); var M=NOTA.model(), list=M?scan(S.hits, M, S.beats.length):[], box=$('learnList'); box.textContent='';   // (all drums, also where only the basic ones are written)
    if(list.length){
      $('learnSheet').hidden=false;
      list.forEach(function(p){
        var L=times(p, M), b=document.createElement('button'), head=document.createElement('span'), nm=document.createElement('b'), sm=document.createElement('small'), cv=document.createElement('canvas');
        if(L.b-L.a<0.5) return; b.type='button'; b.className='learnCard'; nm.textContent=t(p.kind==='groove'?'learnGroove':(p.kind==='more'?'learnMore':'fillMark')); sm.dir='ltr'; sm.textContent=p.count?'\u00d7'+p.count:fmt(L.a);
        head.appendChild(nm); head.appendChild(sm); b.appendChild(head); b.appendChild(cv); box.appendChild(b); draw(cv, p.show, M, Math.max(240, cv.clientWidth||300));
        b.addEventListener('click', function(){ close(); S.loop=L; paintLoop(); setMsg(t('loopHintOn')); restartAt(L.a); if(!S.playing) play(); }); }); }
    if(window.K3) K3.prep();                            // the notation on the screen goes back to what it shows
    return !!list.length;
  }
  $('learnSelf').addEventListener('click', self); $('learnDone').addEventListener('click', close);
  return {open:open, close:close, scan:scan};
})();

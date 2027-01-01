// "Is the notation right?": two bars at a time go round and round, and one tap changes between the drummer (the drum track) and
// the notes, played by the app's own drums exactly where the notation puts them. Whoever listens says whether it is the same, or which
// drum is wrong; ten places all over the song make a score. Opened from the export window. The marks stay on the device
// (localStorage, drumcheck:<song>), for the version of the app that wrote the notes.
var CHECK=(function(){
  var KEY=['kick','snare','hh','hho','t1','t2','ft','ride','c1','c1'], BARS=2, EACH=10;
  var on=false, M=null, list=[], at=0, mode='real', music=false, marks={}, was=null, buf=null, job=0, gMain=null, gNote=null, pMain=null, pNote=null, src=null, raf=0, rows=[], bad=null, loud=1;
  function store(){ return ownKey('drumcheck:'); }
  function load(){ marks={}; try{ var o=JSON.parse(localStorage.getItem(store())||'null'); if(o && o.ver===APP_VERSION) marks=o.marks||{}; }catch(e){} }
  function save(){ try{ localStorage.setItem(store(), JSON.stringify({ver:APP_VERSION, name:title(), marks:marks})); }catch(e){} }
  function title(){ return S.isDemo ? t('demoName') : plainTitle(S.songName||''); }
  function beatAt(k){ var B=S.beats, n=B.length; return k<0 ? B[0]+k*M.period : k<n ? B[k] : B[n-1]+(k-n+1)*M.period; }
  // the notes of the two bars, each at the place the notation gives it
  function notes(n){
    var out=[], k0=M.down+4*BARS*n, k;
    for(k=k0;k<k0+4*BARS;k++){ var b=M.beats[k], a=beatAt(k), len=beatAt(k+1)-a; if(b) [b.up,b.dn].forEach(function(side){ side.forEach(function(q, s){ (q||[]).forEach(function(h){ out.push({t:a+len*s/b.g, d:h.d, v:h.v||0.8, a:h.a}); }); }); }); }
    return out.sort(function(x,y){ return x.t-y.t || x.d-y.d; });
  }
  function span(n){ var a=Math.max(0, beatAt(M.down+4*BARS*n)-0.03); return {a:a, b:Math.min(S.duration, beatAt(M.down+4*BARS*(n+1))-0.03)}; }
  // as a sound of its own, as long as the two bars are at this speed, so that it loops with the song to the sample
  function render(n){
    var L=span(n), r=S.rate||1, len=(L.b-L.a)/r, sr=44100, H=notes(n);
    return loadPads().then(function(P){
      var c=new OfflineAudioContext(2, Math.max(1,Math.round(len*sr)), sr), bus=c.createDynamicsCompressor(), hat=null; bus.threshold.value=-10; bus.ratio.value=3; bus.connect(c.destination);
      H.forEach(function(h){ var at=Math.max(0,(h.t-L.a)/r), k=h.a==='edge' && h.d===7 && P['ride-edge'] ? 'ride-edge' : KEY[h.d], b=h.a==='side' && h.d===1 ? shotClick(c) : P[k], x=PAD_MIX[k]; if(!b || at>=len) return;
        var s=c.createBufferSource(), a=c.createGain(), o=a, vol=x.g*(h.a==='ghost'?0.2:0.4+0.6*h.v); s.buffer=b; s.playbackRate.value=x.r||1; a.gain.setValueAtTime(vol, 0); s.connect(a);
        if(c.createStereoPanner){ o=c.createStereoPanner(); o.pan.value=x.p; a.connect(o); } o.connect(bus); s.start(at);
        if(h.d===2 || h.d===3){ if(hat){ hat.g.gain.setValueAtTime(hat.v, at); hat.g.gain.linearRampToValueAtTime(0, at+0.04); } hat=h.d===3?{g:a, v:vol}:null; } });
      return c.startRendering();
    });
  }
  // ---- the two sounds side by side. play() and killSrc() in app.js call these ----
  function route(c, to){                                  // the song goes through here while the window is open
    gMain=c.createGain(); pMain=c.createStereoPanner ? c.createStereoPanner() : null; gMain.connect(pMain||to); if(pMain) pMain.connect(to); level(true); return gMain;
  }
  function layer(c){
    cut(); if(!buf || !S.playLoop) return; src=c.createBufferSource(); src.buffer=buf; src.loop=true; gNote=c.createGain(); pNote=c.createStereoPanner ? c.createStereoPanner() : null;
    src.connect(gNote); gNote.connect(pNote||c.destination); if(pNote) pNote.connect(c.destination); level(true);
    src.start(S.startCtx, Math.max(0,(S.offset-S.playLoop.a)/(S.playRate||1))%buf.duration);
  }
  function cut(){ if(src){ try{ src.stop(); }catch(e){} try{ src.disconnect(); }catch(e){} } src=null; }
  function level(now){
    var c=S.ctx, a=mode==='notes' && !music ? 0 : 1, b=mode==='real' ? 0 : loud, side=mode==='both' && !music ? 0.8 : 0;   // both at once: the drummer on the left, the notes on the right
    [[gMain&&gMain.gain,a],[gNote&&gNote.gain,b],[pMain&&pMain.pan,-side],[pNote&&pNote.pan,side]].forEach(function(x){ if(!x[0]) return; if(now) x[0].value=x[1]; else x[0].setTargetAtTime(x[1], c.currentTime, 0.008); });
  }
  function rms(b, from, to){ var x=b.getChannelData(0), y=b.numberOfChannels>1?b.getChannelData(1):x, s=0, n=0, i, e=Math.min(b.length, to); for(i=Math.max(0,from);i<e;i+=3){ s+=x[i]*x[i]+y[i]*y[i]; n+=2; } return Math.sqrt(s/Math.max(1,n)); }
  function even(L){ loud=1; if(!S.stem) return; var a=rms(S.stem, Math.round(L.a*S.stem.sampleRate), Math.round(L.b*S.stem.sampleRate))*1.3, b=rms(buf, 0, buf.length); if(a>0 && b>0) loud=Math.max(0.35, Math.min(2, a/b)); }   // the notes as loud as the drummer
  function track(){ return !S.stem ? 'mix' : music ? (mode==='notes' ? 'rest' : 'mix') : 'drums'; }
  function setMode(m){ mode=m; paint(); if(LISTEN!==track()) setListen(track()); else level(); }
  // ---- which places: ten, spread over the whole song ----
  function places(){
    var nb=Math.floor((S.beats.length-1-M.down)/(4*BARS)), all=[], n, out=[], i; for(n=0;n<nb;n++) if(!marks[n] && notes(n).length>=4) all.push(n);
    var m=Math.min(EACH, all.length); for(i=0;i<m;i++) out.push(all[Math.floor((i+0.5)*all.length/m)]); return out;
  }
  function go(i){
    at=i; bad=null; if(at>=list.length){ sum(); return; } var n=list[at], my=++job; stopSong(); buf=null; draw(); paint();
    Promise.all([render(n), track()==='drums' && !S.clean ? cleanDrumBuffer() : 0]).then(function(r){ var b=r[0];   // (the clean drum track is made once for a song)
      if(my!==job || !on) return; buf=b; S.loop=span(n); even(S.loop); S.offset=S.loop.a; if(LISTEN!==track()) setListen(track()); play(); tick(); }).catch(function(e){ console.warn('check: '+(e && e.message || e)); });
  }
  function stopSong(){ if(S.playing || S.strPlay) pause(); cut(); }
  function draw(){
    var n=list[at], box=$('chkBars'); box.textContent=''; rows=[]; var w=Math.max(260, box.clientWidth||320)-12;
    for(var i=0;i<BARS;i++){ var r=document.createElement('div'), cv=document.createElement('canvas'), ln=document.createElement('i'); r.className='chkBar'; cv.style.width=w+'px'; r.appendChild(cv); r.appendChild(ln); box.appendChild(r); rows.push({el:ln, x:LEARN.draw(cv, BARS*n+i, M, w, 1.3)}); }
  }
  function tick(){
    cancelAnimationFrame(raf); if(!on) return; raf=requestAnimationFrame(tick); if(at>=list.length) return;
    var f=S.playing ? M.fb(heardPos(performance.now()))-M.down-4*BARS*list[at] : -1; rows.forEach(function(r, i){ var u=f-4*i, ok=u>=0 && u<4; r.el.style.opacity=ok?1:0; if(ok){ var k=Math.floor(u); r.el.style.transform='translateX('+(r.x[k]+(r.x[k+1]-r.x[k])*(u-k)).toFixed(1)+'px)'; } });
    var p=S.playing?'1':''; if($('chkPlay').dataset.on!==p){ $('chkPlay').dataset.on=p; $('chkPlay').textContent=S.playing?'\u275A\u275A':'\u25B6\uFE0E'; $('chkPlay').setAttribute('aria-label', t(S.playing?'chkPause':'chkPlay')); }
  }
  function paint(){
    var end=at>=list.length; $('chkWork').hidden=end; $('chkSum').hidden=!end; if(end) return; var n=list[at], L=span(n);
    $('chkWhere').textContent=t('chkWhere').replace('{i}',at+1).replace('{n}',list.length).replace('{a}',BARS*n+1).replace('{b}',BARS*n+BARS).replace('{t}', '\u2066'+fmt(L.a)+'\u2069');
    Array.prototype.forEach.call($('chkModes').children, function(b){ b.setAttribute('aria-pressed', b.dataset.m===mode?'true':'false'); });
    $('chkAsk').textContent=t(bad?'chkWhat':'chkAsk'); $('chkVerdict').hidden=!!bad; $('chkWrong').hidden=!bad;
    if(bad) Array.prototype.forEach.call($('chkDrums').children, function(b){ b.setAttribute('aria-pressed', bad[b.dataset.g]?'true':'false'); });
    $('chkPrev').disabled=at===0; $('chkMusicRow').hidden=!S.stem || !!bad;
  }
  function mark(ok){ var L=span(list[at]); marks[list[at]]={ok:ok, bad:ok?'':Object.keys(bad||{}).filter(function(k){ return bad[k]; }).join(''), a:+L.a.toFixed(2), b:+L.b.toFixed(2)}; save(); go(at+1); }
  // ---- the score ----
  var G='KSHTCB';                                         // kick, snare, hi-hat and ride, toms, crash, the beat and the bar lines
  function count(m){ var k=Object.keys(m), o={n:k.length, ok:0, g:{}}; G.split('').forEach(function(g){ o.g[g]=0; }); k.forEach(function(x){ if(m[x].ok) o.ok++; (m[x].bad||'').split('').forEach(function(g){ o.g[g]++; }); }); return o; }
  function pct(a,n){ return n ? Math.round(100*a/n) : 0; }
  function every(){ var s=0, n=0, ok=0, i, k, o, q; for(i=0;i<localStorage.length;i++){ k=localStorage.key(i); if(!/^drumcheck:/.test(k)) continue; try{ o=JSON.parse(localStorage.getItem(k)); if(o.ver!==APP_VERSION) continue; q=count(o.marks||{}); if(q.n){ s++; n+=q.n; ok+=q.ok; } }catch(e){} } return {s:s, n:n, ok:ok}; }
  function sum(){
    stopSong(); paint(); var o=count(marks), T=t('chkG'), box=$('chkTable'), all=every(); box.textContent='';
    $('chkScore').textContent=o.n ? pct(o.ok,o.n)+'%' : '\u2013'; $('chkSaid').textContent=t('chkSaid').replace('{k}',o.ok).replace('{n}',o.n);
    G.split('').forEach(function(g, i){ var r=document.createElement('div'), a=document.createElement('span'), b=document.createElement('b'), p=pct(o.n-o.g[g],o.n); a.textContent=T[i]; b.textContent=o.n?p+'%':'\u2013'; b.className=p>=90?'good':p>=75?'':'low'; r.appendChild(a); r.appendChild(b); box.appendChild(r); });
    $('chkAll').textContent=all.s>1 ? t('chkAll').replace('{s}',all.s).replace('{n}',all.n).replace('{p}',pct(all.ok,all.n)) : ''; $('chkMore').hidden=!places().length; $('chkSend').disabled=!o.n;
  }
  function report(){
    var o=count(marks), T=t('chkG'), L=['StikkoDrum '+APP_VERSION+(window.NATIVE?' app':' web')+' \u00b7 '+t('chkTitle'), title()+' \u00b7 '+(S.bpm||'')+' BPM', t('chkSaid').replace('{k}',o.ok).replace('{n}',o.n)+' ('+pct(o.ok,o.n)+'%)'];
    G.split('').forEach(function(g,i){ if(o.g[g]) L.push(T[i]+': '+pct(o.n-o.g[g],o.n)+'%'); });
    Object.keys(marks).map(Number).sort(function(a,b){ return a-b; }).forEach(function(n){ var m=marks[n]; if(!m.ok) L.push('\u2717 '+fmtT(m.a)+'-'+fmtT(m.b)+' ('+(BARS*n+1)+'-'+(BARS*n+BARS)+'): '+(m.bad.split('').map(function(g){ return T[G.indexOf(g)]; }).join(', ')||'?')); });
    return L.join('\n');
  }
  function send(){
    var x=report(), SH=window.NATIVE && Capacitor.Plugins && Capacitor.Plugins.Share, done=function(){ $('chkAll').textContent=t('chkCopied'); }, copy=function(){ return navigator.clipboard.writeText(x).then(done).catch(function(){ window.prompt(t('chkSend'), x); }); };
    if(SH) return SH.share({text:x, dialogTitle:t('chkSend')}).catch(function(){});
    if(navigator.share && matchMedia('(pointer:coarse)').matches) return navigator.share({text:x}).catch(function(e){ if(!(e && e.name==='AbortError')) return copy(); });
    return copy();
  }
  function open(){
    if(S.mode!=='buffer' || !(S.beats||[]).length || !S.hits.length){ setMsg(t('expEmpty')); return; }
    hush(); was={loop:S.loop, offset:S.offset, listen:LISTEN, full:SCORE.full}; SCORE.full=true; if(window.K3) K3.prep(); M=NOTA.model();   // all the drums are checked, also those the basic notation leaves out
    if(!M){ SCORE.full=was.full; setMsg(t('expEmpty')); return; }
    on=true; mode='real'; load(); list=Object.keys(marks).length>=EACH ? [] : places().slice(0, EACH-Object.keys(marks).length); $('chkSheet').hidden=false; go(0);
  }
  function close(){
    if(!on) return; stopSong(); on=false; job++; cancelAnimationFrame(raf); buf=null; $('chkSheet').hidden=true; SCORE.full=was.full; if(window.K3) K3.prep(); S.loop=was.loop; S.offset=was.offset; setListen(was.listen, true); paintLoop(); resetPointers();
  }
  $('chkDone').addEventListener('click', close); $('chkEnd').addEventListener('click', close); $('chkSend').addEventListener('click', send);
  $('chkOpen').addEventListener('click', function(){ closeExport(); open(); });
  $('chkPlay').addEventListener('click', function(){ if(S.playing) pause(); else if(buf) play(); });
  $('chkModes').addEventListener('click', function(e){ var b=e.target.closest('button'); if(b) setMode(b.dataset.m); });
  $('chkMusic').addEventListener('change', function(){ music=this.checked; setMode(mode); });
  $('chkYes').addEventListener('click', function(){ mark(true); });
  $('chkNo').addEventListener('click', function(){ bad={}; paint(); });
  $('chkDrums').addEventListener('click', function(e){ var b=e.target.closest('button'); if(b){ bad[b.dataset.g]=!bad[b.dataset.g]; paint(); } });
  $('chkNext').addEventListener('click', function(){ mark(false); });
  $('chkPrev').addEventListener('click', function(){ if(at>0) go(at-1); });
  $('chkMore').addEventListener('click', function(){ list=places(); go(0); });
  return {open:open, close:close, route:route, layer:layer, cut:cut, notes:notes, render:render, count:count, report:report, get on(){ return on; }, get mode(){ return mode; }, get list(){ return list; }};
})();

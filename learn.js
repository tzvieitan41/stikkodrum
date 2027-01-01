// "What to practice": the song's own groove, its other grooves and its fills, each as one bar of notation; a tap loops it, exactly
// on the bar lines. The bars are compared by their kicks, snares and time-keeping strokes: the bar that most other bars look like is
// the song's groove. Opened by the loop button; marking a part by hand is the last line of the list.
var LEARN=(function(){
  var SHARE='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3.5M7.5 7.5 12 3l4.5 4.5M5 13v6a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-6"/></svg>';
  var LINK='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 14a4.5 4.5 0 0 0 6.6.4l3-3a4.6 4.6 0 0 0-6.5-6.5l-1.4 1.4"/><path d="M14 10a4.5 4.5 0 0 0-6.6-.4l-3 3a4.6 4.6 0 0 0 6.5 6.5l1.4-1.4"/></svg>', SITE='https://tzvieitan41.github.io/stikkodrum/';
  var NEAR=2, W={k:1, s:1, h:0.3};                       // two bars are the same groove up to two kicks or snares apart
  function scan(hits, M, nBeats){
    var down=M.down, n, nb=Math.floor((nBeats-1-down)/4), bars=[], i, j;
    for(n=0;n<nb;n++) bars.push({n:n, k:new Uint8Array(16), s:new Uint8Array(16), h:new Uint8Array(16), toms:0, crash:0, all:0, sn:0, hat:0, ride:0});
    hits.forEach(function(x){ var q=Math.round((M.fb(x.t)-down)*4), b=bars[Math.floor(q/16)], z=((q%16)+16)%16; if(!b) return; b.all++;
      if(x.d===0) b.k[z]=1; else if(x.d===1){ if(x.a!=='ghost' && !(x.v<0.3)){ b.s[z]=1; b.sn++; } } else if(x.d>=4&&x.d<=6) b.toms++; else if(x.d>=8) b.crash++; else { b.h[z]=1; if(x.d===7) b.ride++; else b.hat++; } });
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
      // and with the time kept on the cymbal it is mostly kept on, not half on one and half on the other
      var ride=0, pick=null, low=1e9, odd=function(b){ return 0.4*(b.crash+b.toms)+0.5*(ride>0?b.hat:b.ride); }; mine.forEach(function(b){ ride+=b.ride>b.hat?1:-1; });
      mine.forEach(function(b){ var c=has[b.n+1], v=dist(best,b)+odd(b)+(c?dist(best,c)+odd(c):2.5)+0.01*b.n; if(v<low){ low=v; pick=b; } });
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
  function draw(cv, n, M, w, up){                          // up: room above it, in staff spaces, for the circle of an open hi-hat
    var g=w>420?7:6, h=Math.round((15.8+(up||0))*g), z=Math.min(3, window.devicePixelRatio||1), c; cv.width=w*z; cv.height=h*z; cv.style.height=h+'px'; c=cv.getContext('2d'); c.scale(z,z); bar(c, g, 0, (up||0)*g, w, n, M);
    var x0=Math.round(3.4*g)+g; return NOTA.spread(M.down+4*n, w-x0-g).map(function(x){ return x+x0; });   // where its beats are, for the line that runs along (check.js)
  }
  function bar(c, g, x, y, w, n, M){                      // the staff, the clef and bar n
    var i, x0=Math.round(3.4*g), yB=Math.round(8.6*g)+0.5; c.save(); c.translate(x,y); c.strokeStyle='#8b8577'; c.lineWidth=g/6;
    for(i=0;i<5;i++){ c.beginPath(); c.moveTo(0,yB-i*g); c.lineTo(w,yB-i*g); c.stroke(); }
    c.fillStyle='#111'; c.fillRect(g*0.9,yB-3*g,g*0.45,2*g); c.fillRect(g*1.7,yB-3*g,g*0.45,2*g); c.fillRect(w-g/4,yB-4*g,g/4,4*g);
    NOTA.printBar(c, {g:g, x:x0+g, y:yB-9.4*g, w:w-x0-2*g, k0:M.down+4*n, hands:true, handSize:1.6, colors:true}); c.restore();
  }
  function name(p){ return t(p.kind==='groove'?'learnGroove':(p.kind==='more'?'learnMore':'fillMark')); }
  function songTitle(){                                  // a recording's own name says only when it was made: nobody else's business
    var x=(S.isDemo ? t('demoName') : (S.songName||'').replace(/\.(mp3|m4a|wav|aac|flac|ogg|opus|aif|aiff|mp4|mov|m4v|webm|caf)$/i,'')).trim(); return / \d{1,2}\.\d{1,2} \d{1,2}:\d{2}$/.test(x) ? '' : x; }
  function tempo(p, M){                                  // of these bars: a song may slow down or speed up
    var B=S.beats, a=Math.max(0, M.down+4*p.n), b=Math.min(B.length-1, a+4*p.bars), own=b>a && B[b]>B[a] ? 60*(b-a)/(B[b]-B[a]) : S.bpm||120, at=bpmAt(B[a]||0); return Math.round(at && Math.abs(own/at-1)<0.02 ? at : own); }
  // A groove as a link: only its notes, the tempo and the song's name are in it, all after the #, which no server gets to see. Whoever
  // opens it sees the drummer play it, with the app's own sounds. The strokes are where the notation puts them. Every stroke is three
  // letters: how it is struck (HOW), its place (in twelfths of a beat), the drum, how loud, and whether it is a ghost note.
  var AZ='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', HOW=['','side','rim','bell','edge'], MOST=160;
  function link(p, M){
    var k0=M.down+4*p.n, out=[], k, seen={};
    for(k=0;k<4*p.bars;k++){ var b=M.beats[k0+k]; if(b) [b.up,b.dn].forEach(function(side){ side.forEach(function(notes, z){ (notes||[]).forEach(function(h){
      var x=12*k+Math.round(z*12/b.g), d=h.d===9?8:h.d; if(seen[x+':'+d]) return; seen[x+':'+d]=1;
      out.push((Math.max(0,HOW.indexOf(h.a||''))<<14)|(x<<7)|(d<<3)|(Math.max(0,Math.min(3, Math.floor((h.v||0.8)*4)))<<1)|(h.a==='ghost'?1:0)); }); }); }); }
    out.sort(function(a,b){ return (a&16383)-(b&16383); });
    return SITE+'#g='+[1, p.bars, tempo(p,M), out.slice(0,MOST).map(function(v){ return AZ[v>>12]+AZ[(v>>6)&63]+AZ[v&63]; }).join(''), encodeURIComponent(Array.from(songTitle()).slice(0,60).join('')).replace(/\./g,'%2E')].join('.');
  }
  function read(hash){                                   // -> {bars, bpm, name, hits:[[twelfths, drum, loudness, how]]}, or null for anything that is not a groove
    var m=/^#g=1\.([12])\.(\d{2,3})\.([\w-]+)(?:\.([^.]*))?$/.exec(hash||''); if(!m || m[3].length%3 || m[3].length>3*MOST) return null;
    var g={bars:+m[1], bpm:+m[2], name:'', hits:[]}, seen={}, i, v; if(g.bpm<30 || g.bpm>300) return null; try{ g.name=decodeURIComponent(m[4]||'').replace(/[\u0000-\u001f\u202a-\u202e]/g,'').slice(0,60); }catch(e){}
    for(i=0;i<m[3].length;i+=3){ v=AZ.indexOf(m[3][i])*4096+AZ.indexOf(m[3][i+1])*64+AZ.indexOf(m[3][i+2]); var x=(v>>7)&127, d=(v>>3)&15, how=v&1?'ghost':HOW[v>>14]; if(x>=48*g.bars || d>8 || how===undefined) return null; if(!seen[x+':'+d]) g.hits.push([x, d, ((v>>1)&3)/4+0.2, how]); seen[x+':'+d]=1; }
    return g.hits.length>1 ? g : null;
  }
  function send(url){
    var SH=window.NATIVE && Capacitor.Plugins && Capacitor.Plugins.Share;
    if(SH) return SH.share({url:url, dialogTitle:t('learnLink')}).catch(function(e){ if(!/cancel/i.test(e && e.message || '')) say(t('expFail')); });
    var copy=function(){ return navigator.clipboard.writeText(url).then(function(){ say(t('linkCopied')); }).catch(function(){ window.prompt(t('learnLink'), url); }); };
    if(navigator.share && matchMedia('(pointer:coarse)').matches) return navigator.share({url:url}).catch(function(e){ if(!(e && e.name==='AbortError')) return copy(); });
    return copy();
  }
  // plays the notes with the pads' sounds into a sound file, sixteen bars of it, and opens it like the demo song
  function receive(g){
    var KEY=['kick','snare','hh','hho','t1','t2','ft','ride','c1'], beat=60/g.bpm, times=16/g.bars, H=[], B=[], sr=44100, lead=0.05, len=64*beat+lead, i, n;
    for(n=0;n<times;n++) g.hits.forEach(function(h){ H.push({t:lead+(n*4*g.bars+h[0]/12)*beat, d:h[1], v:h[2], a:h[3]||undefined}); });
    H.sort(function(a,b){ return a.t-b.t || a.d-b.d; }); for(i=0;i<=64;i++) B.push(lead+i*beat);
    return loadPads().then(function(P){
      var c=new OfflineAudioContext(2, Math.ceil((len+1.2)*sr), sr), bus=c.createDynamicsCompressor(), hat=null; bus.threshold.value=-10; bus.ratio.value=3; bus.connect(c.destination);
      H.forEach(function(h){ var k=h.a==='edge' && P['ride-edge'] ? 'ride-edge' : KEY[h.d], b=h.a==='side' && h.d===1 ? shotClick(c) : P[k], x=PAD_MIX[k]; if(!b) return; var s=c.createBufferSource(), a=c.createGain(), o=a; s.buffer=b; s.playbackRate.value=x.r||1; a.gain.setValueAtTime(x.g*(h.a==='ghost'?0.16:0.35+0.65*h.v)*0.8, 0); s.connect(a);
        if(c.createStereoPanner){ o=c.createStereoPanner(); o.pan.value=x.p; a.connect(o); } o.connect(bus); s.start(h.t);
        if(h.d===2 || h.d===3){ if(hat){ hat.gain.setValueAtTime(hat.gain.value, h.t); hat.gain.linearRampToValueAtTime(0, h.t+0.04); } hat=h.d===3?a:null; } });
      return c.startRendering();
    }).then(function(b){
      var L=b.getChannelData(0), R=b.getChannelData(1), N=L.length, q=new Int16Array(2*N), top=0.01, j; for(j=0;j<N;j++) top=Math.max(top,Math.abs(L[j]),Math.abs(R[j]));
      for(j=0;j<N;j++){ q[2*j]=L[j]/top*29000; q[2*j+1]=R[j]/top*29000; }
      var w=recWav([q], 2*N, sr), v=new DataView(w), f, nm=(g.name||t('learnGroove')); v.setUint16(22,2,true); v.setUint32(28,sr*4,true); v.setUint16(32,4,true);
      try{ f=new File([w], nm, {type:'audio/wav'}); }catch(e){ f=new Blob([w],{type:'audio/wav'}); f.name=nm; }
      f.demo={groove:true, hits:H.map(function(h){ var o={t:h.t, d:h.d, v:h.v}; if(h.a) o.a=h.a; return o; }), bpm:g.bpm, beats:B, bars:{beats:B, bpm:g.bpm, down:0, tempi:[[0,g.bpm]]}, first:0, drums:Promise.resolve(null)};
      loadFile(f); });
  }
  // The link stays in the address until another song is opened (loadFile), so opening the page again plays it again
  function fromLink(){
    if(!/^#g=/.test(location.hash)) return; var g=read(location.hash); $('intro').hidden=true;
    if(!g){ setMsg(t('grooveBad')); return; } close();
    ensureCtx(); receive(g).then(function(){ var n=0, w=setInterval(function(){ if(S.groove && !S.loading && S.hits.length){ clearInterval(w); setMsg(t(g.name?'grooveInName':'grooveIn').replace('{name}', function(){ return '\u2068'+g.name+'\u2069'; })); } else if(++n>80) clearInterval(w); }, 250); }).catch(function(e){ console.warn('groove link: '+(e && e.message || e)); setMsg(t('grooveBad')); }); }
  window.addEventListener('hashchange', fromLink); fromLink();
  // a picture of one groove to send on: the kit, the song's name, and the bar in notation. Made on the phone, like the notation itself
  function picture(p){
    var W=1080, H=1350, cv=document.createElement('canvas'), c=cv.getContext('2d'), rtl=document.documentElement.dir==='rtl', g=17, x0=60, w=W-2*x0, img=new Image(), icon=new Image(), was=NOTA.model(), bars=was;
    var ready=function(i, src){ return new Promise(function(ok){ i.onload=i.onerror=ok; i.src=src; }); };
    cv.width=W; cv.height=H;
    return Promise.all([ready(img, 'kit.jpg'), ready(icon, 'icon-192.png')]).then(function(){
      c.fillStyle='#0d0e13'; c.fillRect(0,0,W,H);
      if(!(window.K3 && K3.picture && K3.picture(c, W, 600)) && img.naturalWidth){ var z=Math.max(W/img.naturalWidth, 600/img.naturalHeight); c.save(); c.beginPath(); c.rect(0,0,W,600); c.clip(); c.drawImage(img,(W-img.naturalWidth*z)/2,(600-img.naturalHeight*z)/2,img.naturalWidth*z,img.naturalHeight*z); c.restore(); }
      var f=c.createLinearGradient(0,330,0,600); f.addColorStop(0,'rgba(13,14,19,0)'); f.addColorStop(1,'#0d0e13'); c.fillStyle=f; c.fillRect(0,330,W,271);
      var title=songTitle()||'StikkoDrum', fs=66, font=' -apple-system,Helvetica,Arial,sans-serif'; c.textAlign='center'; c.direction=rtl?'rtl':'ltr'; c.fillStyle='#fff';
      var first=/[A-Za-z\u00c0-\u024f\u0590-\u06ff]/.exec(title); if(first) c.direction=first[0]>='\u0590'?'rtl':'ltr';     // as the name itself is written
      var fits=function(x, z){ c.font='800 '+z+'px'+font; return c.measureText(x).width<=w; }, lines=[title]; while(fs>46 && !fits(title,fs)) fs-=2;
      if(!fits(title,fs)){ var cut=title.lastIndexOf(' ', Math.ceil(title.length/2)+4), a1, a2; if(cut<3) cut=Math.ceil(title.length/2); a1=title.slice(0,cut).trim(); a2=title.slice(cut).trim();
        while(fs>38 && !(fits(a1,fs) && fits(a2,fs))) fs-=2; lines=[a1,a2].map(function(x){ if(fits(x,fs)) return x; x=Array.from(x); while(x.length>3 && !fits(x.join('')+'\u2026',fs)) x.pop(); return x.join('').trim()+'\u2026'; }); }
      c.font='800 '+fs+'px'+font; if(lines.length>1){ c.fillText(lines[0], W/2, 664); c.fillText(lines[1], W/2, 664+fs*1.15); } else c.fillText(title, W/2, 720); c.direction=rtl?'rtl':'ltr'; c.fillStyle='#ffc35c'; c.font='600 38px'+font; c.fillText(name(p)+'  \u00b7  \u2066'+tempo(p, bars)+' BPM\u2069', W/2, 786);
      var top=840, h=16.4*g+30; c.fillStyle='#fff'; c.beginPath(); if(c.roundRect) c.roundRect(x0-20,top,w+40,h,34); else c.rect(x0-20,top,w+40,h); c.fill();
      NOTA.prep(S.beats, S.hits, was.down, was.period, []); bar(c, g, x0, top+14, w, p.show, NOTA.model()); if(window.K3) K3.prep();
      if(icon.naturalWidth) c.drawImage(icon, W/2-168, H-124, 64, 64); c.textAlign='left'; c.direction='ltr'; c.fillStyle='#fff'; c.font='700 44px'+font; c.fillText('StikkoDrum', W/2-88, H-77);
      return new Promise(function(ok,no){ cv.toBlob(function(b){ if(b) ok({name:'StikkoDrum groove.jpg', blob:b}); else no(new Error('no picture')); }, 'image/jpeg', 0.93); }); });
  }
  var asked=0;                                          // where the song was when the window was opened: a part marked by hand begins there
  function self(){ close(); markLoop(asked); }
  function say(s){ $('learnNote').textContent=s; }
  function close(){ $('learnSheet').hidden=true; $('learnList').textContent=''; say(''); }
  function open(){
    if(S.mode!=='buffer' || !(S.beats||[]).length || !S.hits.length) return false;
    var was=NOTA.model(); if(!was) return false; asked=loopPos();
    NOTA.prep(S.beats, S.hits, was.down, was.period, []); var M=NOTA.model(), list=M?scan(S.hits, M, S.beats.length):[], box=$('learnList'); box.textContent='';   // (all drums, also where only the basic ones are written)
    if(list.length){
      $('learnSheet').hidden=false;
      list.forEach(function(p){
        var L=times(p, M), card=document.createElement('div'), b=document.createElement('button'), sh=document.createElement('button'), ln=document.createElement('button'), head=document.createElement('span'), nm=document.createElement('b'), sm=document.createElement('small'), cv=document.createElement('canvas');
        if(L.b-L.a<0.5) return; card.className='learnCard'; b.type=sh.type=ln.type='button'; b.className='learnPlay'; sh.className='learnShare'; ln.className='learnShare learnLink'; ln.setAttribute('aria-label', t('learnLink')+': '+name(p)); ln.innerHTML=LINK; sh.setAttribute('aria-label', t('learnShare')+': '+name(p)); sh.innerHTML=SHARE;
        nm.textContent=name(p); sm.dir='ltr'; sm.textContent=p.count?'\u00d7'+p.count:fmt(L.a);
        head.appendChild(nm); head.appendChild(sm); b.appendChild(head); b.appendChild(cv); card.appendChild(b); card.appendChild(ln); card.appendChild(sh); box.appendChild(card); draw(cv, p.show, M, Math.max(240, cv.clientWidth||300));
        b.addEventListener('click', function(){ close(); S.loop=L; paintLoop(); setMsg(t('loopHintOn')); if(S.playing) pause(); S.offset=L.a; play(true); });
        ln.addEventListener('click', function(){ send(link(p, M)); });
        sh.addEventListener('click', function(){ if(sh.disabled) return; sh.disabled=true; picture(p).then(function(f){ return deliverFiles([f], t('learnShare'), say); }).catch(function(e){ console.warn('groove picture: '+(e && e.message || e)); say(t('expFail')); }).then(function(){ sh.disabled=false; }); }); }); }
    if(window.K3) K3.prep();                            // the notation on the screen goes back to what it shows
    return !!list.length;
  }
  $('learnSheet').addEventListener('click', function(e){ var q=this.getBoundingClientRect(); if(e.target===this && (e.clientY<q.top || e.clientX<q.left || e.clientX>q.right)) close(); });   // beside the window (its ::before lies over the page)
  $('learnSelf').addEventListener('click', self); $('learnDone').addEventListener('click', close);
  return {open:open, close:close, draw:draw, scan:scan, link:link, read:read};
})();

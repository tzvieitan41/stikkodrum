// Opening another song while one is open, a speed changed twice, the editor's undo, and what an update must not lose.
// Run from the project folder, with the site on port 8766: node test/song-change.js
const {chromium}=require('playwright'); const U='http://localhost:8766/index.html';
let bad=0; const ok=(c,m,x)=>{ console.log((c?'ok   ':'FAIL ')+m+(c||x===undefined?'':' '+JSON.stringify(x))); if(!c) bad++; };
// the apps' separation, made up: the drums are the song at half its level; it stops at piece failAt
const nativeInit=o=>{
  let gen=0, X={}, on=[]; const un64=s=>new Int16Array(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer);
  const HtdSep={ available:async()=>({ok:true,why:'',tag:'scno1-'}),
    begin:async a=>{ gen++; X={n:a.n,l:new Int16Array(a.n),r:new Int16Array(a.n),parts:[]}; }, put:async a=>{ X.l.set(un64(a.l),a.at); X.r.set(un64(a.r),a.at); },
    addListener:async(e,f)=>{ on.push(f); return {remove(){ on=on.filter(q=>q!==f); }}; },
    run:async()=>{ const g=gen, STEP=215*1024; let k=0; for(let a=0;a<X.n;a+=STEP,k++){ await new Promise(r=>setTimeout(r,o.step)); if(g!==gen) throw Object.assign(new Error('stopped'),{code:'STOPPED'}); if(o.failAt===k) throw Object.assign(new Error('made up'),{code:'FAILED'});
      const z=Math.min(X.n,a+STEP), f=new Int16Array(2*(z-a)); for(let i=a;i<z;i++){ f[i-a]=X.l[i]/2; f[z-a+i-a]=X.r[i]/2; } X.parts.push({from:a,to:z,url:URL.createObjectURL(new Blob([f]))}); on.slice().forEach(q=>q({n:z})); } return {secs:1,model:.8,dsp:.1}; },
    parts:async a=>({parts:X.parts.filter(q=>q.to>a.from)}), end:async()=>{ gen++; } };
  window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'ios',isPluginAvailable:n=>n==='HtdSep',convertFileSrc:u=>u,Plugins:{HtdSep}};
};
const spy=()=>{ window.__src=[]; const cs=AudioContext.prototype.createBufferSource; AudioContext.prototype.createBufferSource=function(){ const s=cs.call(this), st=s.start, sp=s.stop, r={on:false}; __src.push(r);
    s.start=function(){ r.on=true; r.dur=s.buffer.duration; return st.apply(s,arguments); }; s.stop=function(){ r.on=false; return sp.apply(s,arguments); }; s.addEventListener('ended',()=>r.on=false); return s; };
  window.sounds=()=>__src.filter(r=>r.on&&r.dur>28).map(r=>+r.dur.toFixed(1)); };   // songs, not the pads (all the snare's sounds are one file of 27 s)
(async()=>{
  const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
  const open=async(o={})=>{ const c=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'}), p=await c.newPage(); p.errs=[]; p.on('pageerror',e=>p.errs.push(e.message));
    await p.addInitScript(ls=>{ if(sessionStorage.getItem('t')) return; sessionStorage.setItem('t','1'); localStorage.setItem('lang','en'); localStorage.setItem('introSeen','1'); for(const k in ls||{}) localStorage.setItem(k,ls[k]); },o.ls);
    await p.addInitScript(spy); if(o.native) await p.addInitScript(nativeInit,o.native); await p.goto(U); await p.waitForTimeout(400);
    p.ready=()=>p.waitForFunction(()=>!S.loading&&!S.htdEarly&&S.hits.length>0&&document.getElementById('overlay').hidden,undefined,{timeout:200000}); return p; };
  const A='test/hard112.wav', B='demo/demo.mp3';

  // ---- another song is chosen while one plays ----
  let p=await open(); await p.setInputFiles('#file',A); await p.ready(); await p.tap('#playBtn'); await p.waitForTimeout(300);
  ok(await p.evaluate(()=>sounds().length===1&&NOTA.model()!==null),'song A plays');
  await p.evaluate(()=>{ const d=decode; decode=ab=>new Promise(r=>setTimeout(r,1200)).then(()=>d(ab)); $('expSheet').hidden=false; });
  await p.setInputFiles('#file',B); await p.waitForTimeout(300);
  let s=await p.evaluate(()=>({snd:sounds(),buf:S.buffer,notes:NOTA.model(),off:['playBtn','stopBtn','seek','backBtn','fwdBtn','speedBtn','loopBtn','editBtn','expBtn'].filter(i=>!$(i).disabled),sheet:$('expSheet').hidden,label:$('expBtn').textContent.trim(),there:!$('practice').hidden&&!$('expBtn').hidden,cur:$('tCur').textContent}));
  ok(!s.snd.length&&!s.buf&&!s.notes&&!s.off.length&&s.sheet,'B is decoded: nothing of A is left, all its buttons wait',s);
  ok(s.there&&!/%/.test(s.label)&&s.cur==='0:00','the page does not jump, and the bar is at the start',s);
  await p.evaluate(()=>{ play(); }); await p.waitForTimeout(100); ok(await p.evaluate(()=>!sounds().length&&!S.playing),'nothing can be played yet');
  await p.waitForFunction(()=>S.buffer); await p.waitForTimeout(200);
  ok(await p.evaluate(()=>$('expBtn').disabled&&$('playBtn').disabled&&S.loading),'B is separated: the export waits');
  await p.evaluate(()=>{ S.offset=0; play(); }); await p.waitForTimeout(150); await p.tap('#ovCancel'); await p.waitForTimeout(200);
  s=await p.evaluate(()=>({snd:sounds(),playing:S.playing,name:$('fname').textContent,ex:$('expBtn').hidden})); ok(!s.snd.length&&!s.playing&&s.ex,'after Cancel there is silence',s);
  s=await p.evaluate(()=>new Promise(r=>setTimeout(()=>r([...document.querySelectorAll('#songList .song')].map(x=>x.querySelector('.nm').textContent+' | '+x.querySelector('.meta').textContent)),300)));
  ok(s.some(x=>/^hard112.*ready/.test(x))&&s.some(x=>/^demo/.test(x)&&!/ready/.test(x)),'"ready" is said only of a song that was analysed',s);
  await p.setInputFiles('#file',A); await p.ready(); ok(await p.evaluate(()=>!['playBtn','stopBtn','seek','speedBtn','loopBtn','editBtn','expBtn'].some(i=>$(i).disabled)),'A again: every button works');

  // ---- speed ----
  await p.evaluate(()=>{ play(); }); await p.waitForTimeout(200); await p.tap('#speedBtn'); await p.waitForTimeout(60); await p.evaluate(()=>$('speedBtn').click()); await p.waitForTimeout(60); await p.evaluate(()=>$('speedBtn').click());
  await p.waitForFunction(()=>$('overlay').hidden&&!S.strWorker,undefined,{timeout:60000}); await p.waitForTimeout(400);
  s=await p.evaluate(()=>({snd:sounds(),playing:S.playing,rate:S.rate,rp:S.playRate})); ok(s.playing&&s.snd.length===1&&s.rate===0.6&&s.rp===0.6,'three taps on Speed: the last one counts, and the song goes on',s);
  await p.evaluate(()=>{ setSpeed(0.5); setSpeed(1); }); await p.waitForTimeout(600); s=await p.evaluate(()=>({snd:sounds(),playing:S.playing,ov:$('overlay').hidden})); ok(s.playing&&s.snd.length===1&&s.ov,'back to 100% at once: one sound, nothing in the way',s);
  await p.evaluate(()=>{ pause(); setSpeed(0.75); play(); play(); }); await p.waitForFunction(()=>!S.strWorker,undefined,{timeout:60000}); await p.waitForTimeout(400); s=await p.evaluate(()=>({snd:sounds(),playing:S.playing})); ok(s.playing&&s.snd.length===1,'Play tapped twice while the slow copy is made: one sound',s);
  await p.evaluate(()=>setSpeed(1)); await p.waitForTimeout(200);
  await p.evaluate(()=>seekTo(S.duration)); await p.waitForTimeout(200); s=await p.evaluate(()=>({playing:S.playing,at:S.offset,d:S.duration,snd:sounds()})); ok(!s.playing&&!s.snd.length&&s.at===s.d,'dragged to the very end: the song has ended, it does not start over',s);

  // ---- the editor ----
  await p.evaluate(()=>{ const g=groupsAround(8,14).find((g,i)=>g.ds.join()==='2'&&i>2); window.__g=g.t; window.__n=S.hits.length; window.__v=JSON.stringify(groupAt(g.t).map(h=>[h.d,h.v,h.u])); S.offset=g.t+0.06+S.syncMs/1000; }); await p.tap('#editBtn'); await p.waitForTimeout(200);
  const st=()=>p.evaluate(()=>({sel:ED.sel&&+ED.sel.t.toFixed(3),corr:S.corr.map(c=>c.t.toFixed(3)+' '+(c.before.join('')||'-')+'>'+(c.after.join('')||'-')),g:+__g.toFixed(3),count:$('edCount').textContent}));
  const tapD=async d=>{ await p.evaluate(d=>toggleDrum(d),d); await p.waitForTimeout(60); };
  await tapD(2); s=await st(); ok(s.sel===s.g&&s.corr.length===1,'the only drum is taken out: the moment stays chosen',s);
  await tapD(7); s=await st(); ok(s.corr.length===1&&/2>7$/.test(s.corr[0]),'the next drum lands on the same moment',s);
  await tapD(7); await tapD(2); s=await st(); ok(!s.corr.length&&s.count==='0'&&await p.evaluate(()=>S.hits.length===__n&&JSON.stringify(groupAt(__g).map(h=>[h.d,h.v,h.u]))===__v),'back to what the app wrote: no correction is left, and the hit is as it was',s);
  await p.evaluate(()=>{ const m=ED.sel; setHand(7); setHand(7); ED.sel=m; renderEdit(); }); ok(await p.evaluate(()=>localStorage.getItem(handKey())==='[]'),'a mark that was taken back is written as none, not left out');
  await tapD(1); await p.evaluate(()=>{ const m=ED.sel; ED.sel=null; ED.center=m.t-0.4; setHand(7); ED.sel=m; renderEdit(); }); await tapD(1); s=await p.evaluate(()=>({c:S.corr.length,d:groupAt(__g).map(h=>h.d)})); ok(!s.c&&s.d.join()==='7','undone under a "from here on" mark: the mark counts',s);
  await p.evaluate(()=>{ S.hand=[]; localStorage.setItem(handKey(),'[]'); applyHand(); buildTimeline(); renderEdit(); });
  const q=await p.evaluate(()=>{ const x=S.stemEvents.find(e=>e.t>3&&e.p&&heardAround(e.t-0.01,e.t+0.01,groupsAround(e.t-0.1,e.t+0.1)).length); if(!x) return null; ED.center=x.t; ED.sel=null; renderEdit(); [...$('hitList').children].filter(b=>b.classList.contains('heard')).slice(-1)[0].click(); return ED.sel.t; });
  if(q!==null){ await tapD(1); await tapD(1); s=await p.evaluate(t=>({c:S.corr.length,sel:ED.sel&&ED.sel.t,q:[...$('hitList').children].some(b=>b.classList.contains('heard')&&b.classList.contains('sel'))}),q); ok(!s.c&&s.sel===q&&s.q,'a "?" that was tried and undone is a "?" again',s); } else console.log('(no "?" in this song)');
  // ---- Speed, then a window: the song does not start under it ----
  await p.evaluate(()=>closeEdit()); await p.evaluate(()=>{ S.str=[]; S.offset=0; play(); setSpeed(0.6); openEdit(); }); await p.waitForFunction(()=>!S.strWorker,undefined,{timeout:60000}); await p.waitForTimeout(300); s=await p.evaluate(()=>({pl:S.playing,snd:sounds(),sp:S.strPlay,ed:$('editSheet').hidden})); ok(!s.pl&&!s.snd.length&&!s.ed,'the editor is open: the song waits',s); await p.evaluate(()=>{ closeEdit(); setSpeed(1); });
  // ---- the same song under two names ----
  const keys0=()=>p.evaluate(async()=>{ const db=await stemDB(), t=songTail(S.songKey); const k=await new Promise(r=>{ const q=db.transaction('stems').objectStore('stems').getAllKeys(); q.onsuccess=()=>r(q.result); }); const a=await idbReq('analysis','readonly',st=>st.getAllKeys()); return [k.filter(x=>songTail(x)===t).length,a.filter(x=>songTail(x)===t).length]; });
  await p.setInputFiles('#file',{name:'twin.wav',mimeType:'audio/wav',buffer:require('fs').readFileSync(A)}); await p.waitForTimeout(200); await p.ready(); await p.waitForTimeout(300); await p.evaluate(async()=>{ const l=await songList(); await songRemove(l.find(r=>r.name==='twin.wav')); }); s=await keys0(); ok(s.join()==='1,1','one of two names is taken off: the drum track stays',s);
  await p.evaluate(async()=>{ const l=await songList(); await songRemove(l.find(r=>/hard112/.test(r.name))); const db=await stemDB(); stemPut(db,S.songKey,{x:1}); await anaPut(S.anaKey,{hits:[]}); }); s=await keys0(); ok(s.join()==='0,0','the last one goes: nothing is left, nor what was still being made',s);
  // ---- a video whose length arrives late, and the name after Cancel ----
  await p.evaluate(()=>{ startLive(new File([new Uint8Array(9)],'x.mp4',{type:'video/mp4'})); window.__late=$('media').onloadedmetadata; }); await p.waitForTimeout(150); await p.setInputFiles('#file',B); await p.waitForTimeout(100); await p.evaluate(()=>__late()); ok(await p.evaluate(()=>!$('overlay').hidden&&$('playBtn').disabled&&S.loading),'a late video does not open the next song\'s buttons');
  await p.tap('#ovCancel'); await p.evaluate(()=>setLang('he')); ok(await p.evaluate(()=>$('fname').textContent===t('noFile')),'after Cancel, another language: no song\'s name');
  ok(!p.errs.length,'no errors',p.errs); await p.context().close();

  // ---- the apps: the whole song's analysis fails after it is already playing ----
  p=await open({native:{step:400}}); await p.evaluate(()=>{ const m=mergeHits; mergeHits=function(){ if(!S.htdMono&&S.stem) throw new Error('made up'); return m.apply(this,arguments); }; });
  await p.setInputFiles('#file',B); await p.waitForFunction(()=>S.htdEarly,undefined,{timeout:120000}); await p.tap('#playBtn'); await p.waitForFunction(()=>S.htdPart,undefined,{timeout:120000}); await p.waitForTimeout(200);
  s=await p.evaluate(()=>({playing:S.playing,hits:S.hits.length>20,msg:$('msg').textContent,ex:$('expBtn').textContent.trim(),off:$('expBtn').disabled&&$('editBtn').disabled,drums:!document.querySelector('#listen [data-mode=drums]').disabled})); ok(s.playing&&s.hits&&/middle/.test(s.msg)&&!/%/.test(s.ex)&&s.off&&s.drums,'the start goes on playing, and the line says what to do',s); await p.context().close();

  // ---- the apps: the separation stops after the song is already playing ----
  p=await open({native:{step:500,failAt:7}}); await p.setInputFiles('#file',B); await p.waitForFunction(()=>S.htdEarly,undefined,{timeout:120000}); await p.tap('#playBtn');
  await p.evaluate(()=>{ window.__ov=0; window.__lab=[]; window.__i=setInterval(()=>{ if(!$('overlay').hidden) __ov++; const x=$('expBtn').textContent.trim(); if(__lab[__lab.length-1]!==x) __lab.push(x); },20); setLang('es'); }); await p.waitForTimeout(100);
  ok(await p.evaluate(()=>/%/.test($('expBtn').textContent)&&/%/.test($('msg').textContent)),'another language chosen meanwhile: the per cent stays');
  await p.ready(); s=await p.evaluate(()=>{ clearInterval(__i); return {ov:__ov,lab:__lab.concat($('expBtn').textContent.trim()),ok:S.sepOk,playing:S.playing,ex:$('expBtn').disabled}; });
  ok(!s.ov&&s.ok&&!s.ex&&s.lab.length>5&&!/%/.test(s.lab[s.lab.length-1]),'the other separation goes on quietly, with its per cent',s); ok(!p.errs.length,'no errors',p.errs);

  // ---- an update brings another network: the corrections stay, its old drum tracks go ----
  const tail=await p.evaluate(()=>songTail(S.songKey)); ok(/^\d+-\d+-\d+$/.test(tail),'the song has a key of its own '+tail); await p.context().close();
  const old=JSON.stringify([{t:5.5,before:[],after:[4],x:null}]);
  p=await open({native:{step:60},ls:{['drumcorr:scn1-'+tail]:old,['drumcorr:htd1-'+tail]:'[]',['drumhand:scn1-'+tail]:'[{"t":10,"d":7}]'}});
  await p.evaluate(async t=>{ const db=await stemDB(); for(const k of ['htd1-','scn1-','scno1-','umxhq-v1-']) stemPut(db,k+t+'9',{x:1}); await anaPut('scn1-'+t+'9|1',{hits:[]}); await anaPut('scno1-'+t+'9|1',{hits:[]}); },tail); await p.waitForTimeout(4500);
  const keys=()=>p.evaluate(async()=>{ const db=await stemDB(); const k=await new Promise(r=>{ const q=db.transaction('stems').objectStore('stems').getAllKeys(); q.onsuccess=()=>r(q.result); }); const a=await idbReq('analysis','readonly',st=>st.getAllKeys()); return [k.map(x=>x.split('-')[0]).sort().join(),a.map(x=>x.split('-')[0]).sort().join()]; });
  s=await keys(); ok(s[0]==='scno1,umxhq'&&s[1]==='scno1','only the old networks\' drum tracks are gone',s);
  await p.setInputFiles('#file',B); await p.ready(); s=await p.evaluate(()=>({c:S.corr.length,h:S.hand.length,hit:groupAt(5.5).map(h=>h.d),key:corrKey()})); ok(s.c===1&&s.h===1&&s.hit.join()==='4','the corrections made before the update are there',s);
  await p.evaluate(()=>songList().then(l=>songRemove(l[0]))); await p.waitForTimeout(300); s=await p.evaluate(async t=>{ const a=await idbReq('analysis','readonly',st=>st.getAllKeys()); return a.filter(k=>songTail(k)===t); },tail); ok(!s.length,'a song taken off the list leaves nothing behind',s);
  ok(!p.errs.length,'no errors',p.errs);
  await b.close(); console.log(bad?bad+' FAILED':'all passed'); process.exit(bad?1:0);
})();

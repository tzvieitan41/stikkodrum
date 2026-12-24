// Leaving the app and coming back (Zvi, 0.30.0 and 0.34.1: back from another app the song moved on screen but made
// no sound until the app was reopened). Leaving pauses the song where it is, closes the audio context and gives the
// audio session back ("auto"); the first tap after coming back (play, a pad) makes a fresh context inside the tap.
// What really reaches the speakers is measured, in every listening mode, and when leaving while a song loads.
// The iOS bug itself only happens on a real iPhone.
const {chromium}=require('playwright');
let bad=0; const ok=(c,n,x)=>{ console.log((c?'ok   ':'FAIL ')+n+(x===undefined?'':' '+JSON.stringify(x))); if(!c) bad++; };
(async()=>{ const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
  const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const logs=[]; p.on('pageerror',e=>logs.push('ERR '+e.message));
  await p.addInitScript(()=>{ localStorage.setItem('introSeen','1');
    let h=false; Object.defineProperty(document,'hidden',{configurable:true,get:()=>h}); Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>h?'hidden':'visible'});
    window.__setHidden=v=>{ h=v; document.dispatchEvent(new Event('visibilitychange')); };
    // the order of what happens to the audio session and the contexts
    window.__log=[]; let type='auto'; Object.defineProperty(navigator,'audioSession',{configurable:true,value:{get type(){ return type; }, set type(v){ type=v; __log.push(v); }}});
    const AC=window.AudioContext; window.AudioContext=class extends AC{ constructor(o){ super(o); __log.push('new'); } close(){ __log.push('close'); return super.close(); } };
    // listen at the speakers
    const con=AudioNode.prototype.connect; AudioNode.prototype.connect=function(d,...a){
      if(d instanceof AudioDestinationNode && this.context instanceof AC){ const c=this.context; if(!c.__an){ c.__an=c.createAnalyser(); c.__an.fftSize=32768; con.call(c.__an,d); } return con.call(this,c.__an,...a); }
      return con.call(this,d,...a); };
    window.__level=()=>{ const an=__drum.ctx.__an; if(!an) return 0; const f=new Float32Array(an.fftSize); an.getFloatTimeDomainData(f); return +Math.sqrt(f.reduce((s,x)=>s+x*x,0)/f.length).toFixed(4); }; });
  const loaded=()=>p.waitForFunction(()=>__drum.hits.length>0 && document.getElementById('overlay').hidden && !__drum.loading, undefined, {timeout:180000});
  await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(800);
  await p.click('#demoBtn'); await loaded();
  for(const mode of ['mix','drums','rest','slow']){
    if(mode==='slow'){ await p.evaluate(()=>{ setListen('mix'); setSpeed(0.75); }); await p.waitForFunction(()=>document.getElementById('overlay').hidden && __drum.str.length, undefined, {timeout:60000}); }
    else await p.evaluate(m=>{ __drum.offset=8; setListen(m); }, mode);
    await p.waitForTimeout(1200); await p.tap('#playBtn'); await p.waitForTimeout(1800);
    const before=await p.evaluate(()=>__level());
    const away=await p.evaluate(async()=>{ const S=__drum, o={was:S.playing}; window.__old=S.ctx; __log.length=0; __setHidden(true); o.paused=!S.playing; o.pos=S.offset;
      await new Promise(r=>setTimeout(r,700)); o.closed=S.ctx.state; __setHidden(false); await new Promise(r=>setTimeout(r,500)); o.kept=Math.abs(S.offset-o.pos)<0.01; o.sameUntilTap=S.ctx===__old; return o; });
    await p.tap('#playBtn'); await p.waitForTimeout(1800);
    const back=await p.evaluate(()=>({level:__level(), fresh:__drum.ctx!==__old, state:__drum.ctx.state, playing:__drum.playing, pos:heardPos(performance.now()), log:__log.join(',')}));
    ok(away.was && away.paused && away.kept && away.closed==='closed' && away.sameUntilTap, mode+': leaving pauses in place and closes the context', away);
    ok(back.fresh && back.state==='running' && back.playing && back.pos>away.pos+0.6, mode+': plays on from there on a fresh context', back.pos);
    ok(back.log==='auto,close,playback,new', mode+': session given back, then asked for again', back.log);
    ok(before>0.005 && back.level>before*0.3, mode+': sound at the speakers', [before, back.level]);
    await p.tap('#playBtn'); await p.waitForTimeout(300);
  }
  await p.evaluate(()=>setSpeed(1));
  // a pad after coming back
  await p.evaluate(async()=>{ __setHidden(true); await new Promise(r=>setTimeout(r,500)); __setHidden(false); });
  await p.waitForTimeout(300); await p.touchscreen.tap(195,30); await p.waitForTimeout(900);
  await p.evaluate(()=>hitPad('snare')); await p.waitForTimeout(250);
  ok(await p.evaluate(()=>__level())>0.003, 'a pad sounds after coming back');
  // a second visible event without leaving changes nothing
  ok(await p.evaluate(()=>{ const c=__drum.ctx; __setHidden(false); return __drum.ctx===c && c.state==='running'; }), 'no rebuild without leaving');
  // leaving and coming back while a song loads: it goes on loading, and the context is changed after it
  await p.reload(); await p.waitForTimeout(800); await p.evaluate(()=>{ indexedDB.databases && 0; });
  await p.click('#demoBtn'); await p.waitForTimeout(150);
  const mid=await p.evaluate(async()=>{ const l=__drum.loading; __setHidden(true); await new Promise(r=>setTimeout(r,300)); const st=__drum.ctx.state; __setHidden(false); return {loading:l, state:st}; });
  await loaded(); await p.waitForTimeout(900);
  ok(!mid.loading || mid.state!=='closed', 'the context stays while a song loads', mid);
  ok(await p.evaluate(()=>__drum.ctx.state)==='closed', 'and is closed once it is open');
  await p.tap('#playBtn'); await p.waitForTimeout(3000);
  ok(await p.evaluate(()=>__drum.playing && __level())>0.005, 'the song that loaded meanwhile sounds');
  ok(!logs.length, 'no errors', logs);
  await b.close(); process.exit(bad?1:0); })();

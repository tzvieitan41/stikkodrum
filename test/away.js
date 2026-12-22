// Leaving the app and coming back (Zvi, 0.30.0: back from another app the song moved on screen but made no sound
// until the app was reopened). Leaving pauses the song where it is; the first tap after coming back (here: play)
// makes a fresh audio context inside the tap and plays on from the same place, with the pads on the new context.
const {chromium}=require('playwright');
(async()=>{ const b=await chromium.launch(); const p=await b.newPage({viewport:{width:390,height:844}});
  const logs=[]; p.on('pageerror',e=>logs.push('ERR '+e.message));
  await p.addInitScript(()=>{ localStorage.setItem('introSeen','1');
    let h=false; Object.defineProperty(document,'hidden',{configurable:true,get:()=>h}); Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>h?'hidden':'visible'});
    window.__setHidden=v=>{ h=v; document.dispatchEvent(new Event('visibilitychange')); }; });
  await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(800);
  await p.click('#demoBtn'); await p.waitForFunction(()=>__drum.hits.length>0 && document.getElementById('overlay').hidden, undefined, {timeout:120000});
  await p.click('#playBtn'); await p.waitForTimeout(2000);
  const r=await p.evaluate(async()=>{ const S=__drum, out={}, old=S.ctx;
    out.playingBefore=S.playing;
    __setHidden(true); out.pausedOnLeave=!S.playing; out.pos=S.offset;
    await new Promise(r=>setTimeout(r,700));
    __setHidden(false); await new Promise(r=>setTimeout(r,300));
    out.waitsForTap=S.ctx===old && S.fresh===true; out.posKept=Math.abs(S.offset-out.pos)<0.01;
    window.__old=old; return out; });
  await p.click('#playBtn'); await p.waitForTimeout(1500);
  const r2=await p.evaluate(async()=>{ const S=__drum, pos=S.offset;
    const pads=await PADS; return {newCtx:S.ctx!==window.__old, oldClosed:window.__old.state==='closed', running:S.ctx.state, playing:S.playing, moved:+(heardPos(performance.now())-pos).toFixed(2), pads:Object.values(pads).filter(Boolean).length}; });
  // a second visible event without leaving changes nothing
  const r3=await p.evaluate(()=>{ const c=__drum.ctx; __setHidden(false); return __drum.ctx===c && __drum.playing; });
  console.log(JSON.stringify(r), JSON.stringify(r2), 'no extra rebuild', r3, logs.join(' | '));
  const ok=r.playingBefore && r.pausedOnLeave && r.pos>1 && r.waitsForTap && r.posKept && r2.newCtx && r2.oldClosed && r2.running==='running' && r2.playing && r2.moved>1 && r2.pads>=10 && r3 && !logs.length;
  await b.close(); process.exit(ok?0:1); })();

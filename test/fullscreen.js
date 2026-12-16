// Full screen drumming: opens it in landscape and portrait, in both views, checks the kit fills the screen,
// that a tap on the kick still plays, that play/pause and the way out work, and that the pad sounds start
// with no delay (the pad chain must not hold a DynamicsCompressor, which adds a fixed 6 ms look-ahead).
const {chromium}=require('playwright');
const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) process.exitCode=1; };
(async()=>{ const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
 for(const [w,h,name] of [[844,390,'landscape'],[375,667,'portrait']]){
  const p=await (await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:2,isMobile:true,hasTouch:true})).newPage();
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{ localStorage.setItem('introSeen','1'); localStorage.setItem('lang','he');
    window.__comp=0; const o=BaseAudioContext.prototype.createDynamicsCompressor; BaseAudioContext.prototype.createDynamicsCompressor=function(){ window.__comp++; return o.apply(this,arguments); }; });
  await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(600);
  await p.click('#demoBtn');
  await p.waitForFunction(()=>window.__drum && __drum.hits.length>0 && document.getElementById('overlay').hidden,{timeout:300000});
  await p.click('#fullBtn'); await p.waitForTimeout(600);
  const a=await p.evaluate(()=>{ const k=document.getElementById('kit3').getBoundingClientRect(); return {on:document.body.classList.contains('drumMode'), w:k.width, h:k.height,
    lane:getComputedStyle(document.getElementById('lane')).display, hint:getComputedStyle(document.getElementById('rotateHint')).display}; });
  ok(a.on && a.w===w && a.h===h, name+': angled kit fills the screen '+a.w+'x'+a.h);
  ok(a.lane==='none', name+': no lane, no other buttons');
  ok((a.hint!=='none')===(name==='portrait'), name+': "turn the phone" line only in portrait');
  await p.click('#viewBtn'); await p.waitForTimeout(500);
  const k=await p.evaluate(()=>{ const r=document.getElementById('kit').getBoundingClientRect(); return [r.width,r.height]; });
  ok(k[0]===w && k[1]===h, name+': top view fills the screen too');
  const t0=await p.evaluate(()=>GEOM.kick.tapT||0);
  const pt=await p.evaluate(()=>{ const svg=document.getElementById('kit'), g=GEOM.kick, q=svg.createSVGPoint(); q.x=g.cx; q.y=g.cy; const r=q.matrixTransform(svg.getScreenCTM()); return [r.x,r.y]; });
  await p.touchscreen.tap(pt[0],pt[1]); await p.waitForTimeout(200);
  ok(await p.evaluate(t=>(GEOM.kick.tapT||0)>t, t0), name+': a tap on the kick plays it');
  await p.click('#fullPlay'); await p.waitForTimeout(300);
  ok(await p.evaluate(()=>S.playing && document.getElementById('fullPlay').classList.contains('on')), name+': play from full screen');
  await p.click('#fullPlay'); await p.waitForTimeout(200);
  await p.click('#fullExit'); await p.waitForTimeout(300);
  ok(await p.evaluate(()=>!document.body.classList.contains('drumMode')), name+': the way out works');
  if(name==='landscape'){
    const lat=await p.evaluate(async()=>{ hitPad('kick'); playSnare('center',0.8); await new Promise(r=>setTimeout(r,400)); return {hasBus:!!S.padBus, compressor:window.__comp}; });
    ok(lat.hasBus && lat.compressor===0, 'pad sounds go through the chain with no look-ahead delay');
  }
  ok(errs.length===0, name+': no page errors '+(errs.join(' | ')));
 }
 await b.close();
})();

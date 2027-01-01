// The hands move as a drummer's do: no hand goes from the hi-hat to the ride and back within a beat, sticks stay low under each other,
// and the crash is the one by the hand. Run from the project folder, with the site on port 8766: node test/hands.js
const {chromium}=require('playwright'); let bad=0; const ok=(c,m,x)=>{ console.log((c?'ok   ':'FAIL ')+m+(c?'':' '+JSON.stringify(x))); if(!c) bad++; };
(async()=>{ const b=await chromium.launch(), p=await (await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{ localStorage.setItem('introSeen','1'); localStorage.setItem('lang','en'); }); await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(700);
  // s: "time drum" pairs; answers "drum+hand" in order
  const hands=s=>p.evaluate(s=>{ const D={k:0,s:1,h:2,o:3,t:4,m:5,f:6,r:7,c:8}; S.mode='buffer'; S.duration=60; S.beats=[]; for(let i=0;i<40;i++) S.beats.push(i*0.5); S.bpm=120; S.down=0; S.tempi=[];
    S.hits=s.trim().split(/\s+/).map(x=>({t:parseFloat(x),d:D[x.replace(/[\d.]/g,'')],v:0.8})); buildTimeline(); return S.hits.filter(h=>h.d).map(h=>'kshotmfrcC'[h.d]+(h.hand||'-')).join(' '); },s);
  let r;
  r=await hands('1h 1.25h 1.5h 1.5s 1.75h 2h 2.25h 2.5h 2.5s 2.75h'); ok(r==='hR hR sL hR hR hR hR sL hR hR'||!/hL|hF|sR/.test(r),'a plain groove: right on the hi-hat, left on the snare',r);
  r=await hands('1r 1.25r 1.5h 1.75r 2r 2.25r'); ok(r==='rR rR hL rR rR rR','one hi-hat between rides: the left hand',r);
  r=await hands('1r 1.25r 1.5r 1.5h 1.62s 1.75r 2r'); ok(r==='rR rR hF rR sL rR rR'||/hF/.test(r)&&!/hR/.test(r),'the left hand has the snare: the foot',r);
  r=await hands('1h 1.25h 1.5r 1.75h 2h 2.25h'); ok(r==='hR hL rR hL hR hR','one ride between hi-hats: the right hand has time for it',r);
  r=await hands('1h 1.5r 2r 2.5h'); ok(r==='hR rR rR hR','half a second: the right hand goes over',r);
  r=await hands('1r 1.25r 1.31s 1.37s 1.5r 1.75r'); ok(!/sR/.test(r),'a double on the snare between rides: the left hand',r);
  r=await hands('1r 1.25r 1.5c 1.75r'); ok(/CR/.test(r),'a crash among rides: the right crash',r);
  r=await hands('1h 1.25h 1.5c 1.75h'); ok(/cR/.test(r)&&!/C/.test(r),'a crash among hi-hats: the left crash',r);
  r=await hands('1m 1.12m 1.25f 1.37f 1.5c 2h'); ok(/c[LR]/.test(r)&&!/C/.test(r),'one crash in a song, by the hi-hat it is played with',r);
  r=await hands('1r 1.25r 1.5r 1.75r 2c 2.5h 2.75h 3c 3.5r 3.75r 4c 4.5f 4.75c'); ok((r.match(/C/g)||[]).length===4&&!/c/.test(r),'and by the ride, when that keeps the time',r);
  r=await hands('1h 1c 1r 1.5h'); ok(!/-/.test(r),'three at one moment: nobody is left without a limb',r);
  // the R/L letters of ghost notes and fills
  r=await hands('1h 1.25h 1.375s 1.5h 1.5s 1.75h'); ok(r==='hR hR sL sL hR hR'||r==='hR hR sL hR sL hR','a ghost note before hi-hat and snare: the left hand',r);
  r=await hands('1h 1.25h 1.36s 1.43s 1.5h 1.75h'); ok(r==='hR hR sL sL hR hR','two of them between hi-hats: a double with the left hand',r);
  r=await hands('1h 1.25h 1.375s 1.5f 1.625s 1.75s 2c'); ok(/^hR hR sL fR sL sR/.test(r),'a fill that starts right after the hi-hat: the left hand first, the right one on the beat',r);
  r=await hands('1h 1.5s 1.625s 1.75s 1.875s 2f 2.5h'); ok(/sR sL sR sL fR/.test(r),'a fill of 16ths on the beat: right first, and in turns',r);
  r=await hands('1h 1.5t 1.75s 1.875s 2f 2.5h'); ok(/tR sR sL fR/.test(r),'an eighth among 16ths: the right hand stays on the beat',r);
  r=await hands('1c 1k 1.25h 1.5h 1.5s 1.75h'); ok(!/h[LF]/.test(r),'the hi-hat an eighth after a crash: the right hand',r);
  r=await hands('1h 1.5s 1.625s 1.755s 1.9s 1.99c 2.5h'); ok(/sR sL sR sL/.test(r),'a fill that is played a little late into the crash: still in turns',r);
  // fast strokes are shared between the two hands
  r=await hands('1h 1.125h 1.25h 1.375h 1.5s 1.625h 1.75h 1.875h 2h'); ok(r==='hR hL hR hL sR hL hR hL hR','sixteenths on the hi-hat: right, left, and the right hand has the snare',r);
  r=await hands('1h 1.25h 1.5h 1.5s 1.75h 2h'); ok(!/hL/.test(r),'eighths on the hi-hat: one hand',r);
  r=await hands('1h 1.25s 1.375s 1.5h 1.5s 1.625s 1.75s 2h'); ok(!/sL (h\w )?sL|sR (h\w )?sR/.test(r),'five fast snares in a row: in turns, whatever the hi-hat does',r);
  r=await hands('1h 1.125s 1.25s 1.5h'); ok(r==='hR sL sR hR','two between hi-hats, and time enough: both hands',r);
  r=await hands('1s 1.24k 1.48t 1.72k 1.96m 2.2k 2.44f 2.68k 2.92s 3.16k 3.4t'); ok(r==='sR tL mR fL sR tL','round the toms with a kick between: in turns',r);
  // the hi-hat's cymbals go with the foot that keeps time: apart before the beat, together on it; and never apart under a stroke of the stick
  const lift=async s=>{ await hands(s); return p.evaluate(()=>{ S.playing=true; const a=[]; for(let v=2.5;v<3.5;v+=0.01) a.push([v,footLift(v)]); S.playing=false; return {top:Math.max(...a.map(x=>x[1])), beat:footLift(3.001), hats:Math.max(0,...S.hats.map(h=>{ S.playing=true; const q=Math.max(footLift(h.t),footLift(h.t+0.03)); S.playing=false; return q; }))}; }); };
  r=await lift('2r 2.25r 2.5r 2.75r 3r 3.25r 3.5r 3.75r'); ok(r.top>0.8&&r.beat===0,'on the ride: the hi-hat opens and closes with the foot',r);
  r=await lift('2h 2.25h 2.5h 2.75h 3h 3.25h 3.5h 3.75h'); ok(r.top>0.4&&r.top<0.6&&r.hats<0.02,'on the closed hi-hat: a little, and closed under every stroke',r);
  r=await lift('2h 2.12h 2.25h 2.37h 2.5h 2.62h 2.75h 2.87h 3h 3.12h 3.25h 3.37h 3.5h'); ok(r.hats<0.02,'sixteenths on it: closed under every stroke',r);
  // a rimshot: the tip lands in the middle of the drum, in both views, with either hand
  r=await p.evaluate(()=>{ const g=GEOM.snare, o=[]; ['L','R'].forEach(k=>{ const a=hitPt(k,1,'rim'); o.push(Math.hypot((a[0]-g.cx)/g.rx,(a[1]-g.cy)/g.ry)); const q=K3._hit?K3._hit(k,1,'rim'):null, c=K3._hit?K3._hit(k,1):null; if(q) o.push(Math.hypot(q[0]-c[0],q[1]-c[1],q[2]-c[2])); }); return o; }); ok(r.every(x=>x<0.6),'a rimshot lands in the middle of the snare',r);
  // the kick's pedal lights up with the stroke, and not without one
  r=await p.evaluate(()=>{ S.kicks=[{t:2}]; S.ptr={}; const a=[1.9,2.01,2.2,2.6].map(v=>kickGlow(v,S.kicks,'kg',99)); return a; }); ok(r[0]===0&&r[1]>0.9&&r[2]>0.2&&r[2]<0.8&&r[3]===0,"the kick's pedal lights up as the foot strikes",r);
  // how fast the tip of the right stick goes (cm a second), hi-hat to ride in half a second, and how high the sticks are lifted
  await hands('1h 1.25h 1.5h 1.5s 1.75h 2r 2.5r 2.75r');
  r=await p.evaluate(()=>{ let top=0, hi=0, last=null; const P={hit:(k,d)=>hitPt(k,d), rest:k=>HANDS[k].rest}; for(let v=1;v<3;v+=1/60){ const a=handPose('R',v), l=handPose('L',v); if(last){ top=Math.max(top,Math.hypot(a.pos[0]-last[0],a.pos[1]-last[1])*60*40/STICK); } last=a.pos; if(v<1.75) hi=Math.max(hi,a.h,l.h); } resetPointers(); return {top:Math.round(top),hi:+hi.toFixed(2)}; });
  ok(r.top<900&&r.hi<0.68,'the way over is smooth, and the sticks stay low on the hi-hat',r);
  // the foot lifts before a "chick" and is down on it
  await hands('1r 1.25r 1.5r 1.5h 1.62s 1.75r 2r'); r=await p.evaluate(()=>[1.2,1.41,1.499,1.52].map(v=>+hatClosed(v).toFixed(2))); ok(r[0]===1&&r[1]<0.7&&r[2]>0.95&&r[3]===1,'the foot lifts, and is down on the "chick"',r);
  r=await p.evaluate(()=>[K3.on, $('viewBtn').textContent.trim()]); ok(r[0]&&r[1]==='Angled','the kit is seen at an angle, and the button says so',r); await p.click('#viewBtn'); r=await p.evaluate(()=>[K3.on, $('viewBtn').textContent.trim()]); ok(!r[0]&&r[1]==='Top','from above, and the button says so',r);
  ok(!errs.length,'no errors',errs); await b.close(); console.log(bad?bad+' FAILED':'all passed'); process.exit(bad?1:0); })();

// A hand that keeps time does not skip a stroke (steadyHand), and the signs by the hi-hat: a ring while it is open, a plus
// when the foot closes it (hatSign). Needs http.server on 8766 in the repo root; run from test/.
const {chromium}=require('playwright'), path=require('path');
(async()=>{
  const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}); let fails=0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
  const ctx=await b.newContext({viewport:{width:375,height:667}}), p=await ctx.newPage(), errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{ localStorage.setItem('introSeen','1'); localStorage.setItem('lang','he'); });
  await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(300);
  const r=await p.evaluate(()=>{
    const beats=[]; for(let i=0;i<33;i++) beats.push(1+i*.5);
    const song=(skip,more,d)=>{ const h=[]; for(let i=0;i<64;i++) if(!skip.includes(i)) h.push({t:1+i*.25,d:d||2,v:.8}); return h.concat(more||[]).sort((a,b)=>a.t-b.t); };
    const go=(...a)=>{ const h=song(...a), before=JSON.stringify(h), o=steadyHand(h,beats); return {add:o.filter(x=>x.f).map(x=>[+((x.t-1)/.25).toFixed(2),x.d]), same:JSON.stringify(h)===before, sorted:o.every((x,i)=>!i||o[i-1].t<=x.t)}; };
    const at=i=>1+i*.25;
    return { one:go([20]), two:go([20,33]), snare:go([20],[{t:at(20)+.01,d:1,v:.9}]), tom:go([20],[{t:at(20),d:4,v:.9}]), crash:go([20],[{t:at(20),d:8,v:.9}]), ride:go([20],[],7), gap:go([20,21,22,23]),
      kickOnce:go([20],[{t:at(20),d:0,v:.9}]), kickHabit:go([4,12,20,28,36,44,52,60],[4,12,20,28,36,44,52,60].map(i=>({t:at(i),d:0,v:.9}))), quarters:go([...Array(64).keys()].filter(i=>i%2)), none:steadyHand([],beats).length, few:steadyHand([{t:1,d:2,v:1}],[1,2]).length };
  });
  const is=(k,v,m)=>ok(JSON.stringify(r[k].add)===JSON.stringify(v) && r[k].same && r[k].sorted, m+': '+JSON.stringify(r[k].add));
  is('one',[[20,2]],'one stroke missing in a steady row comes back'); is('two',[[20,2],[33,2]],'two places, both come back'); is('snare',[[20.04,2]],'under a snare, at the snare\'s own moment');
  is('tom',[],'not next to a tom'); is('crash',[],'not next to a crash'); is('ride',[[20,7]],'the ride too'); is('gap',[],'a real rest stays a rest');
  is('kickOnce',[[20,2]],'under a kick, when the other bars have it'); is('kickHabit',[],'a stroke left out under the same kick in every bar stays out'); is('quarters',[],'quarter notes stay quarter notes'); ok(r.none===0&&r.few===1,'nothing to do, nothing done');

  // a whole song through the app: the strokes added are few, marked, and never double another
  await p.setInputFiles('#file',path.join(__dirname,'hard112.wav')); await p.waitForFunction(()=>__drum.hits.length>0&&document.getElementById('overlay').hidden,undefined,{timeout:300000});
  const w=await p.evaluate(()=>{ const H=S.hits, c=h=>h.d===2||h.d===3||h.d===7; return {n:H.length, f:H.filter(h=>h.f).length, dbl:H.filter(h=>h.f&&H.some(q=>q!==h&&c(q)&&Math.abs(q.t-h.t)<.06)).length, hand:H.filter(h=>h.f&&!h.hand).length}; });
  ok(w.dbl===0 && w.f<=w.n*.1 && w.hand===0, 'a whole song: '+JSON.stringify(w));

  // the signs, in both views
  for(const view of ['angle','top']){ const q=await ctx.newPage(); q.on('pageerror',e=>errs.push(e.message)); await q.addInitScript(v=>localStorage.setItem('kitView',v),view); await q.goto('http://localhost:8766/index.html'); await q.waitForTimeout(400);
    await q.evaluate(()=>{ const h=[]; for(let k=0;k<24;k++) h.push({t:.5+k*.25,d:k===8?3:2,v:.8}); __drum.hits=h; __drum.duration=8; __drum.mode='buffer'; buildTimeline(); enableControls(true); });
    const see=async t=>{ await q.evaluate(t=>{ __drum.offset=t; },t); await q.waitForTimeout(120); return q.evaluate(t=>{ const s=hatSign(t,1-hatClosed(t)), e=document.getElementById('hatSign'); return [s?(s.open?'o':'+'):'', K3.on?null:(+e.getAttribute('opacity')>.3?(e.querySelector('.o').style.display!=='none'?'o':'+'):'')]; },t); };
    const a=[await see(2.2),await see(2.6),await see(2.85),await see(3.6)]; ok(a.map(x=>x[0]).join('|')==='|o|+|' && (view==='angle'||a.every(x=>x[0]===x[1])), view+': nothing, open, closed by the foot, nothing: '+JSON.stringify(a));
    const tap=await q.evaluate(()=>{ __drum.hits=[]; buildTimeline(); playHat('open'); return new Promise(r=>setTimeout(()=>{ const o=hatSign(0,Math.max(1-hatClosed(0),hatTapOpen())); playHat('pedal'); const x=hatSign(0,Math.max(1-hatClosed(0),hatTapOpen())); r([o&&o.open,x&&!x.open]); },150)); }); ok(tap[0]&&tap[1], view+': the same for the finger: open, then the foot');
    const box=await q.evaluate(()=>{ if(K3.on) return true; const e=document.getElementById('hatSign').getBoundingClientRect(), s=document.getElementById('kit').getBoundingClientRect(); return e.left>=s.left-1&&e.top>=s.top-1; }); ok(box, view+': the sign is inside the picture'); await q.close(); }
  ok(!errs.length,'no errors '+errs.join(' | ')); await b.close(); console.log(fails?fails+' FAILED':'all ok'); process.exit(fails?1:0);
})();

// When the apps ask for a rating: after the second song of one's own that was properly listened to, at a quiet moment, and not again soon.
const {chromium}=require('playwright'); let bad=0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) bad++; };
(async()=>{ const b=await chromium.launch(), errs=[]; const open=async native=>{ const p=await b.newPage({viewport:{width:390,height:844}}); p.on('pageerror',e=>errs.push(e.message));
    await p.addInitScript(n=>{ localStorage.setItem('introSeen','1'); if(!n) return; window.asked=0; window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'ios',isPluginAvailable:()=>false,Plugins:{StikkoReview:{request:()=>{ window.asked++; return Promise.resolve(); }}}}; },native);
    await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(400); return p; };
  let p=await open(true);
  // a pretend player: play a song for so many seconds, then stop
  const play=(id,sec,o)=>p.evaluate(([id,sec,o])=>{ S.songId=id; S.isDemo=!!o.demo; S.mode='buffer'; S.duration=200; S.playing=true; for(let i=0;i<sec;i++) rateTick(); S.playing=false; if(o.open) $(o.open).hidden=false; rateTick(); return window.asked; },[id,sec,o||{}]);
  ok(await play('demo',300,{demo:true})===0 && await p.evaluate(()=>!rateState().n),'the demo song does not count');
  ok(await play('a',20)===0 && await p.evaluate(()=>!rateState().n),'20 seconds of a song do not count');
  ok(await play('a',80)===0 && await p.evaluate(()=>rateState().n)===1,'the first song listened to: not yet');
  ok(await play('a',200)===0 && await p.evaluate(()=>rateState().n)===1,'the same song in the same visit counts once');
  ok(await play('b',95,{open:'expSheet'})===0,'the second, with a window open: waits');
  ok(await p.evaluate(()=>{ rateTick(); const w=asked; $('expSheet').hidden=true; rateTick(); return [w,asked]+''; })==='0,1','and asks when it closes');
  ok(await play('c',100)===1,'not again for the same version');
  ok(await p.evaluate(()=>{ const s=rateState(); s.ver='0.1'; rateSave(s); return 1; })&&await play('d',100)===1,'nor for a new version within 120 days');
  ok(await p.evaluate(()=>{ const s=rateState(); s.at-=121*864e5; rateSave(s); return 1; })&&await play('e',100)===2,'again after 120 days and a new version');
  p=await open(false); ok(await p.evaluate(()=>NATIVE)===false,'nothing in the browser'); ok(!errs.length,'no errors '+errs); await b.close(); console.log(bad?bad+' FAILED':'all passed'); process.exit(bad?1:0); })();
